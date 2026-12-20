import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, type Room } from 'colyseus.js';
import { matchMaker, type Server } from '@colyseus/core';
import { gameVersion } from '@hanoi-monopoly/engine';
import { createServer, ROOM_NAME } from '../src';
import { OLD_PAGE } from '../src/GameRoom';

const PORT = 25_000 + Math.floor(Math.random() * 5000);
let server: Server;

beforeAll(async () => {
  process.env.BOT_DELAY_MS = '0';
  server = createServer();
  await server.listen(PORT);
});

afterAll(async () => {
  await server.gracefullyShutdown(false);
});

/** What every up-to-date page sends along when it opens or joins a room. */
const version = gameVersion();

function inbox(room: Room) {
  const got: Record<string, any[]> = {};
  room.onMessage('*', (type, msg) => (got[String(type)] ??= []).push(msg));
  const next = (type: string, pred: (m: any) => boolean = () => true, ms = 3000) =>
    new Promise<any>((resolve, reject) => {
      const t0 = Date.now();
      const tick = () => {
        const hit = (got[type] ?? []).find(pred);
        if (hit) return resolve(hit);
        if (Date.now() - t0 > ms) return reject(new Error(`timeout waiting for ${type}`));
        setTimeout(tick, 10);
      };
      tick();
    });
  return { got, next };
}

