import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { GameEvent, PublicState } from '@hanoi-monopoly/engine';
import { t } from './i18n/vi';
import { setBoard, setTableKind, setTablePlayers, setTeamSize } from './lib/gameData';
import { nameOf } from './lib/selectors';
import type { AwayMsg, ChatMsg, ClockInfo, GameMsg, GameOverMsg, RoomView } from './net/protocol';
import { movementRoll } from './three/path';

export interface LogLine {
  id: number;
  event: GameEvent;
}

/** A cash change to float over the board / player list. */
export interface MoneyChange {
  id: number;
  /** Whose piece it shows at. */
  player: string;
  /** Team games: the wallet is the team's, and so is the label. */
  team?: number;
  delta: number;
  reason: string;
  showAt: number;
}

export interface Toast {
  id: number;
  code: string;
  message?: string;
}

export interface AppState {
  conn: 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';
  /** Why the last try to get in (or back) ended: a code for t.errors, shown on the home screen. */
  error: string | null;
  /** What the home screen knows of a server that may be asleep; null: not asked, or no answer needed. */
  server: 'waking' | 'ready' | null;
  role: 'player' | 'spectator' | null;
  room: RoomView | null;
  game: GameMsg | null;
  clock: ClockInfo | null;
  log: LogLine[];
  chat: ChatMsg[];
  toasts: Toast[];
  turnOrder: { order: string[]; rolls: Record<string, number[][]> } | null;
  gameOver: GameOverMsg | null;
  /**
   * The game that just ended, shown over the lobby the room returns to (closed by the player).
   * `room` is the table as it was: people may have left the lobby since.
   */
  lastResult: { over: GameOverMsg; state: PublicState | null; room: RoomView } | null;
  /** Last card drawn, for the flip animation. */
  lastCard: { cardId: string; player: string; at: number } | null;
  /** Board animations (dice, walking) run until this time; prompts wait for it. */
  animUntil: number;
  /** A piece is being arrested right now (CSGT banner). */
  arrest: { player: string; at: number } | null;
  /** MC danh hài is pulling a piece to his tile right now: the `promoted` event. */
  pulled: { event: { type: string; [key: string]: unknown }; at: number } | null;
  /** The 3D board layer is running (it drives arrests and dice). */
  board3d: boolean;
  money: MoneyChange[];
  /** A player row was clicked: light up the tile they stand on for a moment. */
  spotlight: { player: string; at: number } | null;
  /** Back after a computer played for us: "Trong lúc bạn vắng". */
  away: AwayMsg | null;
  /** This is the newcomer's Ván đầu tiên: short tips, one at a time. */
  firstGame: boolean;
  /** Đủ bộ: this colour group's tiles glow gold for a moment. */
  glow: { group: string; until: number } | null;
  /** The game just ended: the board stays up until then (skippable) before the results. */
  endHold: number;
}

export const initialState: AppState = {
  conn: 'idle',
  error: null,
  server: null,
  role: null,
  room: null,
  game: null,
  clock: null,
  log: [],
  chat: [],
  toasts: [],
  turnOrder: null,
  gameOver: null,
  lastResult: null,
  lastCard: null,
  animUntil: 0,
  arrest: null,
  pulled: null,
  board3d: false,
  money: [],
  spotlight: null,
  away: null,
  firstGame: false,
  glow: null,
  endHold: 0,
};

const LOG_MAX = 300;
const CHAT_MAX = 100;
let state: AppState = initialState;
const listeners = new Set<() => void>();
let seq = 1;

export const store = {
  get: () => state,
  set(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
    const p = typeof patch === 'function' ? patch(state) : patch;
    state = { ...state, ...p };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  reset(keep: Partial<AppState> = {}) {
    state = { ...initialState, ...keep };
    listeners.forEach((l) => l());
  },
};

/** Applies a `game` message: new state, appended log, card flip. */
export function receiveGame(msg: GameMsg, now = Date.now()): void {
  setBoard(msg.state.config.board);
  setTablePlayers(msg.state.players.length);
  // Teams are dealt evenly: the largest team's size is what a player's skills split against.
  const teams = new Map<number, number>();
  for (const p of msg.state.players) if (p.team !== undefined && p.team !== null) teams.set(p.team, (teams.get(p.team) ?? 0) + 1);
  setTeamSize(teams.size ? Math.max(...teams.values()) : 0);
  setTableKind({ teams: teams.size > 0, dual: msg.state.players.some((p) => p.second) });
  store.set((s) => {
    const lines = msg.events.map((event) => ({ id: seq++, event }));
    const card = [...msg.events].reverse().find((e) => e.type === 'cardDrawn');
    // A new game (rematch) starts with gameCreated: clear the old log.
    const fresh = msg.events.some((e) => e.type === 'gameCreated');
    // Pieces are about to move: unsettled from the very first render, before the board has
    // worked out for how long (a card to draw flashed up as the dice were thrown).
    const moving = !!movementRoll(msg.events) || msg.events.some((e) => e.type === 'moved' || e.type === 'jailed');
    return {
      game: msg,
      clock: msg.clock,
      log: [...(fresh ? [] : s.log), ...lines].slice(-LOG_MAX),
      gameOver: fresh ? null : s.gameOver,
      animUntil: moving ? Math.max(s.animUntil, now + 100) : s.animUntil,
      lastCard: card ? { cardId: card.cardId as string, player: card.player as string, at: now } : s.lastCard,
    };
  });
}

/** A chat line or a ready-made one (emote). */
export function receiveChat(m: ChatMsg, now = Date.now()): void {
  store.set((s) => {
    const name = m.spectator ? t.spectator : nameOf(s.room, m.from);
    return { chat: [...s.chat, { ...m, id: seq++, name, shownAt: now }].slice(-CHAT_MAX) };
  });
}

/** The board held after the game's end goes: the lobby and the results come up. */
export function endTheHold(): void {
  if (state.endHold) store.set({ endHold: 0, game: state.room?.phase === 'lobby' ? null : state.game });
}

export function pushToast(code: string, message?: string): void {
  const id = seq++;
  store.set((s) => ({ toasts: [...s.toasts, { id, code, message }].slice(-4) }));
  setTimeout(() => store.set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), 4000);
}

export function useStore<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => select(state));
}

/**
 * The value from before the dice and the pieces started to move: what a throw leads to (cash,
 * log lines) shows when the piece arrives, not while the dice still roll. Use it outside the
 * board only: the board announces its animations in an effect of its own, which runs first.
 */
export function useSettled<T>(value: T): T {
  const [shown, setShown] = useState(value);
  const order = useRef({ sent: 0, shown: 0 });
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const turn = ++order.current.sent;
    const show = () => {
      // A later value may have been shown already: its animation was shorter.
      if (turn < order.current.shown) return;
      order.current.shown = turn;
      setShown(value);
    };
    const left = state.animUntil - Date.now();
    if (left <= 0) return show();
    const id = setTimeout(() => {
      timers.current.delete(id);
      show();
    }, left);
    timers.current.add(id);
  }, [value]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return shown;
}

/** True once the board animations announced via `animUntil` are over (re-renders when they end). */
export function useAnimSettled(): boolean {
  const until = useStore((s) => s.animUntil);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const left = until - Date.now();
    if (left <= 0) return;
    const id = setTimeout(() => setNow(Date.now()), left + 20);
    return () => clearTimeout(id);
  }, [until]);
  return Math.max(now, Date.now()) >= until;
}
