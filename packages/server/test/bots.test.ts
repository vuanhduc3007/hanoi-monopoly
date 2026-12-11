import { describe, expect, it } from 'vitest';
import { defaultData as D } from '@hanoi-monopoly/engine';
import { replay } from '../src';
import { currentSession, harness, lobby } from './harness';

const T = D.config.timers;
const sec = (n: number) => n * 1000;
const SOLO = D.config.room.soloBots!;

/** "Chơi với máy": one person at a table of computer players, characters off. */
function solo(opts: Parameters<typeof harness>[0] = {}) {
  const h = harness(opts);
  h.ctl.join('s1', { name: 'Đức', secret: 'a'.repeat(32), bots: SOLO });
  h.ctl.message('s1', 'setConfig', { characters: false });
  return h;
}

describe('computer players in the lobby', () => {
  it('"Chơi với máy" opens a room with them already seated; one press starts the game', () => {
    const h = solo();
    expect(h.ctl.seats).toHaveLength(1 + SOLO);
    expect(h.ctl.seats.slice(1).every((s) => s.bot && s.control === 'bot' && s.ready)).toBe(true);
    expect(new Set(h.ctl.seats.slice(1).map((s) => s.bot)).size).toBe(SOLO);
    const view = h.out.last('room', 's1');
    expect(view.seats.map((s: { bot: number | null }) => s.bot)).toEqual([null, 1, 2, 3]);
    h.ctl.message('s1', 'start', {});
    expect(h.out.errors('s1')).toEqual([]);
    expect(h.ctl.phase).toBe('playing');
    expect(h.ctl.state!.players).toHaveLength(1 + SOLO);
  });

  it('the host adds and removes them; others cannot; the table has a limit', () => {
    const { ctl, out } = harness();
    ctl.join('s1');
    ctl.join('s2');
    ctl.message('s2', 'addBot', {});
    expect(out.errors('s2')).toEqual(['NOT_HOST']);
    ctl.message('s1', 'setConfig', { maxPlayers: 4 });
    ctl.message('s1', 'addBot', {});
    ctl.message('s1', 'addBot', {});
    ctl.message('s1', 'addBot', {});
    expect(out.errors('s1')).toEqual(['ROOM_FULL']);
    expect(ctl.seats.map((s) => s.bot)).toEqual([null, null, 1, 2]);
    ctl.message('s1', 'kick', { seat: ctl.seats[2].id });
    expect(ctl.seats.map((s) => s.bot)).toEqual([null, null, 2]);
    // The freed number (and its name) is used again.
    ctl.message('s1', 'addBot', {});
    expect(ctl.seats.map((s) => s.bot)).toEqual([null, null, 2, 1]);
    // A smaller table: they get up first, people stay.
    ctl.message('s1', 'setConfig', { maxPlayers: 3 });
    expect(ctl.seats.map((s) => s.bot)).toEqual([null, null, 2]);
    ctl.message('s1', 'setConfig', { maxPlayers: 2 });
    expect(ctl.seats.map((s) => s.bot)).toEqual([null, null]);
  });

  it('asking for bots only works when opening the room', () => {
    const { ctl } = harness();
    ctl.join('s1');
    ctl.join('s2', { bots: 5 });
    expect(ctl.seats).toHaveLength(2);
    const big = harness();
    big.ctl.join('s1', { bots: 999 });
    expect(big.ctl.seats).toHaveLength(D.config.room.maxPlayers);
    const bad = harness();
    bad.ctl.join('s1', { bots: 'many' });
    expect(bad.ctl.seats).toHaveLength(1);
  });

  it('a friend joining a full table takes a computer player’s seat', () => {
    const { ctl } = harness();
    ctl.join('s1');
    ctl.message('s1', 'setConfig', { maxPlayers: 4 });
    for (let i = 0; i < 3; i++) ctl.message('s1', 'addBot', {});
    expect(ctl.join('s2', { name: 'Lan' })).toBe('player');
    expect(ctl.seats).toHaveLength(4);
    expect(ctl.seats.filter((s) => s.bot)).toHaveLength(2);
    expect(ctl.join('s3')).toBe('player');
    expect(ctl.join('s4')).toBe('player');
    expect(ctl.join('s5')).toBe('spectator');
  });

  it('the host role never goes to a computer player; with no people left the room empties', () => {
    const { ctl } = harness();
    ctl.join('s1');
    ctl.message('s1', 'addBot', {});
    ctl.join('s2');
    ctl.leave('s1', true);
    expect(ctl.seats.find((s) => s.host)).toMatchObject({ id: ctl.seatBySession('s2')!.id, bot: null });
    ctl.leave('s2', true);
    expect(ctl.seats).toHaveLength(0);
  });

  it('teams: they fill the teams up, and move over when a person switches', () => {
    const { ctl, out } = harness();
    ctl.join('s1');
    ctl.message('s1', 'setConfig', { teams: 2, maxPlayers: 4 });
    for (let i = 0; i < 3; i++) ctl.message('s1', 'addBot', {});
    const sizes = () => [0, 1].map((t) => ctl.seats.filter((s) => s.team === t).length);
    expect(sizes()).toEqual([2, 2]);
    ctl.message('s1', 'setTeam', { team: 1 });
    expect(ctl.seats[0].team).toBe(1);
    expect(sizes()).toEqual([2, 2]);
    ctl.join('s2');
    expect(sizes()).toEqual([2, 2]);
    ctl.message('s2', 'ready', {});
    ctl.message('s1', 'start', {});
    expect(out.errors('s1')).toEqual([]);
  });
});

