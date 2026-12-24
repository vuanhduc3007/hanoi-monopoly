import { Client, type Room } from 'colyseus.js';
import { gameVersion } from '@hanoi-monopoly/engine';
import { t } from '../i18n/vi';
import { D } from '../lib/gameData';
import { tutorial } from '../lib/tutorialStore';
import { pushToast, receiveChat, receiveGame, store } from '../store';
import type { AwayMsg, ChatMsg, ClientAction, ClockInfo, GameMsg, GameOverMsg, RoomView } from './protocol';

const ROOM_NAME = 'hanoi';
/** Sent with every knock: the server refuses a page whose rules are not its own, with this code. */
const version = gameVersion();
const OLD_PAGE = 'CO_BAN_MOI_TAI_LAI_TRANG';
/** The other way round: this page is newer than the server, which does not know its characters and cards. */
const OLD_SERVER = 'MAY_CHU_CHUA_CAP_NHAT';
const TOKEN_KEY = 'hanoi-monopoly:reconnect';
const NAME_KEY = 'hanoi-monopoly:name';
/** Per-tab player secret: lets a reloaded page take its seat back. */
const SECRET_KEY = 'hanoi-monopoly:secret';
/** Last room + secret, for browsers that lose sessionStorage on reload (in-app webviews). */
const LAST_KEY = 'hanoi-monopoly:last';
/** Room code → seat secret for recent rooms, so re-entering a code in a new tab takes the seat back. */
const SEATS_KEY = 'hanoi-monopoly:seats';
/** Set once this browser has been in a game: the next visits open on the usual home page. */
const PLAYED_KEY = 'hanoi-monopoly:played';
/** This tab's Ván đầu tiên room, so a reload keeps its short tips. */
const FIRST_KEY = 'hanoi-monopoly:first';
/**
 * Game server address: VITE_SERVER_URL if set; in a production build the
 * page's own origin (the server also serves the client, e.g. on Render);
 * in development the Vite page talks to the game server on port 2567.
 */
export function serverUrl(env: { VITE_SERVER_URL?: string; PROD?: boolean } = import.meta.env, loc: Location = location): string {
  if (env.VITE_SERVER_URL) return env.VITE_SERVER_URL;
  const ws = loc.protocol === 'https:' ? 'wss' : 'ws';
  return env.PROD ? `${ws}://${loc.host}` : `${ws}://${loc.hostname}:2567`;
}

interface PublicEnv {
  VITE_SERVER_URL?: string;
  PROD?: boolean;
  VITE_PUBLIC_URL?: string;
  VITE_PUBLIC_SERVER?: string;
}

/**
 * Invite link for a room. Rooms on the public server are shared as the public page
 * (VITE_PUBLIC_URL, the itch.io page); a copy of the game running anywhere else shares
 * its own address, because that is where the room is.
 */
export function inviteLink(code: string, env: PublicEnv = import.meta.env, loc: Location = location): string {
  const shared = !!env.VITE_PUBLIC_URL && new URL(serverUrl(env, loc)).host === env.VITE_PUBLIC_SERVER;
  return `${shared ? env.VITE_PUBLIC_URL : `${loc.origin}${loc.pathname}`}?room=${code}`;
}

/** Room codes as the server makes them (no 0/O, 1/I). */
const ROOM_CODE = /^[A-HJ-NP-Z2-9]{6}$/;

/**
 * Room code the player was invited to, or ''. itch.io shows the game in a frame and does
 * not hand the page's ?room= over, but most browsers (Chrome, Edge, Android) tell a frame
 * the full address of the page around it; Firefox only names the site, and probably Safari (not tried).
 */
export function invitedRoom(href: string = location.href, referrer: string = document.referrer): string {
  for (const from of [href, referrer]) {
    try {
      const code = (new URL(from).searchParams.get('room') ?? '').trim().toUpperCase();
      if (ROOM_CODE.test(code)) return code;
    } catch {
      /* not an address */
    }
  }
  return '';
}

