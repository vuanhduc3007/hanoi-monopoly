/** Getting in, dropping out and coming back: the client's side of the connection. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, gameVersion, publicView } from '@hanoi-monopoly/engine';
import { t } from '../src/i18n/vi';
import type { RoomView, SeatView } from '../src/net/protocol';

const server = vi.hoisted(() => ({ create: vi.fn(), joinById: vi.fn(), reconnect: vi.fn() }));
vi.mock('colyseus.js', () => ({
  Client: class {
    create = server.create;
    joinById = server.joinById;
    reconnect = server.reconnect;
  },
}));

class FakeRoom {
  on: Record<string, (m: unknown) => void> = {};
  closed: (code: number) => void = () => undefined;
  sent: string[] = [];
  left = 0;
  constructor(public roomId = 'ABC234') {}
  reconnectionToken = 'ABC234:token';
  onMessage = (type: string, fn: (m: unknown) => void) => void (this.on[type] = fn);
  onLeave = (fn: (code: number) => void) => void (this.closed = fn);
  send = (type: string) => void this.sent.push(type);
  leave = async () => void this.left++;
}

const notFound = () => Object.assign(new Error('room "ABC234" not found'), { name: 'MatchMakeError', code: 4212 });
const unreachable = () => Object.assign(new Error('Bad Gateway'), { name: 'ServerError', code: 502 });
const refused = (code: string) => Object.assign(new Error(code), { name: 'ServerError', code: 4000 });

const seat = (id: string, name: string | null): SeatView => ({
  id, name, bot: null, host: id === 'u1', ready: true, character: null, connected: true, control: 'human', botReason: null, team: null,
});
const roomView = (phase: RoomView['phase'], seats: SeatView[]): RoomView => ({
  code: 'ABC234',
  phase,
  settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  you: 'u1',
  seats,
  spectators: 0,
  picking: null,
});

let net: typeof import('../src/net/connection');
let store: (typeof import('../src/store'))['store'];

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  for (const f of Object.values(server)) f.mockReset();
  sessionStorage.clear();
  localStorage.clear();
  net = await import('../src/net/connection');
  ({ store } = await import('../src/store'));
});
afterEach(() => {
  void net.leaveRoom();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function seated(): Promise<FakeRoom> {
  const room = new FakeRoom();
  server.create.mockResolvedValueOnce(room);
  await net.createRoom('Đức');
  room.on.room(roomView('playing', [seat('u1', 'Đức'), seat('u2', 'Lan')]));
  return room;
}

describe('a dropped connection', () => {
  it('is tried again for minutes, with the game still on screen — it used to give up after 10 seconds', async () => {
    const room = await seated();
    server.reconnect.mockRejectedValue(unreachable());
    server.joinById.mockRejectedValue(unreachable());
    room.closed(1006);
    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect(store.get()).toMatchObject({ conn: 'reconnecting', room: { phase: 'playing' } });
    const back = new FakeRoom();
    server.reconnect.mockResolvedValue(back);
    await vi.advanceTimersByTimeAsync(6_000);
    expect(store.get()).toMatchObject({ conn: 'connected', room: { phase: 'playing' } });
  });

  it('is tried at once when the phone comes back to the page, or the network is back', async () => {
    const room = await seated();
    server.reconnect.mockRejectedValue(unreachable());
    server.joinById.mockRejectedValue(unreachable());
    room.closed(1006);
    await vi.advanceTimersByTimeAsync(60_000);
    for (const wake of [() => document.dispatchEvent(new Event('visibilitychange')), () => window.dispatchEvent(new Event('online')), () => net.retryNow()]) {
      server.reconnect.mockClear();
      wake();
      await vi.advanceTimersByTimeAsync(1);
      expect(server.reconnect).toHaveBeenCalledTimes(1);
    }
  });

  it('ends with a reason when the room is really gone', async () => {
    const room = await seated();
    server.reconnect.mockRejectedValue(notFound());
    server.joinById.mockRejectedValue(notFound());
    room.closed(1006);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(store.get()).toMatchObject({ room: null, conn: 'error', error: 'ROOM_GONE' });
    // Same when the room runs but the seat does not exist any more.
    const again = await seated();
    server.reconnect.mockRejectedValue(Object.assign(new Error('expired'), { code: 4214 }));
    server.joinById.mockRejectedValue(refused('NO_SEAT'));
    again.closed(1006);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(store.get()).toMatchObject({ room: null, error: 'ROOM_GONE' });
  });

  it('a server that restarts closes with the code of a deliberate leave — the game froze without a word', async () => {
    const room = await seated();
    server.reconnect.mockRejectedValue(notFound());
    server.joinById.mockRejectedValue(notFound());
    room.closed(4000);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(store.get()).toMatchObject({ room: null, conn: 'error', error: 'ROOM_GONE' });
  });

  it('a seat opened in a second tab is not fought over: the first tab says so and stops', async () => {
    const room = await seated();
    room.on.replaced({});
    room.closed(4000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.reconnect).not.toHaveBeenCalled();
    expect(server.joinById).not.toHaveBeenCalled();
    expect(store.get()).toMatchObject({ room: null, conn: 'error', error: 'REPLACED' });
  });

  it('"Về trang chủ" stops trying; an answer that comes too late is hung up on', async () => {
    const room = await seated();
    const late = new FakeRoom();
    let answer: (r: FakeRoom) => void = () => undefined;
    server.reconnect.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    room.closed(1006);
    await vi.advanceTimersByTimeAsync(1);
    await net.leaveRoom();
    answer(late);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(store.get()).toMatchObject({ room: null, conn: 'idle' });
    expect(late.left).toBe(1);
    expect(server.reconnect).toHaveBeenCalledTimes(1);
  });

  it('a lobby that gave the seat away seats the player again under their name', async () => {
    const room = await seated();
    server.reconnect.mockRejectedValue(Object.assign(new Error('expired'), { code: 4214 }));
    server.joinById.mockResolvedValue(new FakeRoom());
    room.closed(1006);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(server.joinById).toHaveBeenCalledWith('ABC234', expect.objectContaining({ resume: true, name: 'Đức' }));
  });
});

describe('getting in', () => {
  it('a wrong code and a server that does not answer are different messages', async () => {
    server.joinById.mockRejectedValue(notFound());
    await net.joinRoom('abc234', 'Đức');
    expect(store.get()).toMatchObject({ conn: 'error', error: 'ROOM_NOT_FOUND' });
    server.joinById.mockRejectedValue(refused('KICKED'));
    await net.joinRoom('abc234', 'Đức');
    expect(store.get().error).toBe('KICKED');
  });

  it('a sleeping server is knocked at until it wakes up', async () => {
    server.create.mockRejectedValue(unreachable());
    const opening = net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(40_000);
    expect(store.get()).toMatchObject({ conn: 'connecting', error: null });
    server.create.mockResolvedValue(new FakeRoom());
    await vi.advanceTimersByTimeAsync(5_000);
    await opening;
    expect(store.get().conn).toBe('connected');
  });

  it('a server that stays silent is reported as such, and the player may give up waiting', async () => {
    server.create.mockRejectedValue(unreachable());
    const opening = net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(6 * 60_000);
    await opening;
    expect(store.get()).toMatchObject({ conn: 'error', error: 'CONNECT' });
    const again = net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(10_000);
    await net.leaveRoom();
    await vi.advanceTimersByTimeAsync(1);
    await again;
    expect(store.get()).toMatchObject({ conn: 'idle', error: null });
  });

  it('every knock says which version of the rules this page plays by', async () => {
    const version = gameVersion();
    await seated();
    expect(server.create).toHaveBeenCalledWith('hanoi', expect.objectContaining({ version }));
    await net.leaveRoom();
    server.joinById.mockResolvedValue(new FakeRoom());
    await net.joinRoom('abc234', 'Đức');
    expect(server.joinById).toHaveBeenLastCalledWith('ABC234', expect.objectContaining({ version }));
  });

  it('an old page is told to reload, in words, and the seat waits for the new one', async () => {
    const room = await seated();
    const last = localStorage.getItem('hanoi-monopoly:last');
    server.reconnect.mockRejectedValue(new Error('expired'));
    server.joinById.mockRejectedValue(refused('CO_BAN_MOI_TAI_LAI_TRANG'));
    room.closed(1006);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(server.joinById).toHaveBeenLastCalledWith('ABC234', expect.objectContaining({ version: gameVersion(), resume: true }));
    expect(store.get()).toMatchObject({ room: null, conn: 'error', error: 'CO_BAN_MOI_TAI_LAI_TRANG' });
    expect(t.errors[store.get().error!]).toContain('Tải lại trang');
    expect(localStorage.getItem('hanoi-monopoly:last')).toBe(last);
  });

  it('a new page on a server that is not updated yet says so — it used to open the game with the new characters locked', async () => {
    // A server from before the versions says none at all.
    for (const old of [{}, { version: '0-old' }]) {
      const room = new FakeRoom();
      server.create.mockResolvedValueOnce(room);
      await net.createRoom('Đức');
      room.on.room(roomView('lobby', [seat('u1', 'Đức')]));
      room.on.joined({ role: 'player', ...old });
      expect(room.left).toBe(1);
      // What was still on its way must not bring the room back.
      room.on.room(roomView('picking', [seat('u1', 'Đức')]));
      room.closed(1000);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(store.get()).toMatchObject({ room: null, conn: 'error', error: 'MAY_CHU_CHUA_CAP_NHAT' });
      expect(t.errors[store.get().error!]).toContain('Máy chủ');
    }
    expect(server.reconnect).not.toHaveBeenCalled();
    const room = await seated();
    room.on.joined({ role: 'player', version: gameVersion() });
    expect(store.get()).toMatchObject({ conn: 'connected', role: 'player', room: { phase: 'playing' } });
  });

  it('"Chơi với máy" asks for computer players', async () => {
    server.create.mockResolvedValue(new FakeRoom());
    await net.createRoom('Đức', 3);
    expect(server.create).toHaveBeenCalledWith('hanoi', expect.objectContaining({ name: 'Đức', bots: 3 }));
  });
});

describe('a button tapped twice', () => {
  it('sends its action once until the server answers — on a slow network the second tap came back as an error', async () => {
    const room = await seated();
    const sent = () => room.sent.filter((x) => x === 'action').length;
    net.act({ type: 'buy' });
    net.act({ type: 'buy' });
    expect(sent()).toBe(1);
    // Another choice is not the same tap.
    net.act({ type: 'declineBuy' });
    expect(sent()).toBe(2);
    // Answered: the same button again is meant (a second house on the same tile).
    const { state } = createGame({ players: [{ id: 'u1', character: 'C08' }, { id: 'u2', character: 'C05' }], seed: 3 });
    const build = { type: 'build', propertyId: 'P01' } as const;
    net.act(build);
    room.on.game({ state: publicView(state), events: [], clock: null });
    net.act(build);
    expect(sent()).toBe(4);
    room.on.error({ code: 'RULE', message: 'Not enough cash' });
    net.act(build);
    expect(sent()).toBe(5);
    // No answer at all: the button does not stay dead.
    vi.advanceTimersByTime(3000);
    net.act(build);
    expect(sent()).toBe(6);
  });
});

describe('countdowns', () => {
  it('are right on a computer whose clock is minutes off', async () => {
    const room = await seated();
    const server = Date.now() - 7 * 60_000;
    room.on.clock({ clock: { kind: 'roll', deadline: server + 15_000, now: server } });
    expect(store.get().clock!.deadline - Date.now()).toBe(15_000);
    const picking = { order: ['u1'], current: 'u1', available: [], clock: { kind: 'pick', deadline: server + 30_000, now: server } };
    room.on.room({ ...roomView('picking', [seat('u1', 'Đức')]), picking, now: server });
    expect(store.get().room!.picking!.clock!.deadline - Date.now()).toBe(30_000);
    // A server from before this fix does not say what time it is there.
    room.on.clock({ clock: { kind: 'roll', deadline: 123 } });
    expect(store.get().clock!.deadline).toBe(123);
  });
});

describe('results after the game', () => {
  it('keep the table as it was: names and colours do not change when somebody has left', async () => {
    const room = await seated();
    const { state } = createGame({ players: [{ id: 'u1', character: 'C08' }, { id: 'u2', character: 'C05' }], seed: 3 });
    room.on.game({ state: publicView(state), events: [], clock: null });
    room.on.gameOver({ winner: 'u2', ranking: [{ player: 'u2', score: 5 }, { player: 'u1', score: 1 }], seed: 1 });
    room.on.room(roomView('lobby', [seat('u1', 'Đức')]));
    expect(store.get().lastResult?.room.seats.map((s) => s.name)).toEqual(['Đức', 'Lan']);
  });
});

describe('invite links', () => {
  const at = (href: string) => new URL(href) as unknown as Location;
  const ITCH = 'https://example.itch.io/co-ty-phu';

  it('point to the itch.io page when the game runs on the public server', () => {
    const env = { VITE_PUBLIC_URL: ITCH, VITE_PUBLIC_SERVER: 'game.example' };
    // Inside itch.io's frame: the build names the server.
    const framed = { ...env, VITE_SERVER_URL: 'wss://game.example' };
    expect(net.inviteLink('ABC234', framed, at('https://html-classic.itch.zone/html/123/index.html'))).toBe(`${ITCH}?room=ABC234`);
    // On the public server's own address.
    expect(net.inviteLink('ABC234', { ...env, PROD: true }, at('https://game.example/'))).toBe(`${ITCH}?room=ABC234`);
    // The same build on somebody's own machine: that room is not on the public server.
    expect(net.inviteLink('ABC234', { ...env, PROD: true }, at('http://192.168.1.5:8080/'))).toBe('http://192.168.1.5:8080/?room=ABC234');
    expect(net.inviteLink('ABC234', {}, at('http://localhost:5173/'))).toBe('http://localhost:5173/?room=ABC234');
  });

  it('are read from the address, or — in itch.io’s frame — from the page around it', () => {
    expect(net.invitedRoom('http://localhost:5173/?room=abc234', '')).toBe('ABC234');
    expect(net.invitedRoom('https://html-classic.itch.zone/html/123/index.html', `${ITCH}?room=ABC234`)).toBe('ABC234');
    // Firefox / Safari only tell the site, not the page: the code is typed by hand.
    expect(net.invitedRoom('https://html-classic.itch.zone/html/123/index.html', 'https://example.itch.io/')).toBe('');
    for (const bad of ['', 'ABC', 'ABC1O0', '<script>', 'ABC2345']) {
      expect(net.invitedRoom(`http://localhost/?room=${encodeURIComponent(bad)}`, '')).toBe('');
    }
    expect(net.invitedRoom('not an address', 'neither is this')).toBe('');
  });
});

describe('waking the server from the itch.io page', () => {
  const answer = (ok: boolean, body: unknown = { ok: true }) => ({ ok, json: async () => body }) as Response;
  const calls = vi.fn();
  beforeEach(() => {
    calls.mockReset();
    vi.stubGlobal('fetch', calls);
    vi.stubEnv('VITE_SERVER_URL', 'wss://far.example');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('calls again and again until the server really answers, then says so and stops', async () => {
    calls
      .mockRejectedValueOnce(new TypeError('network'))
      .mockResolvedValueOnce(answer(false)) // the host's own "starting up" page
      .mockResolvedValue(answer(true));
    const stop = net.wakeServer();
    await vi.advanceTimersByTimeAsync(0);
    expect(String(calls.mock.calls[0][0])).toBe('https://far.example/health');
    expect(store.get().server).toBe('waking');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(store.get().server).toBe('ready');
    expect(calls).toHaveBeenCalledTimes(3);
    stop();
  });

  it('turned away again and again: it keeps calling, few times and far apart, also when tabs are switched', async () => {
    calls.mockRejectedValue(new TypeError('429 without CORS'));
    const stop = net.wakeServer();
    for (let i = 0; i < 60; i++) {
      await vi.advanceTimersByTimeAsync(1000);
      if (i < 9) document.dispatchEvent(new Event('visibilitychange'));
    }
    expect(store.get().server).toBe('waking');
    expect(calls.mock.calls.length).toBeLessThanOrEqual(4);
    calls.mockResolvedValue(answer(true));
    await vi.advanceTimersByTimeAsync(40_000);
    expect(store.get().server).toBe('ready');
    stop();
  });

  it('never awake: after a few minutes the player is told to wait and press again, not to check the network', async () => {
    calls.mockRejectedValue(new TypeError('429 without CORS'));
    server.create.mockRejectedValue(new Error('offline'));
    const stop = net.wakeServer();
    void net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect(store.get().conn).toBe('connecting');
    expect(server.create).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(store.get()).toMatchObject({ conn: 'error', error: 'SERVER_ASLEEP' });
    stop();
  });

  it('Tạo phòng while it sleeps: no knocking until it is awake, then straight in', async () => {
    let up: (r: Response) => void = () => undefined;
    calls.mockImplementationOnce(() => new Promise((ok) => (up = ok)));
    server.create.mockResolvedValue(new FakeRoom());
    const stop = net.wakeServer();
    const opening = net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(server.create).not.toHaveBeenCalled(); // a second call beside the first gets both turned away
    up(answer(true));
    await vi.advanceTimersByTimeAsync(0);
    await opening;
    expect(server.create).toHaveBeenCalledTimes(1);
    stop();
  });

  it('a held request: "waking" after a moment; back on the page it asks again; gone from home it stops', async () => {
    let up: (r: Response) => void = () => undefined;
    calls.mockImplementationOnce(() => new Promise((ok) => (up = ok))).mockResolvedValue(answer(true));
    const stop = net.wakeServer();
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.get().server).toBeNull();
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.get().server).toBe('waking');
    up(answer(true));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().server).toBe('ready');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(calls).toHaveBeenCalledTimes(2);
    stop();
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveBeenCalledTimes(2);
  });

  /** A call that the test answers when it likes. */
  const held = () => {
    let up: (r: Response) => void = () => undefined;
    calls.mockImplementationOnce(() => new Promise((ok) => (up = ok)));
    return (r: Response) => up(r);
  };

  it('given up, then pressed again on an awake server: straight in — it used to hang for 3 minutes', async () => {
    calls.mockResolvedValue(answer(true));
    const stop = net.wakeServer();
    await vi.advanceTimersByTimeAsync(0);
    server.create.mockReturnValueOnce(new Promise(() => undefined));
    void net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(1000);
    await net.leaveRoom();
    expect(store.get()).toMatchObject({ conn: 'idle', server: 'ready' });
    server.create.mockResolvedValue(new FakeRoom());
    void net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(0);
    expect(server.create).toHaveBeenCalledTimes(2);
    expect(store.get().conn).toBe('connected');
    stop();
  });

  it('a new room after "the room is gone", or after an old server, is opened at once', async () => {
    calls.mockResolvedValue(answer(true));
    sessionStorage.setItem('hanoi-monopoly:reconnect', 'ABC234:token');
    sessionStorage.setItem('hanoi-monopoly:secret', 's');
    server.reconnect.mockRejectedValue(notFound());
    server.joinById.mockRejectedValue(notFound());
    const stop = net.wakeServer();
    void net.reconnect();
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.get()).toMatchObject({ error: 'ROOM_GONE', server: 'ready' });
    const old = new FakeRoom();
    server.create.mockResolvedValueOnce(old).mockResolvedValue(new FakeRoom());
    void net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(0);
    old.on.joined({ role: 'player', version: '0-old' });
    expect(store.get().error).toBe('MAY_CHU_CHUA_CAP_NHAT');
    void net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(0);
    expect(server.create).toHaveBeenCalledTimes(2);
    stop();
  });

  it('a reloaded page with a seat wakes the server first, then takes the seat back', async () => {
    const up = held();
    sessionStorage.setItem('hanoi-monopoly:reconnect', 'ABC234:token');
    sessionStorage.setItem('hanoi-monopoly:secret', 's');
    server.reconnect.mockResolvedValue(new FakeRoom());
    const stop = net.wakeServer();
    void net.reconnect();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(store.get().conn).toBe('reconnecting');
    expect(server.reconnect).not.toHaveBeenCalled();
    expect(server.joinById).not.toHaveBeenCalled();
    up(answer(true));
    await vi.advanceTimersByTimeAsync(0);
    expect(server.reconnect).toHaveBeenCalledTimes(1);
    expect(store.get().conn).toBe('connected');
    stop();
  });

  it('given up while the seat waits for the server: nothing is sent when it wakes', async () => {
    const up = held();
    sessionStorage.setItem('hanoi-monopoly:reconnect', 'ABC234:token');
    sessionStorage.setItem('hanoi-monopoly:secret', 's');
    const stop = net.wakeServer();
    void net.reconnect();
    await vi.advanceTimersByTimeAsync(1000);
    await net.leaveRoom();
    up(answer(true));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(server.reconnect).not.toHaveBeenCalled();
    expect(server.joinById).not.toHaveBeenCalled();
    stop();
  });

  it('back on the page after a long while, "ready" is not trusted until the server answers again', async () => {
    calls.mockResolvedValueOnce(answer(true));
    server.create.mockResolvedValue(new FakeRoom());
    const stop = net.wakeServer();
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    const up = held();
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.get().server).toBe('ready'); // no flicker for a server that answers at once
    void net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(14_000);
    expect(server.create).not.toHaveBeenCalled();
    up(answer(true));
    await vi.advanceTimersByTimeAsync(0);
    expect(server.create).toHaveBeenCalledTimes(1);
    stop();
  });

  it('a try that fails while the server is being called waits for that call before the next one', async () => {
    calls.mockResolvedValueOnce(answer(true));
    let fail: (e: Error) => void = () => undefined;
    server.create.mockImplementationOnce(() => new Promise((_, no) => (fail = no))).mockResolvedValue(new FakeRoom());
    const stop = net.wakeServer();
    await vi.advanceTimersByTimeAsync(0);
    void net.createRoom('Đức');
    await vi.advanceTimersByTimeAsync(0);
    const up = held();
    document.dispatchEvent(new Event('visibilitychange'));
    fail(unreachable());
    await vi.advanceTimersByTimeAsync(15_000);
    expect(server.create).toHaveBeenCalledTimes(1);
    up(answer(true));
    await vi.advanceTimersByTimeAsync(0);
    expect(server.create).toHaveBeenCalledTimes(2);
    stop();
  });

  it('a home screen mounted twice shares one call', async () => {
    const up = held();
    net.wakeServer()();
    const stop = net.wakeServer();
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveBeenCalledTimes(1);
    up(answer(true));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().server).toBe('ready');
    stop();
  });
});
