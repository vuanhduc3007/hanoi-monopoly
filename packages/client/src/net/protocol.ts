import type { Action, GameEvent, PublicState } from '@hanoi-monopoly/engine';

/** Mirrors packages/server/README.md. */
export interface ClockInfo {
  kind: string;
  deadline: number;
  /** The server's clock when it sent this (older servers do not say). */
  now?: number;
  /** Giao dịch open: the clock is stopped at `deadline - now`. */
  paused?: boolean;
  /** Tài sản already added its extra time. */
  extended?: boolean;
}

export interface SeatView {
  id: string;
  name: string | null;
  /** A computer player taken in at the lobby: its number at this table (the client names it). */
  bot?: number | null;
  host: boolean;
  ready: boolean;
  character: string | null;
  /** Song nhân vật: the second character. */
  second?: string | null;
  connected: boolean;
  control: 'human' | 'bot';
  botReason: 'disconnect' | 'afk' | 'left' | null;
  /** Team games: 0-based team; null when teams are off. */
  team: number | null;
  /** Tutorial on: a new player (🎓), with a few extra seconds per decision. */
  learner?: boolean;
}

export interface RoomSettings {
  board: 'auto' | 'standard' | 'extended' | 'large';
  characters: boolean;
  scholarshipFund: boolean;
  buildingLimit: boolean;
  /** Sốt đất: rents rise from a certain round on. */
  landRush?: boolean;
  maxPlayers: number;
  allowSpectators: boolean;
  /** Number of teams; 0 = no teams. */
  teams: number;
  /** 'pick': choose in reverse turn order; 'random': characters drawn for everyone. */
  draft: 'pick' | 'random';
  /** Song nhân vật: two characters each (only at tables up to `dualMaxPlayers`). */
  dual?: boolean;
  /** How the computer players play: 'gentle' (Hiền) or 'normal' (Thường). */
  botLevel?: string;
}

export interface RoomView {
  code: string;
  phase: 'lobby' | 'picking' | 'playing' | 'over';
  settings: RoomSettings;
  you: string | null;
  seats: SeatView[];
  spectators: number;
  /** `order`: who picks when; everybody comes up twice in Song nhân vật. `index`: the pick being made. */
  picking: { order: string[]; index?: number; current: string; available: string[]; clock: ClockInfo | null } | null;
  /** The server's clock when it sent this. */
  now?: number;
}

export interface GameMsg {
  state: PublicState;
  events: GameEvent[];
  clock: ClockInfo | null;
}

export interface GameStats {
  rentPaid: Record<string, number>;
  rentEarned: Record<string, number>;
  rentByTile: Record<string, number>;
  knockouts?: { player: string; by: string | null; tile: string | null; amount: number; round: number }[];
  peak?: Record<string, { worth: number; round: number }>;
  offered?: Record<string, { round: number; by: string }>;
  earnedByTile?: Record<string, Record<string, number>>;
  rounds?: number;
}

/** Back after a computer played for you: what changed meanwhile. */
export interface AwayMsg {
  rounds: number;
  cashBefore: number;
  cash: number;
  gained: string[];
  lost: string[];
}

export interface GameOverMsg {
  winner: string | null;
  winnerTeam?: number | null;
  ranking: { player: string; score: number }[] | null;
  seed: number;
  stats?: GameStats;
}

export interface ChatMsg {
  from: string | null;
  spectator: boolean;
  text?: string;
  emote?: string;
  at: number;
  /** Added on arrival: a key, the sender's name (they may leave later), this device's time. */
  id?: number;
  name?: string;
  shownAt?: number;
}

/** An engine action without `player` — the server fills it in. */
export type ClientAction = Action extends infer A ? (A extends { player: string } ? Omit<A, 'player'> : A) : never;