/**
 * Copy text to the clipboard. The async API is refused inside a cross-origin
 * frame (itch.io), so fall back to copying from a hidden textarea.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    el.remove();
    return ok;
  }
}

let client: Client | null = null;
let room: Room | null = null;

function getClient(): Client {
  client ??= new Client(serverUrl());
  return client;
}

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function local(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function seatSecrets(): Record<string, string> {
  try {
    const v = JSON.parse(local()?.getItem(SEATS_KEY) ?? '{}') as unknown;
    return v && typeof v === 'object' ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function rememberSeat(code: string, secret: string): void {
  const all = Object.entries(seatSecrets()).filter(([c]) => c !== code);
  try {
    local()?.setItem(SEATS_KEY, JSON.stringify(Object.fromEntries([...all.slice(-9), [code, secret]])));
  } catch {
    /* ignore */
  }
}

function randomSecret(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** This tab's secret (created on first use). */
export function mySecret(): string {
  const ss = storage();
  let secret = ss?.getItem(SECRET_KEY) ?? null;
  if (!secret) {
    secret = randomSecret();
    ss?.setItem(SECRET_KEY, secret);
  }
  return secret;
}

/** Where to go back to after a reload: this tab's room, else the last room in this browser. */
export function resumeTarget(): { code: string; secret: string } | null {
  const token = storage()?.getItem(TOKEN_KEY);
  const secret = storage()?.getItem(SECRET_KEY);
  if (token && secret) return { code: token.split(':')[0], secret };
  // The browser-wide fallback is only for a real reload — a new tab is a new player.
  if (!wasReload()) return null;
  try {
    const last = JSON.parse(local()?.getItem(LAST_KEY) ?? 'null') as { code?: string; secret?: string } | null;
    if (last?.code && last.secret) return { code: last.code, secret: last.secret };
  } catch {
    /* ignore */
  }
  return null;
}

function wasReload(): boolean {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return nav?.type === 'reload';
  } catch {
    return false;
  }
}

function forget(): void {
  storage()?.removeItem(TOKEN_KEY);
  local()?.removeItem(LAST_KEY);
}

/** Never in a game from this browser: the first visit shows "Bạn muốn làm ai?". */
export function firstVisit(): boolean {
  try {
    return !localStorage.getItem(PLAYED_KEY) && !localStorage.getItem(SEATS_KEY);
  } catch {
    return false;
  }
}