describe('playing with computer players', () => {
  it('they pick characters and play on their own; the game replays to the same state', () => {
    const h = harness({ botDelayMs: 500 });
    h.ctl.join('s1', { name: 'Đức', bots: SOLO });
    h.ctl.join('v', { spectator: true });
    h.ctl.message('s1', 'start', {});
    expect(h.ctl.phase).toBe('picking');
    for (let i = 0; i < 100 && h.ctl.phase === 'picking'; i++) {
      h.ctl.message('s1', 'pick', { random: true });
      h.clock.advance(500);
    }
    expect(h.ctl.phase).toBe('playing');
    for (let i = 0; i < 4000 && h.ctl.phase === 'playing'; i++) {
      const s = h.ctl.state!;
      const me = h.ctl.seatBySession('s1')!.id;
      if (!s.pending && s.players[s.turn.current].id === me) {
        h.ctl.message('s1', 'action', { action: { type: s.turn.phase === 'roll' ? 'roll' : 'endTurn' } });
      } else if (s.pending && (s.pending.type === 'sicboBet' ? s.pending.waiting.includes(me) : 'player' in s.pending && s.pending.player === me)) {
        (h.ctl as any).systemAction({ type: 'timeout' });
      }
      h.clock.advance(1000);
      if (s.turn.number > 40) break;
    }
    expect(h.ctl.log!.actions.length).toBeGreaterThan(80);
    (h.ctl as any).systemAction({ type: 'endGame' });
    const log = JSON.parse(JSON.stringify(h.finished[0]));
    expect(replay(log).players).toEqual(h.out.last('game').state.players);
  });

  it('nobody is waiting for a lone person: his decisions have no clock', () => {
    const h = solo({ botDelayMs: 500 });
    h.ctl.message('s1', 'start', {});
    for (let i = 0; i < 400 && currentSession(h) !== 's1'; i++) h.clock.advance(500);
    h.clock.advance(500);
    expect(currentSession(h)).toBe('s1');
    expect(h.out.last('game').clock).toBeNull();
    const turn = h.ctl.state!.turn.number;
    h.clock.advance(sec(T.turnSec) * 20);
    expect(h.ctl.state!.turn).toMatchObject({ number: turn, dice: null });
    expect(h.ctl.seatBySession('s1')!.control).toBe('human');
    // Panels neither crash nor bend a clock that is not there.
    h.ctl.message('s1', 'thinking', { mode: 'trade' });
    h.ctl.message('s1', 'thinking', { mode: 'assets' });
    h.ctl.message('s1', 'thinking', { mode: null });
    expect(h.ctl.clockInfo()).toBeNull();
  });

  it('two people and computer players: the clocks run as usual', () => {
    const h = lobby(2);
    h.ctl.message('s1', 'addBot', {});
    h.ctl.message('s1', 'start', {});
    for (let i = 0; i < 400 && h.ctl.seats.find((s) => s.id === h.ctl.state!.players[h.ctl.state!.turn.current].id)!.bot; i++) h.clock.advance(100);
    expect(h.out.last('game').clock).toMatchObject({ kind: 'roll' });
  });

  it('the only person’s connection drops: the game waits, nobody plays on without him', () => {
    const h = solo({ botDelayMs: 500 });
    h.ctl.message('s1', 'start', {});
    for (let i = 0; i < 400 && currentSession(h) !== 's1'; i++) h.clock.advance(500);
    h.ctl.state!.riggedDice = [3, 4];
    h.ctl.message('s1', 'action', { action: { type: 'roll' } });
    h.ctl.leave('s1', false);
    const actions = h.ctl.log!.actions.length;
    h.clock.advance(sec(T.disconnectBotSec) * 5);
    expect(h.ctl.log!.actions).toHaveLength(actions);
    h.ctl.rejoin('s1');
    expect(h.ctl.seatBySession('s1')).toMatchObject({ control: 'human', connected: true });
    expect(h.ctl.clockInfo()).toBeNull();
    // Back: the game goes on from where it stood.
    if (h.ctl.state!.pending) h.ctl.message('s1', 'action', { action: { type: 'revealCard' } });
    for (let i = 0; i < 20 && h.ctl.state!.pending; i++) (h.ctl as any).systemAction({ type: 'timeout' });
    h.ctl.message('s1', 'action', { action: { type: 'endTurn' } });
    h.clock.advance(sec(5));
    expect(h.ctl.log!.actions.length).toBeGreaterThan(actions + 2);
  });

  it('gone for good: the game is wound up and every connection let go, so the room can close', () => {
    const released: string[] = [];
    const h = solo({ botDelayMs: 500, onReleased: (id) => released.push(id) });
    h.ctl.message('s1', 'start', {});
    h.ctl.leave('s1', false);
    h.clock.advance(10 * 60_000);
    expect(h.ctl.phase).toBe('lobby');
    expect(h.finished).toHaveLength(1);
    expect(h.ctl.seats).toHaveLength(0);
    expect(released).toEqual(['s1']);
    expect(h.clock.pending()).toBe(0);
  });

  it('once every person is out, computer players do not play on among themselves', () => {
    const h = solo({ botDelayMs: 500 });
    h.ctl.message('s1', 'start', {});
    for (let i = 0; i < 400 && currentSession(h) !== 's1'; i++) h.clock.advance(500);
    h.ctl.message('s1', 'action', { action: { type: 'surrender' } });
    h.clock.advance(sec(3));
    expect(h.finished).toHaveLength(1);
    const over = h.out.last('gameOver');
    expect(over.ranking).toHaveLength(1 + SOLO);
    expect(over.ranking.at(-1).player).toBe('u1');
    // Straight back to the lobby with the same opponents, ready for another game.
    expect(h.ctl.phase).toBe('lobby');
    expect(h.ctl.seats).toHaveLength(1 + SOLO);
    expect(h.ctl.seats.filter((s) => s.bot).every((s) => s.ready && s.control === 'bot' && !s.character)).toBe(true);
    h.ctl.message('s1', 'start', {});
    expect(h.ctl.phase).toBe('playing');
  });
});