describe('Colyseus room (real server)', () => {
  it('create by code, join, pick characters, play, reconnect', async () => {
    const url = `ws://localhost:${PORT}`;
    const a = new Client(url);
    const b = new Client(url);
    const hostRoom = await a.create(ROOM_NAME, { version, name: 'Đức' });
    const ha = inbox(hostRoom);
    const code = hostRoom.roomId;
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);

    const guest = await b.joinById(code, { version, name: 'Lan' });
    const hb = inbox(guest);
    const room = await hb.next('room', (m) => m.seats.length === 2);
    expect(room).toMatchObject({ code, phase: 'lobby', you: 'u2' });

    await expect(new Client(url).joinById('ZZZZZZ')).rejects.toBeTruthy();

    guest.send('ready', { ready: true });
    await ha.next('room', (m) => m.seats[1]?.ready);
    hostRoom.send('start', {});
    const picking = await ha.next('room', (m) => m.phase === 'picking');
    const mine = (r: Room, id: string) => (picking.picking.current === id ? r : null);
    const first = mine(hostRoom, 'u1') ?? guest;
    first.send('pick', { character: 'C08' });
    const second = first === hostRoom ? guest : hostRoom;
    await ha.next('room', (m) => m.picking?.order && m.picking.current !== picking.picking.current);
    second.send('pick', { character: 'C07' });

    const game = await ha.next('game');
    expect(game.state.decks).toBeUndefined();
    expect(game.state.players.map((p: any) => p.character).sort()).toEqual(['C07', 'C08']);

    const currentId = game.state.players[game.state.turn.current].id;
    const current = currentId === 'u1' ? hostRoom : guest;
    current.send('action', { action: { type: 'roll' } });
    await ha.next('game', (m) => m.state.turn.dice !== null);

    // Drop the guest's connection and come back with the reconnection token.
    const token = guest.reconnectionToken;
    (guest as any).connection.close(3000); // abnormal close (4000 means consented in Colyseus)
    await ha.next('room', (m) => m.seats.find((s: any) => s.id === 'u2')?.connected === false);
    const back = await new Client(url).reconnect(token);
    const hc = inbox(back);
    const snapshot = await hc.next('room');
    expect(snapshot.you).toBe('u2');
    await hc.next('game');

    // Reload on a proxied host: the old socket is still open when the page comes back.
    const zombieWatch = inbox(back);
    void zombieWatch;
    const again = await new Client(url).joinById(code, { version, secret: 'g'.repeat(32), resume: true }).catch((e) => e);
    expect(String(again)).toMatch(/NO_SEAT/);

    hostRoom.send('chat', { text: 'chào' });
    await hc.next('chat', (m) => m.text === 'chào');
    await back.leave();
    await hostRoom.leave();
  }, 20_000);

  it('the version comes with the welcome, so that a newer page can tell an old server', async () => {
    const room = await new Client(`ws://localhost:${PORT}`).create(ROOM_NAME, { version, name: 'A' });
    const welcome = await new Promise((resolve) => room.onMessage('joined', resolve));
    expect(welcome).toMatchObject({ role: 'player', version });
    await room.leave();
  }, 20_000);

  it('a page from before an update is told so, when it joins and when it opens a room; no empty room stays behind', async () => {
    const url = `ws://localhost:${PORT}`;
    const host = await new Client(url).create(ROOM_NAME, { version, name: 'A' });
    const rooms = async () => (await matchMaker.query({ name: ROOM_NAME })).length;
    const before = await rooms();
    for (const old of [{}, { version: '0-old' }]) {
      const joining = await new Client(url).joinById(host.roomId, { name: 'B', ...old }).catch((e) => e);
      expect(String(joining?.message ?? joining)).toBe(OLD_PAGE);
      const opening = await new Client(url).create(ROOM_NAME, { name: 'B', ...old }).catch((e) => e);
      expect(String(opening?.message ?? opening)).toBe(OLD_PAGE);
    }
    // Pages without a text for it show the code itself; they only take codes of this shape.
    expect(OLD_PAGE).toMatch(/^[A-Z_]+$/);
    const deadline = Date.now() + 5000;
    while ((await rooms()) > before && Date.now() < deadline) await new Promise((r) => setTimeout(r, 100));
    expect(await rooms()).toBe(before);
    await host.leave();
  }, 20_000);

  it('reload with the seat secret while the old socket is still open', async () => {
    const url = `ws://localhost:${PORT}`;
    const host = await new Client(url).create(ROOM_NAME, { version, name: 'A', secret: 'a'.repeat(32) });
    const code = host.roomId;
    const b = await new Client(url).joinById(code, { version, name: 'B', secret: 'b'.repeat(32) });
    const hb = inbox(b);
    const ha = inbox(host);
    await hb.next('room', (m) => m.seats.length === 2);
    host.send('setConfig', { characters: false });
    b.send('ready', { ready: true });
    await ha.next('room', (m) => m.seats[1]?.ready && m.settings.characters === false);
    host.send('start', {});
    await ha.next('game');
    let kicked = false;
    b.onLeave(() => (kicked = true));
    // The "reloaded page": new connection, same secret, old one never closed.
    const b2 = await new Client(url).joinById(code, { version, secret: 'b'.repeat(32), resume: true });
    const h2 = inbox(b2);
    const room = await h2.next('room');
    expect(room.you).toBe('u2');
    expect(room.phase).toBe('playing');
    await h2.next('game');
    // The old connection is told why it ends, so a second tab does not take the seat back at once.
    await hb.next('replaced');
    await new Promise((r) => setTimeout(r, 300));
    expect(kicked).toBe(true);
    await b2.leave();
    await host.leave();
  }, 20_000);

  it('alone in the lobby, the host’s phone drops the connection: the room is still there', async () => {
    const url = `ws://localhost:${PORT}`;
    const secret = 'p'.repeat(32);
    const host = await new Client(url).create(ROOM_NAME, { version, name: 'A', secret });
    const code = host.roomId;
    const token = host.reconnectionToken;
    (host as any).connection.close(3000);
    // Longer than the grace Colyseus itself gives an empty room.
    await new Promise((r) => setTimeout(r, 1500));
    const guest = await new Client(url).joinById(code, { version, name: 'B' });
    const hb = inbox(guest);
    expect((await hb.next('room')).seats).toMatchObject([
      { id: 'u1', name: 'A', host: true, connected: false },
      { id: 'u2', name: 'B', connected: true },
    ]);
    const back = await new Client(url).reconnect(token);
    const ha = inbox(back);
    expect(await ha.next('room', (m) => m.seats[0]?.connected)).toMatchObject({ code, you: 'u1' });
    await guest.leave();
    await back.leave();
    // Everybody left on purpose: the room closes.
    await new Promise((r) => setTimeout(r, 1500));
    await expect(new Client(url).joinById(code, { version, secret, resume: true })).rejects.toBeTruthy();
  }, 20_000);

  it('"Chơi với máy": the computer players play against the one person', async () => {
    const url = `ws://localhost:${PORT}`;
    const me = await new Client(url).create(ROOM_NAME, { version, name: 'A', secret: 's'.repeat(32), bots: 3 });
    const hm = inbox(me);
    await hm.next('room', (m) => m.seats.length === 4);
    me.send('setConfig', { characters: false });
    await hm.next('room', (m) => m.settings.characters === false);
    me.send('start', {});
    // Whoever begins, the turn gets to the person and waits there without a clock.
    const mine = await hm.next('game', (m) => m.state.players[m.state.turn.current].id === 'u1' && !m.state.pending);
    expect(mine.clock).toBeNull();
    me.send('action', { action: { type: 'surrender' } });
    await hm.next('gameOver');
    await hm.next('room', (m) => m.phase === 'lobby' && m.seats.length === 4 && !m.seats[0].character);
    await me.leave();
  }, 20_000);

  it('host kicks a lobby player: told, disconnected, refused when coming back', async () => {
    const url = `ws://localhost:${PORT}`;
    const host = await new Client(url).create(ROOM_NAME, { version, name: 'A', secret: 'a'.repeat(32) });
    const code = host.roomId;
    const b = await new Client(url).joinById(code, { version, name: 'B', secret: 'k'.repeat(32) });
    const ha = inbox(host);
    const hb = inbox(b);
    await ha.next('room', (m) => m.seats.length === 2);
    const left = new Promise<number>((resolve) => b.onLeave((c) => resolve(c)));
    host.send('kick', { seat: 'u2' });
    await hb.next('kicked');
    expect(await left).toBe(4000);
    await ha.next('room', (m) => m.seats.length === 1);
    const again = await new Client(url).joinById(code, { version, name: 'B', secret: 'k'.repeat(32) }).catch((e) => e);
    expect(String(again?.message ?? again)).toContain('KICKED');
    await host.leave();
  }, 20_000);
});