function markPlayed(): void {
  try {
    localStorage.setItem(PLAYED_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}

/**
 * Server times as this device's clock sees them: a computer that runs some minutes fast
 * or slow would otherwise show every countdown as over (or far too long).
 */
function localClock(c: ClockInfo | null): ClockInfo | null {
  return c?.now === undefined ? c : { ...c, deadline: c.deadline + Date.now() - c.now };
}

function attach(r: Room, secret: string): void {
  room = r;
  storage()?.setItem(TOKEN_KEY, r.reconnectionToken);
  storage()?.setItem(SECRET_KEY, secret);
  local()?.setItem(LAST_KEY, JSON.stringify({ code: r.roomId, secret }));
  r.onMessage('joined', (m: { role: 'player' | 'spectator'; version?: string }) => {
    // Servers from before the versions let every page in and do not say theirs.
    if (m.version !== version) {
      out(OLD_SERVER);
      void r.leave(true);
      return;
    }
    // Only a seat is worth coming back to (a spectator must not overwrite it).
    if (m.role === 'player') {
      rememberSeat(r.roomId, secret);
      markPlayed();
      r.send('learner', { on: tutorial.get().enabled });
    }
    store.set({ role: m.role, firstGame: storage()?.getItem(FIRST_KEY) === r.roomId });
  });
  r.onMessage('room', (raw: RoomView) => {
    if (room !== r) return; // still on its way when we left
    const m: RoomView = {
      ...raw,
      picking: raw.picking && { ...raw.picking, clock: localClock(raw.picking.clock) },
    };
    const hold = D.config.moments?.endHoldMs ?? 0;
    store.set((s) =>
      m.phase === 'lobby' && s.room && s.room.phase !== 'lobby'
        ? {
            room: m,
            // The board stays a moment on the last move (the knock-out), then the results.
            game: s.gameOver && hold > 0 ? s.game : null,
            endHold: s.gameOver && hold > 0 && s.game ? Date.now() + hold : 0,
            clock: null,
            log: [],
            gameOver: null,
            turnOrder: null,
            lastCard: null,
            // A game just ended: keep its results to show over the lobby, with the table as it was.
            lastResult: s.gameOver ? { over: s.gameOver, state: s.game?.state ?? null, room: s.room } : null,
          }
        : m.phase !== 'lobby' && s.lastResult
          ? { room: m, lastResult: null, endHold: 0 }
          : { room: m },
    );
  });
  r.onMessage('game', (m: GameMsg) => {
    unanswered = null;
    receiveGame({ ...m, clock: localClock(m.clock) });
  });
  r.onMessage('clock', (m: { clock: ClockInfo | null }) => store.set({ clock: localClock(m.clock) }));
  r.onMessage('turnOrder', (m: { order: string[]; rolls: Record<string, number[][]> }) => store.set({ turnOrder: m }));
  r.onMessage('picked', () => undefined);
  r.onMessage('botTakeover', () => undefined);
  r.onMessage('humanBack', () => undefined);
  r.onMessage('away', (m: AwayMsg) => store.set({ away: m }));
  r.onMessage('seatTaken', (m: { seat: string; bot: number | null; name: string | null }) => {
    const bot = m.bot ? t.botName(m.bot) : t.computer;
    pushToast('SEAT_TAKEN_BY', t.late.taken(m.name || t.defaultName(1), bot));
  });
  r.onMessage('gameOver', (m: GameOverMsg) => store.set({ gameOver: m }));
  r.onMessage('chat', (m: ChatMsg) => receiveChat(m));
  r.onMessage('emote', (m: ChatMsg) => receiveChat(m));
  r.onMessage('error', (m: { code: string; message?: string }) => {
    unanswered = null;
    pushToast(m.code, m.message);
  });
  // Out for good, and no coming back by itself: the host removed us, the seat was opened
  // in another tab, or the server is not updated yet.
  const out = (why: string) => {
    if (room !== r) return;
    room = null;
    stop();
    if (why === 'KICKED' || why === OLD_SERVER) forget();
    else storage()?.removeItem(TOKEN_KEY);
    toHome();
    store.set({ conn: 'error', error: why });
  };
  r.onMessage('kicked', () => out('KICKED'));
  r.onMessage('replaced', () => out('REPLACED'));
  r.onLeave(() => {
    // Whatever the close code: we did not hang up, so try to get back. (A server that
    // restarts closes its rooms with the same code as a deliberate leave.)
    if (room !== r) return;
    room = null;
    void reconnect();
  });
  store.set({ conn: 'connected', error: null });
}

// ---------------------------------------------------------------- getting in

/** A sleeping server (it dozes off when nobody plays) needs about a minute, sometimes a few: keep knocking this long. */
const KNOCK_MS = 300_000;
/** A seat in a running game stays ours, so come back for this long after the last sign of life. */
const RETRY_MS = 10 * 60_000;
/** An unanswered try stops holding up the next one after this long. */
const ENTER_TRY_MS = 45_000;
const RETRY_TRY_MS = 10_000;
const MAX_PAUSE_MS = 5_000;

/** Goes up whenever older tries no longer count (the player left, or started something new). */
let generation = 0;
let giveUpAt = 0;
/** Ends the wait before the next try. */
let wake: (() => void) | null = null;
let reconnecting: Promise<boolean> | null = null;

function stop(): void {
  generation++;
  reconnecting = null;
  wake?.();
}

function pause(tries: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(id);
      wake = null;
      resolve();
    };
    const id = setTimeout(done, Math.min(MAX_PAUSE_MS, 700 * (tries + 1)));
    wake = done;
  });
}

/** Try again now instead of waiting for the next turn: the page is looked at again, or the network is back. */
export function retryNow(): void {
  giveUpAt = Math.max(giveUpAt, Date.now() + KNOCK_MS);
  wake?.();
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', retryNow);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && retryNow());
}

/**
 * One try at getting in. An answer that comes after `ms` still counts, unless the player
 * has left or another try was faster: then that connection is hung up.
 */
function tryOnce(gen: number, secret: string, ms: number, ask: () => Promise<Room>): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no answer')), ms);
    ask()
      .then((r) => {
        if (gen === generation && !room) attach(r, secret);
        else void r.leave(gen !== generation);
        resolve();
      }, reject)
      .finally(() => clearTimeout(timer));
  });
}

/** Why we did not get in: the room's own answer (ROOM_FULL, KICKED…), no such room, or no answer at all. */
function reasonOf(e: unknown): string {
  const { code, message } = (e ?? {}) as { code?: unknown; message?: unknown };
  const text = String(message ?? '');
  if (/^[A-Z_]+$/.test(text)) return text;
  if (text.includes('is locked')) return 'ROOM_FULL';
  return code === 4212 ? 'ROOM_NOT_FOUND' : 'CONNECT';
}

/** Knocks until the server answers, refuses, or stays silent for too long. */
async function enter(ask: (gen: number) => Promise<void>): Promise<void> {
  stop();
  const gen = generation;
  store.set({ conn: 'connecting', error: null });
  giveUpAt = Date.now() + KNOCK_MS;
  for (let i = 0; gen === generation && !room; i++) {
    await untilAwake(gen);
    if (gen !== generation || room) return;
    try {
      await ask(gen);
    } catch (e) {
      if (gen !== generation || room) return;
      const why = reasonOf(e);
      if (why !== 'CONNECT') return store.set({ conn: 'error', error: why });
      if (Date.now() >= giveUpAt) return store.set({ conn: 'error', error: calling && !awake ? 'SERVER_ASLEEP' : why });
      await pause(i);
    }
  }
}

/** Open a room; `bots` computer players sit down right away (Chơi với máy). */
export function createRoom(name: string, bots = 0): Promise<void> {
  saveName(name);
  const secret = mySecret();
  storage()?.removeItem(FIRST_KEY);
  return enter((gen) =>
    tryOnce(gen, secret, ENTER_TRY_MS, () => getClient().create(ROOM_NAME, { version, name, secret, ...(bots > 0 ? { bots } : {}) })),
  );
}

/** Ván đầu tiên: the newcomer plays `character` against gentle computers; the game starts at once. */
export function playFirstGame(name: string, character: string): Promise<void> {
  saveName(name);
  const secret = mySecret();
  return enter((gen) =>
    tryOnce(gen, secret, ENTER_TRY_MS, async () => {
      const r = await getClient().create(ROOM_NAME, { version, name, secret, first: character });
      storage()?.setItem(FIRST_KEY, r.roomId);
      return r;
    }),
  );
}

/** A friend who arrived during the game sits down in a computer player's seat. */
export function takeSeat(seat: string): void {
  room?.send('takeSeat', { seat });
}

export function joinRoom(code: string, name: string, spectator = false): Promise<void> {
  saveName(name);
  const id = code.trim().toUpperCase();
  const secret = mySecret();
  // Played in this room from this browser before (tab closed, phone restarted…)? Take that seat back.
  const saved = seatSecrets()[id];
  return enter(async (gen) => {
    if (saved && saved !== secret && !spectator) {
      try {
        return await tryOnce(gen, saved, ENTER_TRY_MS, () => getClient().joinById(id, { version, secret: saved, reclaim: true }));
      } catch (e) {
        if (reasonOf(e) === 'CONNECT') throw e;
        /* seat gone, or still open in another tab: join as usual */
      }
    }
    await tryOnce(gen, secret, ENTER_TRY_MS, () => getClient().joinById(id, { version, name, spectator, secret }));
  });
}

/** No answer for this long: say that the server is waking up. */
const ASLEEP_MS = 2500;
/** A sleeping server's host holds the request until it is up, about a minute. */
const HEALTH_MS = 70_000;
/** Between two calls; longer each time: the host turns away whoever calls a sleeping server too often. */
const HEALTH_PAUSE_MS = 10_000;
const HEALTH_MAX_PAUSE_MS = 40_000;

/** The home screen is calling the server (wakeServer). */
let calling = false;
/** The last call was answered, and no newer one is on its way: `store.server` is what the screen says, this is what we go by. */
let awake = false;
/** The call on its way, shared by home screens mounted one after the other (React StrictMode). */
let asking: Promise<boolean> | null = null;

/** Is the server up? One call at a time: beside a second one the host turns both away. */
function health(url: string): Promise<boolean> {
  if (asking) return asking;
  awake = false;
  const abort = new AbortController();
  const enough = setTimeout(() => abort.abort(), HEALTH_MS);
  const ask = async (): Promise<boolean> => {
    try {
      const r = await fetch(url, { cache: 'no-store', signal: abort.signal });
      awake = r.ok && (await r.json()).ok === true; // not the host's own "starting up" page
    } catch {
      /* turned away, or no network: call again */
    }
    clearTimeout(enough);
    return awake;
  };
  asking = ask().finally(() => (asking = null));
  return asking;
}

/** Forget the room. A home screen that is already up keeps what it knows of the server: it does not ask again by itself. */
function toHome(): void {
  store.reset(calling ? { server: store.get().server } : {});
}

/**
 * The server keeps itself awake (server/src/stayAwake.ts), but it can still be down for a while:
 * a new version, or the host restarts it. Call it while the player is still on the home screen,
 * until it really answers, and again when the player comes back to the page. What it finds is in
 * `store.server`. Returns what stops it.
 */
export function wakeServer(): () => void {
  const url = new URL(`${serverUrl().replace(/^ws/, 'http')}/health`);
  if (url.host === location.host) return () => undefined; // the page itself came from there
  let stopped = false;
  let next: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let fails = 0;
  let failedAt = -Infinity;
  const say = (server: 'waking' | 'ready') => {
    if (stopped) return;
    store.set({ server });
    if (server === 'ready') wake?.(); // whoever pressed Tạo phòng meanwhile goes in now
  };
  const call = async (): Promise<void> => {
    if (stopped || busy) return;
    busy = true;
    clearTimeout(next);
    const asleep = setTimeout(() => say('waking'), ASLEEP_MS);
    const up = await health(url.href);
    clearTimeout(asleep);
    busy = false;
    if (up) {
      fails = 0;
      return say('ready');
    }
    say('waking');
    failedAt = Date.now();
    if (!stopped) next = setTimeout(() => void call(), Math.min(HEALTH_MAX_PAUSE_MS, HEALTH_PAUSE_MS * ++fails));
  };
  // Switching to and fro between tabs must not become a flood of calls either.
  const back = () => document.visibilityState === 'visible' && Date.now() - failedAt >= HEALTH_PAUSE_MS && void call();
  document.addEventListener('visibilitychange', back);
  calling = true;
  void call();
  return () => {
    stopped = true;
    calling = false;
    clearTimeout(next);
    document.removeEventListener('visibilitychange', back);
  };
}

/** While the home screen is still waking the server, asking it for a room (or our seat) only gets in the way. */
async function untilAwake(gen: number): Promise<void> {
  for (let i = 0; calling && !awake && gen === generation && !room && Date.now() < giveUpAt; i++) await pause(i);
}

// ---------------------------------------------------------------- coming back

/**
 * Resume a dropped session (also after a page reload). Only one loop runs at a time
 * (React StrictMode mounts effects twice in development).
 */
export function reconnect(): Promise<boolean> {
  if (reconnecting) return reconnecting;
  const loop = comeBack().finally(() => {
    if (reconnecting === loop) reconnecting = null;
  });
  reconnecting = loop;
  return loop;
}

async function comeBack(): Promise<boolean> {
  const token = storage()?.getItem(TOKEN_KEY);
  const target = resumeTarget();
  if (room || !target) return !!room;
  const gen = ++generation;
  // Nobody needs to hear that yesterday's room is gone, only that the one on this screen is.
  const wasHere = !!token || !!store.get().room;
  store.set({ conn: 'reconnecting', error: null });
  giveUpAt = Date.now() + RETRY_MS;
  for (let i = 0; gen === generation && !room; i++) {
    await untilAwake(gen);
    if (gen !== generation || room) break;
    // 1. Colyseus reconnection token (works when the server already saw the old socket close).
    if (token) {
      try {
        await tryOnce(gen, target.secret, RETRY_TRY_MS, () => getClient().reconnect(token));
        continue;
      } catch {
        /* fall through */
      }
      if (gen !== generation || room) break;
    }
    // 2. Take the seat back with this player's secret. Behind a proxy (Render) the old
    //    socket can look alive for a while, which blocks plain reconnection. The name is
    //    for a lobby that gave the seat away meanwhile: it seats the player again.
    try {
      await tryOnce(gen, target.secret, RETRY_TRY_MS, () =>
        getClient().joinById(target.code, { version, secret: target.secret, resume: true, name: savedName() }),
      );
    } catch (e) {
      if (gen !== generation || room) break;
      const why = reasonOf(e);
      if (why !== 'CONNECT' || Date.now() >= giveUpAt) {
        const gone = why === 'NO_SEAT' || why === 'ROOM_NOT_FOUND';
        // An old page is only told to reload: the seat is still there for the new one.
        if (why !== 'CONNECT' && why !== OLD_PAGE) forget();
        toHome();
        if (wasHere || !gone) store.set({ conn: 'error', error: gone ? 'ROOM_GONE' : why });
        return false;
      }
      await pause(i);
    }
  }
  return !!room;
}

/** The room left last in this page: its invitation is over. */
let left = '';
export const leftRoom = (): string => left;

/** Back to the home screen: out of the room, or no longer trying to get in. */
export async function leaveRoom(): Promise<void> {
  left = room?.roomId ?? store.get().room?.code ?? left;
  forget();
  const r = room;
  room = null;
  stop();
  toHome();
  await r?.leave(true);
}

export function send(type: string, payload: unknown = {}): void {
  room?.send(type, payload);
}

/** Tutorial on/off (or start over): saved in this browser and shown to the table as 🎓. */
export function setTutorial(on: boolean, restart = false): void {
  if (restart) tutorial.restart();
  else tutorial.setEnabled(on);
  if (store.get().role === 'player') send('learner', { on: tutorial.get().enabled });
}

/**
 * The last action sent, until the server answers it. On a slow network a second tap on the
 * same button went out too, and came back as "not allowed" because the first had been done.
 */
let unanswered: { action: string; at: number } | null = null;
/** Without an answer for this long the same tap is let through again. */
const ANSWER_MS = 3000;

export function act(action: ClientAction): void {
  const tap = JSON.stringify(action);
  if (unanswered?.action === tap && Date.now() - unanswered.at < ANSWER_MS) return;
  unanswered = { action: tap, at: Date.now() };
  send('action', { action });
}
