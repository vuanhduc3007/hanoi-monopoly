/**
 * Room logic, independent of Colyseus: lobby, turn-order roll, character
 * picks, the game clocks (GDD 7.2), bots replacing disconnected / AFK
 * players, chat, and the replay log. The Colyseus room only forwards
 * joins, leaves and messages here, so all of this is testable with a fake clock.
 */
import {
  type Action,
  actorOf,
  applyAction,
  auctionFloor,
  autoBoard,
  type BoardId,
  type BotOptions,
  botActionFor,
  createGame,
  dataFor,
  defaultConfig,
  defaultData,
  type GameConfig,
  type GameData,
  type GameEvent,
  type GameState,
  interleaveTeams,
  publicView,
  rollTurnOrder,
  netWorth,
  RuleError,
  tradeStillPossible,
  gameVersion,
} from '@hanoi-monopoly/engine';
import { playbackMs } from './pace';

export interface Timer {
  clear(): void;
}

export interface ClockLike {
  now(): number;
  setTimeout(fn: () => void, ms: number): Timer;
}

export interface Outbox {
  send(sessionId: string, type: string, message: unknown): void;
  broadcast(type: string, message: unknown): void;
}

export type BoardChoice = BoardId | 'auto';

export interface RoomSettings extends Omit<GameConfig, 'board'> {
  /** Board picked in the lobby; 'auto' resolves at start by the number of seats. */
  board: BoardChoice;
  maxPlayers: number;
  allowSpectators: boolean;
  /** Number of teams; 0 = no teams. */
  teams: number;
  /** 'pick': choose characters in reverse turn order; 'random': draw them for everyone. */
  draft: 'pick' | 'random';
  /** Song nhân vật: two characters each, when characters are on and the table is small enough. */
  dual: boolean;
  /** How the computer players play: 'gentle' (Hiền) or 'normal' (Thường), config `botLevels`. */
  botLevel: string;
}

export type Phase = 'lobby' | 'picking' | 'playing' | 'over';
export type BotReason = 'disconnect' | 'afk' | 'left';

export interface Seat {
  id: string;
  sessionId: string;
  name: string | null;
  /** A computer player added in the lobby: its number (the client names it). Null for people. */
  bot: number | null;
  /** Runs the lobby right now (see `settleHost`). */
  host: boolean;
  ready: boolean;
  character: string | null;
  /** Song nhân vật: the second character. */
  second: string | null;
  connected: boolean;
  /** Gone from the lobby for hostAwaySec or more: somebody else runs it meanwhile. */
  longAway: boolean;
  control: 'human' | 'bot';
  botReason: BotReason | null;
  /** Consecutive own turns in which a timer ran out. */
  afkTurns: number;
  timedOutThisTurn: boolean;
  /** Per-player secret from the browser; lets a reloaded page take its seat back. Never sent to clients. */
  secret: string | null;
  /** Panel the player has open: Tài sản (+2 min once) or Giao dịch (clock paused). */
  thinking: 'assets' | 'trade' | null;
  /** Tutorial on: the player is new, so their decision clocks run a little longer. */
  learner: boolean;
  /** Team games: 0-based team, null when teams are off. */
  team: number | null;
  /** A computer played this seat from this point: what the player had then, for "Trong lúc bạn vắng". */
  away?: { round: number; cash: number; tiles: string[] } | null;
}

export interface GameStats {
  rentPaid: Record<string, number>;
  rentEarned: Record<string, number>;
  rentByTile: Record<string, number>;
  /** Who went bankrupt when, and to whom (null: the bank): the results tell each player's own story. */
  knockouts?: { player: string; by: string | null; tile: string | null; amount: number; round: number }[];
  /** Each player's highest net worth, and the round it was reached. */
  peak?: Record<string, { worth: number; round: number }>;
  /** When a computer player first offered each person a deal, and which one. */
  offered?: Record<string, { round: number; by: string }>;
  /** Rent each player collected, tile by tile (tiles change hands: per owner). */
  earnedByTile?: Record<string, Record<string, number>>;
  /** Rounds the game lasted. */
  rounds?: number;
}

export interface GameLog {
  code: string;
  seed: number;
  config: GameConfig;
  players: { id: string; name: string | null; character: string | null; second?: string; team?: number }[];
  turnOrderRolls: Record<string, number[][]>;
  /** Cards drawn in this room's earlier games (they started at the bottom of their decks). */
  recentCards?: string[];
  actions: { at: number; action: Action }[];
  startedAt: number;
  finishedAt?: number;
  winner?: string | null;
}

/** Error codes sent to clients (the client translates them; no player-facing text here). */
export type ErrorCode =
  | 'ROOM_FULL'
  | 'GAME_STARTED'
  | 'NO_SPECTATORS'
  | 'NOT_HOST'
  | 'NOT_READY'
  | 'NOT_ENOUGH_PLAYERS'
  | 'BAD_CONFIG'
  | 'BAD_MESSAGE'
  | 'NOT_YOUR_PICK'
  | 'CHARACTER_TAKEN'
  | 'NOT_A_PLAYER'
  | 'BOT_CONTROLLED'
  | 'WRONG_PHASE'
  | 'RULE'
  | 'RATE_LIMIT'
  | 'NO_SEAT'
  | 'SEAT_TAKEN'
  | 'KICKED';

export class RoomError extends Error {
  constructor(public code: ErrorCode, message?: string) {
    super(message ?? code);
  }
}

export interface ControllerOptions {
  code: string;
  clock: ClockLike;
  outbox: Outbox;
  data?: GameData;
  /** Delay before a bot acts, so humans can follow (0 in tests). */
  botDelayMs?: number;
  /** Randomness for seeds and timed-out picks (default Math.random). */
  random?: () => number;
  /** End a running game (ranked by net worth) when nobody has been connected this long. Default 10 min. */
  abandonAfterMs?: number;
  onFinished?: (log: GameLog) => void;
  /** A seat moved to a new connection (page reload): drop the old one. */
  onReplaced?: (oldSessionId: string) => void;
  /** The host removed this player from the lobby: close their connection. */
  onKicked?: (sessionId: string) => void;
  /** A disconnected player's seat is gone: stop waiting for that connection. */
  onReleased?: (sessionId: string) => void;
}

type TimerKind = 'roll' | 'buy' | 'decision' | 'auction' | 'turn' | 'liquidation' | 'pick' | 'reveal' | 'rent';

const NAME_MAX = 20;
const CHAT_MAX = 200;
const CHAT_GAP_MS = 500;
const SYSTEM_ACTIONS = new Set(['timeout', 'closeAuction', 'endGame']);

export interface JoinOptions {
  name?: unknown;
  spectator?: unknown;
  secret?: unknown;
  resume?: unknown;
  reclaim?: unknown;
  /** Opening a room ("Chơi với máy"): how many computer players sit down with the host. */
  bots?: unknown;
  /** Ván đầu tiên: the character the newcomer chose; the game starts at once (config `firstGame`). */
  first?: unknown;
}

export class GameController {
  phase: Phase = 'lobby';
  seats: Seat[] = [];
  spectators = new Set<string>();
  settings: RoomSettings;
  state: GameState | null = null;
  log: GameLog | null = null;

  private d: GameData;
  private clock: ClockLike;
  private out: Outbox;
  private random: () => number;
  private botDelayMs: number;
  private nextSeat = 1;
  private lastChat = new Map<string, number>();
  /** Secrets of players the host removed: they cannot come back to this room. */
  private kicked = new Set<string>();
  /** Seat that opened the room: it runs the lobby whenever it is here. */
  private owner: string | null = null;

  // picking
  private turnOrder: string[] = [];
  private pickOrder: string[] = [];
  private pickIndex = 0;

  // clocks
  private decision: {
    key: string;
    kind: TimerKind;
    deadline: number;
    timer: Timer | null;
    fire: () => void;
    /** Seat whose clock this is (for Tài sản / Giao dịch). */
    actor: string | null;
    extended: boolean;
    /** Remaining ms while paused (Giao dịch open). */
    paused: number | null;
    /** Ends a pause that has lasted tradePauseMaxSec. */
    pauseCap: Timer | null;
    /** That happened: no second pause for the same decision. */
    pauseSpent: boolean;
    /** No clock: a lone person against computer players takes all the time they want. */
    untimed: boolean;
  } | null = null;
  private tradeTimers = new Map<string, Timer>();
  private disconnectTimers = new Map<string, Timer>();
  /** Lobby: per absent player, when to give the seat up. */
  private holdTimers = new Map<string, Timer>();
  private hostTimer: Timer | null = null;
  private botTimer: Timer | null = null;
  /** Players who said "Không trả giá" to the auction running now: nobody waits for them. */
  private passed = new Set<string>();
  /** Until when the boards are still playing the last moves; computer players wait for it. */
  private playingUntil = 0;
  /** Bumped on every applied action; a bot whose action was refused waits for the next change. */
  private version = 0;
  private botBlockedAt = -1;
  private abandonTimer: Timer | null = null;
  private turnNumber = 0;
  private turnStartedAt = 0;
  /** Since when the turn waits for somebody else (a market, an auction, another player's rent). */
  private othersSince: number | null = null;
  /** Whose turn `turnNumber` is (for AFK accounting). */
  private turnPlayer: string | null = null;
  /** That player did something by hand during the turn. */
  private turnTouched = false;
  stats: GameStats = { rentPaid: {}, rentEarned: {}, rentByTile: {} };
  /** Cards drawn in this room so far, oldest first: the next game deals them last. */
  private drawnCards: string[] = [];
  /** Who watches and what they are called; `seat`: came to play, and sits down after the game. */
  private watchers = new Map<string, { name: string | null; secret: string | null; seat: boolean }>();

  constructor(private o: ControllerOptions) {
    this.d = o.data ?? defaultData;
    this.clock = o.clock;
    this.out = o.outbox;
    this.random = o.random ?? Math.random;
    this.botDelayMs = o.botDelayMs ?? 800;
    const room = this.d.config.room;
    this.settings = {
      ...defaultConfig(this.d),
      board: room.defaults.board,
      maxPlayers: room.maxPlayers,
      allowSpectators: room.defaults.allowSpectators,
      teams: room.defaults.teams ?? 0,
      draft: room.defaults.draft ?? 'pick',
      dual: room.defaults.dual,
      botLevel: 'normal',
    };
  }

  private get timers() {
    return this.d.config.timers;
  }

  // ------------------------------------------------------------ membership

  /** Returns the role given to the new connection. Throws RoomError to refuse it. */
  join(sessionId: string, options: JoinOptions = {}): 'player' | 'spectator' {
    const secret = cleanSecret(options.secret);
    if (secret && this.kicked.has(secret)) throw new RoomError('KICKED');
    const mine = secret ? this.seats.find((s) => s.secret === secret) : undefined;
    // `reclaim`: a new tab in the same browser re-entering the room code. It may only
    // take a seat nobody is using, so it never kicks out a tab that is still open.
    if (mine && !(options.reclaim === true && mine.connected)) {
      this.takeOver(mine, sessionId);
      return 'player';
    }
    // Back in a lobby that gave the seat away meanwhile: sit down again like anyone else.
    const seatAgain = options.resume === true && this.phase === 'lobby';
    if ((options.resume === true && !seatAgain) || options.reclaim === true) throw new RoomError('NO_SEAT');
    const wantsSpectator = options.spectator === true;
    if (!wantsSpectator && this.phase === 'lobby') {
      // A table filled up with computer players still has room for a friend.
      if (this.seats.length >= this.settings.maxPlayers) {
        const spare = [...this.seats].reverse().find((s) => s.bot);
        if (spare) this.seats = this.seats.filter((s) => s !== spare);
      }
      if (this.seats.length >= this.settings.maxPlayers) {
        if (!this.settings.allowSpectators) throw new RoomError('ROOM_FULL');
      } else {
        const opening = this.seats.length === 0;
        this.seats.push({ ...this.newSeat(sessionId), name: cleanName(options.name), secret });
        const first = this.d.config.firstGame;
        if (opening && first && typeof options.first === 'string' && first.starters.includes(options.first)) {
          this.openFirstGame(options.first);
          return 'player';
        }
        if (opening && Number.isInteger(options.bots)) {
          const free = this.settings.maxPlayers - this.seats.length;
          for (let i = 0; i < Math.min(options.bots as number, free); i++) this.addBot();
        }
        this.settleLobby();
        this.broadcastRoom();
        return 'player';
      }
    }
    // A friend who came to play may still take a computer player's seat: let them in to choose one.
    const free = !wantsSpectator && this.phase === 'playing' && this.freeComputerSeats().length > 0;
    if (!this.settings.allowSpectators && !free) throw new RoomError(this.phase === 'lobby' ? 'ROOM_FULL' : 'GAME_STARTED');
    this.spectators.add(sessionId);
    this.watchers.set(sessionId, { name: cleanName(options.name), secret, seat: !wantsSpectator });
    this.syncAbandonTimer();
    this.thaw();
    this.sendSnapshot(sessionId);
    return 'spectator';
  }

  private newSeat(sessionId: string): Seat {
    return {
      id: `u${this.nextSeat++}`,
      sessionId,
      name: null,
      bot: null,
      host: false,
      ready: false,
      character: null,
      second: null,
      connected: true,
      longAway: false,
      control: 'human',
      botReason: null,
      afkTurns: 0,
      timedOutThisTurn: false,
      secret: null,
      thinking: null,
      learner: false,
      team: this.smallestTeam(),
    };
  }

  /** A computer player takes the next seat, under the lowest free number. */
  private addBot(): void {
    let n = 1;
    while (this.seats.some((s) => s.bot === n)) n++;
    const seat = this.newSeat('');
    this.seats.push({ ...seat, sessionId: `bot:${seat.id}`, bot: n, ready: true, control: 'bot' });
  }

  /** After lobby seats changed: somebody runs it, teams are even, and no computer player sits in an empty room. */
  private settleLobby(): void {
    if (!this.seats.some((s) => !s.bot)) this.seats = [];
    this.settleHost();
    this.evenBots();
  }

  /**
   * Who runs the lobby: the person who opened the room — unless they have been away for
   * hostAwaySec, then somebody who is here, until the owner is back. Never a computer player.
   */
  private settleHost(): void {
    const people = this.seats.filter((s) => !s.bot);
    const acting = people.find((s) => s.host);
    const around = (s: Seat | undefined) => !!s && (s.connected || !s.longAway);
    const present = people.find((s) => s.connected);
    const owner = people.find((s) => s.id === this.owner) ?? acting ?? present ?? people[0];
    this.owner = owner?.id ?? null;
    const host = around(owner) ? owner : around(acting) ? acting : (present ?? acting ?? owner);
    for (const s of this.seats) s.host = s === host;
  }

  /** Computer players keep the teams even: they move from the biggest team to the smallest. */
  private evenBots(): void {
    const n = this.settings.teams;
    if (!n) return;
    for (;;) {
      const counts = Array.from({ length: n }, (_, t) => this.seats.filter((s) => s.team === t).length);
      const big = counts.indexOf(Math.max(...counts));
      const small = counts.indexOf(Math.min(...counts));
      const mover = [...this.seats].reverse().find((s) => s.bot && s.team === big);
      if (counts[big] - counts[small] <= 1 || !mover) return;
      mover.team = small;
    }
  }

  /** People in the game who are here or may come back (no computer players, nobody gone by "Rời phòng"). */
  private people(): Seat[] {
    return this.seats.filter((s) => !s.bot && s.botReason !== 'left');
  }

  /** Every person who may come back is offline and nobody watches: the game waits for them. */
  private get frozen(): boolean {
    const people = this.people();
    return this.spectators.size === 0 && people.length > 0 && !people.some((s) => s.connected);
  }

  /** Somebody is back (or watching): clocks and bots that waited for people run again. */
  private thaw(): void {
    if (this.frozen) return;
    if (this.phase === 'playing') {
      // A clock that ran out on an empty table starts afresh, and so does the turn's.
      if (!this.decision) this.turnStartedAt = this.clock.now();
      this.syncDecisionTimer();
      this.scheduleBots();
    } else if (this.phase === 'picking') {
      if (!this.decision) this.startPickTimer();
      this.schedulePickBot();
    }
  }

  /**
   * A connection dropped. Returns true to keep it open for reconnection: in the lobby the
   * seat is kept lobbyHoldSec, in a game to the end (a bot plays meanwhile). `onReleased`
   * says when the wait is over.
   */
  leave(sessionId: string, consented: boolean): boolean {
    const hold = this.leaveInner(sessionId, consented);
    this.syncAbandonTimer();
    return hold;
  }

  private leaveInner(sessionId: string, consented: boolean): boolean {
    this.watchers.delete(sessionId);
    if (this.spectators.delete(sessionId)) return false;
    const seat = this.seatBySession(sessionId);
    if (!seat) return false;
    if (this.phase === 'lobby') {
      if (consented) {
        this.removeSeat(seat);
        return false;
      }
      this.lobbyAbsent(seat);
      this.broadcastRoom();
      return true;
    }
    if (this.phase === 'over') return false;
    seat.connected = false;
    if (seat.thinking) {
      seat.thinking = null;
      this.applyThinking();
    }
    if (consented) {
      this.toBot(seat, 'left');
    } else {
      this.disconnectTimers.set(
        seat.id,
        this.clock.setTimeout(() => {
          this.disconnectTimers.delete(seat.id);
          if (!seat.connected) this.toBot(seat, 'disconnect');
        }, this.timers.disconnectBotSec * 1000),
      );
    }
    this.broadcastRoom();
    return !consented;
  }

  /**
   * Lobby: someone's connection dropped — often the host, who switched apps to send the
   * invite link. The seat (and with it the room and its code) stays for lobbyHoldSec.
   */
  private lobbyAbsent(seat: Seat): void {
    seat.connected = false;
    seat.longAway = false;
    this.holdTimers.get(seat.id)?.clear();
    this.holdTimers.set(
      seat.id,
      this.clock.setTimeout(() => {
        if (this.phase === 'lobby' && !seat.connected) this.removeSeat(seat);
      }, this.timers.lobbyHoldSec * 1000),
    );
    if (!seat.host) return;
    this.hostTimer?.clear();
    this.hostTimer = this.clock.setTimeout(() => {
      this.hostTimer = null;
      if (this.phase !== 'lobby' || seat.connected) return;
      seat.longAway = true;
      this.settleHost();
      this.broadcastRoom();
    }, this.timers.hostAwaySec * 1000);
  }

  /** This seat is gone: stop holding it and, if its player is offline, their connection. */
  private release(seat: Seat): void {
    this.holdTimers.get(seat.id)?.clear();
    this.holdTimers.delete(seat.id);
    if (!seat.bot && !seat.connected) this.o.onReleased?.(seat.sessionId);
  }

  private clearLobbyTimers(): void {
    for (const t of this.holdTimers.values()) t.clear();
    this.holdTimers.clear();
    this.hostTimer?.clear();
    this.hostTimer = null;
  }

  /** That connection cannot come back any more. */
  dropSeat(sessionId: string): void {
    const seat = this.seatBySession(sessionId);
    if (seat && this.phase === 'lobby') this.removeSeat(seat);
  }

  /** The same player came back on a new connection (page reload): give them their seat. */
  private takeOver(seat: Seat, sessionId: string): void {
    const old = seat.sessionId;
    seat.sessionId = sessionId;
    if (old !== sessionId) this.o.onReplaced?.(old);
    this.rejoin(sessionId);
  }

  rejoin(sessionId: string): void {
    const seat = this.seatBySession(sessionId);
    if (!seat) return;
    seat.connected = true;
    this.disconnectTimers.get(seat.id)?.clear();
    this.disconnectTimers.delete(seat.id);
    this.holdTimers.get(seat.id)?.clear();
    this.holdTimers.delete(seat.id);
    if (this.phase === 'lobby') this.settleHost();
    // The player is back: they play again, whatever made the bot take over
    // (disconnect, AFK timeouts, or an earlier "Rời phòng").
    const away = this.awaySummary(seat);
    this.reclaim(seat, false);
    this.syncAbandonTimer();
    this.thaw();
    this.broadcastRoom();
    this.sendSnapshot(sessionId);
    if (away) this.out.send(sessionId, 'away', away);
  }

  /** What changed for this player while a computer played for them: rounds, cash, land. */
  private awaySummary(seat: Seat): { rounds: number; cashBefore: number; cash: number; gained: string[]; lost: string[] } | null {
    const was = seat.away;
    seat.away = null;
    const s = this.state;
    if (!was || !s || this.phase !== 'playing') return null;
    const p = s.players.find((x) => x.id === seat.id);
    if (!p) return null;
    const now = Object.keys(s.ownables).filter((id) => s.ownables[id].owner === seat.id);
    const rounds = s.turn.round - was.round;
    const gained = now.filter((id) => !was.tiles.includes(id));
    const lost = was.tiles.filter((id) => !now.includes(id));
    if (rounds === 0 && was.cash === p.cash && !gained.length && !lost.length) return null;
    return { rounds, cashBefore: was.cash, cash: p.cash, gained, lost };
  }

  /** Computer players a friend arriving during the game may replace (not the ones out of the game). */
  private freeComputerSeats(): Seat[] {
    const s = this.state;
    if (this.phase !== 'playing' || !s) return [];
    return this.seats.filter((x) => x.bot !== null && !s.players.find((p) => p.id === x.id)?.bankrupt);
  }

  /** A watcher takes a computer player's seat and plays it on from here (everybody is told). */
  private takeSeat(sessionId: string, seatId: unknown): void {
    const who = this.watchers.get(sessionId);
    if (!this.spectators.has(sessionId) || !who) throw new RoomError('NOT_A_PLAYER');
    const seat = this.freeComputerSeats().find((x) => x.id === seatId);
    if (!seat) throw new RoomError('SEAT_TAKEN');
    const was = seat.bot;
    this.spectators.delete(sessionId);
    this.watchers.delete(sessionId);
    Object.assign(seat, {
      sessionId,
      bot: null,
      name: who.name,
      secret: who.secret,
      connected: true,
      control: 'human',
      botReason: null,
      afkTurns: 0,
      timedOutThisTurn: false,
      ready: true,
      away: null,
    } satisfies Partial<Seat>);
    this.out.send(sessionId, 'joined', { role: 'player', code: this.o.code, version: gameVersion() });
    this.out.broadcast('seatTaken', { seat: seat.id, bot: was, name: who.name });
    this.syncAbandonTimer();
    // Two people now: the clocks run again for everybody.
    this.resyncClock();
    this.broadcastRoom();
    this.sendSnapshot(sessionId);
    this.scheduleBots();
  }

  /**
   * Ván đầu tiên: the newcomer plays the character they chose against a couple of gentle
   * computer players, first in turn order, without lobby or character picks.
   */
  private openFirstGame(character: string): void {
    const first = this.d.config.firstGame!;
    this.settings = { ...this.settings, botLevel: first.botLevel, dual: false, teams: 0, draft: 'pick', characters: true };
    for (let i = 0; i < first.bots; i++) this.addBot();
    this.settleLobby();
    const pool = first.botCharacters.filter((id) => id !== character && this.d.characters[id]);
    this.seats.forEach((seat, i) => {
      seat.character = i === 0 ? character : (pool[(i - 1) % pool.length] ?? null);
    });
    this.start(this.seats[0].id);
  }

  /** Nobody watching or playing: stop an endless all-bot game after a while. */
  private syncAbandonTimer(): void {
    const running = this.phase === 'playing' || this.phase === 'picking';
    const someone = this.spectators.size > 0 || this.seats.some((s) => s.connected && !s.bot);
    if (running && !someone) {
      this.abandonTimer ??= this.clock.setTimeout(() => {
        this.abandonTimer = null;
        if (this.phase === 'picking') {
          while (this.phase === 'picking') this.randomPick();
        }
        this.systemAction({ type: 'endGame' });
      }, this.o.abandonAfterMs ?? 10 * 60_000);
    } else {
      this.abandonTimer?.clear();
      this.abandonTimer = null;
    }
  }

  private removeSeat(seat: Seat): void {
    this.seats = this.seats.filter((s) => s !== seat);
    this.release(seat);
    this.settleLobby();
    this.broadcastRoom();
  }

  private toBot(seat: Seat, reason: BotReason): void {
    if (seat.control === 'bot' && seat.botReason !== 'disconnect') return;
    const p = this.state?.players.find((x) => x.id === seat.id);
    if (p && this.phase === 'playing' && !seat.away) {
      const s = this.state!;
      seat.away = { round: s.turn.round, cash: p.cash, tiles: Object.keys(s.ownables).filter((id) => s.ownables[id].owner === seat.id) };
    }
    seat.control = 'bot';
    seat.botReason = reason;
    this.out.broadcast('botTakeover', { seat: seat.id, reason });
    this.broadcastRoom();
    if (this.phase === 'picking') this.schedulePickBot();
    if (this.phase === 'playing') {
      this.resyncClock();
      this.scheduleBots();
    }
  }

  // ------------------------------------------------------------ messages

  message(sessionId: string, type: string, payload: unknown): void {
    try {
      this.handle(sessionId, type, (payload ?? {}) as Record<string, unknown>);
    } catch (e) {
      if (e instanceof RoomError) this.out.send(sessionId, 'error', { code: e.code, message: e.message });
      else if (e instanceof RuleError) this.out.send(sessionId, 'error', { code: 'RULE', message: e.message });
      else throw e;
    }
  }

  private handle(sessionId: string, type: string, m: Record<string, unknown>): void {
    const seat = this.seatBySession(sessionId);
    // What a browser sends by itself (page opened, panel closed) does not prove anybody is there.
    if (seat && type !== 'learner' && !(type === 'thinking' && !m.mode)) this.present(seat);
    if (type === 'chat' || type === 'emote') return this.chat(sessionId, type, m);
    if (type === 'takeSeat' && !seat) return this.takeSeat(sessionId, m.seat);
    if (!seat) throw new RoomError('NOT_A_PLAYER');
    switch (type) {
      case 'reclaim':
        if (this.phase !== 'playing' && this.phase !== 'picking') throw new RoomError('WRONG_PHASE');
        this.reclaim(seat);
        return;
      case 'thinking': {
        const mode = m.mode === 'assets' || m.mode === 'trade' ? m.mode : null;
        seat.thinking = mode;
        this.applyThinking();
        return;
      }
      case 'pass': {
        if (this.state?.pending?.type !== 'auction') return;
        this.passed.add(seat.id);
        const before = this.decision;
        this.syncDecisionTimer();
        if (this.decision !== before) this.out.broadcast('clock', { clock: this.clockInfo() });
        return;
      }
      case 'learner':
        seat.learner = m.on === true;
        return this.broadcastRoom();
      case 'setName':
        seat.name = cleanName(m.name);
        return this.broadcastRoom();
      case 'ready':
        this.requirePhase('lobby');
        seat.ready = m.ready !== false;
        return this.broadcastRoom();
      case 'setConfig':
        this.requirePhase('lobby');
        if (!seat.host) throw new RoomError('NOT_HOST');
        this.applySettings(m);
        return this.broadcastRoom();
      case 'setTeam': {
        this.requirePhase('lobby');
        const t = m.team;
        if (!this.settings.teams || !Number.isInteger(t) || (t as number) < 0 || (t as number) >= this.settings.teams) {
          throw new RoomError('BAD_CONFIG', 'team');
        }
        seat.team = t as number;
        seat.ready = seat.host;
        this.evenBots();
        return this.broadcastRoom();
      }
      case 'addBot':
        this.requirePhase('lobby');
        if (!seat.host) throw new RoomError('NOT_HOST');
        if (this.seats.length >= this.settings.maxPlayers) throw new RoomError('ROOM_FULL');
        this.addBot();
        this.evenBots();
        return this.broadcastRoom();
      case 'shuffleTeams':
        this.requirePhase('lobby');
        if (!seat.host) throw new RoomError('NOT_HOST');
        if (!this.settings.teams) throw new RoomError('BAD_CONFIG', 'teams');
        this.balanceTeams(true);
        return this.broadcastRoom();
      case 'kick':
        this.requirePhase('lobby');
        if (!seat.host) throw new RoomError('NOT_HOST');
        return this.kick(m.seat);
      case 'start':
        this.requirePhase('lobby');
        if (!seat.host) throw new RoomError('NOT_HOST');
        return this.start();
      case 'pick':
        this.requirePhase('picking');
        if (m.random === true) {
          if (this.currentPicker()?.id !== seat.id) throw new RoomError('NOT_YOUR_PICK');
          return this.randomPick();
        }
        return this.pick(seat, m.character);
      case 'action':
        this.requirePhase('playing');
        return this.playerAction(seat, m.action);
      default:
        throw new RoomError('BAD_MESSAGE', `Unknown message ${type}`);
    }
  }

  /** This player just did something by hand: they are not idle, whatever clock ran out on them. */
  private present(seat: Seat): void {
    seat.afkTurns = 0;
    if (this.phase !== 'playing' || seat.id !== this.turnPlayer) return;
    this.turnTouched = true;
    if (!seat.timedOutThisTurn) return;
    seat.timedOutThisTurn = false;
    this.resyncClock();
  }

  /** Host removes a player from the lobby; that browser cannot rejoin this room. */
  private kick(seatId: unknown): void {
    const target = this.seats.find((s) => s.id === seatId);
    if (!target || target.host) throw new RoomError('BAD_MESSAGE', 'seat');
    // A computer player, or someone who dropped out and may well come back: only free the seat.
    if (target.bot || !target.connected) return this.removeSeat(target);
    if (target.secret) this.kicked.add(target.secret);
    this.out.send(target.sessionId, 'kicked', {});
    this.removeSeat(target);
    this.o.onKicked?.(target.sessionId);
  }

  private requirePhase(p: Phase): void {
    if (this.phase !== p) throw new RoomError('WRONG_PHASE');
  }

  private applySettings(m: Record<string, unknown>): void {
    const next = { ...this.settings };
    const room = this.d.config.room;
    if (m.board !== undefined) {
      if (m.board !== 'auto' && !room.boards.includes(m.board as BoardId)) throw new RoomError('BAD_CONFIG', 'board');
      next.board = m.board as BoardChoice;
    }
    for (const k of ['characters', 'scholarshipFund', 'buildingLimit', 'landRush', 'dual', 'allowSpectators'] as const) {
      if (m[k] === undefined) continue;
      if (typeof m[k] !== 'boolean') throw new RoomError('BAD_CONFIG', k);
      next[k] = m[k] as boolean;
    }
    if (m.teams !== undefined) {
      const n = m.teams;
      if (n !== 0 && !room.teamCounts.includes(n as number)) throw new RoomError('BAD_CONFIG', 'teams');
      next.teams = n as number;
    }
    if (m.draft !== undefined) {
      if (m.draft !== 'pick' && m.draft !== 'random') throw new RoomError('BAD_CONFIG', 'draft');
      next.draft = m.draft;
    }
    if (m.botLevel !== undefined) {
      if (typeof m.botLevel !== 'string' || !this.d.config.botLevels?.[m.botLevel]) throw new RoomError('BAD_CONFIG', 'botLevel');
      next.botLevel = m.botLevel;
    }
    if (m.maxPlayers !== undefined) {
      const n = m.maxPlayers;
      if (!Number.isInteger(n) || (n as number) < room.minPlayers || (n as number) > room.maxPlayers) {
        throw new RoomError('BAD_CONFIG', 'maxPlayers');
      }
      if ((n as number) < this.seats.filter((s) => !s.bot).length) {
        throw new RoomError('BAD_CONFIG', 'maxPlayers below current players');
      }
      next.maxPlayers = n as number;
    }
    const teamsChanged = next.teams !== this.settings.teams;
    this.settings = next;
    // A smaller table: computer players get up first.
    while (this.seats.length > next.maxPlayers) {
      const spare = [...this.seats].reverse().find((s) => s.bot)!;
      this.seats = this.seats.filter((s) => s !== spare);
    }
    if (teamsChanged) this.balanceTeams(false);
    this.evenBots();
  }

  // ------------------------------------------------------------ teams

  /** Team with the fewest seats (lowest number on ties), or null with teams off. */
  private smallestTeam(): number | null {
    const n = this.settings.teams;
    if (!n) return null;
    const counts = Array.from({ length: n }, (_, t) => this.seats.filter((s) => s.team === t).length);
    return counts.indexOf(Math.min(...counts));
  }

  /** Deal every seat into teams evenly: in seat order, or shuffled. */
  private balanceTeams(shuffle: boolean): void {
    const n = this.settings.teams;
    const seats = [...this.seats];
    if (shuffle) {
      for (let i = seats.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [seats[i], seats[j]] = [seats[j], seats[i]];
      }
    }
    seats.forEach((s, i) => (s.team = n ? i % n : null));
  }

  /** Teams must each have a player and differ by at most one. */
  private teamsValid(seats: Seat[]): boolean {
    const n = this.settings.teams;
    if (!n) return true;
    if (seats.some((s) => s.team === null || s.team < 0 || s.team >= n)) return false;
    const counts = Array.from({ length: n }, (_, t) => seats.filter((s) => s.team === t).length);
    return Math.min(...counts) >= 1 && Math.max(...counts) - Math.min(...counts) <= 1;
  }

  private chat(sessionId: string, type: 'chat' | 'emote', m: Record<string, unknown>): void {
    const now = this.clock.now();
    if (now - (this.lastChat.get(sessionId) ?? -Infinity) < CHAT_GAP_MS) throw new RoomError('RATE_LIMIT');
    const raw = type === 'chat' ? m.text : m.emote;
    if (typeof raw !== 'string') throw new RoomError('BAD_MESSAGE');
    const text = raw.trim().slice(0, type === 'chat' ? CHAT_MAX : 32);
    if (!text) throw new RoomError('BAD_MESSAGE');
    this.lastChat.set(sessionId, now);
    const seat = this.seatBySession(sessionId);
    this.out.broadcast(type, { from: seat?.id ?? null, spectator: !seat, [type === 'chat' ? 'text' : 'emote']: text, at: now });
  }

  // ------------------------------------------------------------ start & picks

  /** The board this game is played on: the lobby choice, or by table size for 'auto'. */
  private resolveBoard(players = this.seats.length): BoardId {
    if (this.settings.board !== 'auto') return this.settings.board;
    return autoBoard(players, this.d);
  }

  /** `first`: Ván đầu tiên — this seat plays first and the characters are already dealt. */
  private start(first?: string): void {
    const room = this.d.config.room;
    // Somebody who is gone and never got ready does not hold the table up. Whoever was
    // ready (or opened the room) keeps the seat: a bot plays it until they are back.
    const seats = this.seats.filter((s) => s.connected || s.ready || s.id === this.owner);
    if (seats.length < room.minPlayers) throw new RoomError('NOT_ENOUGH_PLAYERS');
    if (seats.some((s) => !s.host && !s.ready && s.connected)) throw new RoomError('NOT_READY');
    // A fixed board must seat everyone (40 and 48 tiles: up to 6, 56 tiles: 8).
    if (!this.o.data && seats.length > dataFor(this.resolveBoard(seats.length)).maxPlayers) {
      throw new RoomError('BAD_CONFIG', 'board too small for this many players');
    }
    if (!this.teamsValid(seats)) throw new RoomError('BAD_CONFIG', 'teams');
    const gone = this.seats.filter((s) => !seats.includes(s));
    this.seats = seats;
    for (const s of gone) this.release(s);
    this.clearLobbyTimers();
    for (const s of seats) if (!s.connected) Object.assign(s, { control: 'bot', botReason: 'disconnect' });
    const seed = Math.floor(this.random() * 2 ** 32) >>> 0;
    const order = rollTurnOrder(
      this.seats.map((s) => s.id),
      seed ^ 0x5bd1e995,
    );
    // Team games alternate teams around the table.
    this.turnOrder = this.settings.teams
      ? interleaveTeams(order.order, (id) => this.seats.find((s) => s.id === id)!.team!)
      : order.order;
    if (first) this.turnOrder = [first, ...this.turnOrder.filter((id) => id !== first)];
    this.seats.sort((a, b) => this.turnOrder.indexOf(a.id) - this.turnOrder.indexOf(b.id));
    this.log = {
      code: this.o.code,
      seed,
      config: {
        characters: this.settings.characters,
        scholarshipFund: this.settings.scholarshipFund,
        buildingLimit: this.settings.buildingLimit,
        landRush: this.settings.landRush,
        board: this.resolveBoard(),
      },
      players: [],
      turnOrderRolls: order.rolls,
      recentCards: [...this.drawnCards],
      actions: [],
      startedAt: this.clock.now(),
    };
    this.out.broadcast('turnOrder', { order: this.turnOrder, rolls: order.rolls, teams: this.settings.teams > 0 });
    if (this.settings.characters && !first) {
      this.phase = 'picking';
      // Song nhân vật: a second round of picks in turn order, so nobody picks first twice.
      const dual = this.settings.dual && this.seats.length <= room.dualMaxPlayers;
      this.pickOrder = [...[...this.turnOrder].reverse(), ...(dual ? this.turnOrder : [])];
      this.pickIndex = 0;
      this.startPickTimer();
      this.broadcastRoom();
      this.schedulePickBot();
    } else {
      this.beginGame();
    }
  }

  availableCharacters(): string[] {
    const taken = new Set(this.seats.flatMap((s) => [s.character, s.second]));
    return Object.keys(this.d.characters).filter((c) => !taken.has(c));
  }

  private currentPicker(): Seat | undefined {
    return this.seats.find((s) => s.id === this.pickOrder[this.pickIndex]);
  }

  private startPickTimer(): void {
    // Bốc thăm: nobody chooses; each draw is revealed after a short pause.
    if (this.settings.draft === 'random') {
      const index = this.pickIndex;
      this.clock.setTimeout(() => {
        if (this.phase === 'picking' && this.pickIndex === index && !this.frozen) this.randomPick();
      }, this.timers.drawRevealSec * 1000);
      return;
    }
    this.setDecision(`pick:${this.pickIndex}`, 'pick', this.d.characterRules.pickTimerSec * 1000, () => this.randomPick());
  }

  private pick(seat: Seat, character: unknown): void {
    if (this.currentPicker()?.id !== seat.id) throw new RoomError('NOT_YOUR_PICK');
    if (typeof character !== 'string' || !this.d.characters[character]) throw new RoomError('BAD_MESSAGE');
    if (!this.availableCharacters().includes(character)) throw new RoomError('CHARACTER_TAKEN');
    this.assignPick(seat, character, false);
  }

  private randomPick(): void {
    const seat = this.currentPicker();
    if (!seat || this.phase !== 'picking') return;
    const free = this.availableCharacters();
    this.assignPick(seat, free[Math.floor(this.random() * free.length)], true);
  }

  private assignPick(seat: Seat, character: string, random: boolean): void {
    seat[seat.character ? 'second' : 'character'] = character;
    this.out.broadcast('picked', { seat: seat.id, character, random });
    this.pickIndex++;
    if (this.pickIndex >= this.pickOrder.length) {
      this.clearDecision();
      this.beginGame();
      return;
    }
    this.startPickTimer();
    this.broadcastRoom();
    this.schedulePickBot();
  }

  private schedulePickBot(): void {
    const seat = this.currentPicker();
    if (!seat || seat.control !== 'bot' || this.settings.draft === 'random') return;
    const index = this.pickIndex;
    this.clock.setTimeout(() => {
      if (this.phase === 'picking' && this.pickIndex === index && !this.frozen) this.randomPick();
    }, this.botDelayMs);
  }

  // ------------------------------------------------------------ game

  private beginGame(): void {
    const log = this.log!;
    log.players = this.seats.map((s) => ({
      id: s.id,
      name: s.name,
      character: s.character,
      ...(s.second ? { second: s.second } : {}),
      ...(this.settings.teams && s.team !== null ? { team: s.team } : {}),
    }));
    const players = log.players.map((p) => ({ ...p, name: p.name ?? undefined }));
    if (!this.o.data) this.d = dataFor(log.config.board);
    const created = createGame({ players, seed: log.seed, config: log.config, recentCards: log.recentCards }, this.d);
    this.state = created.state;
    this.phase = 'playing';
    this.turnNumber = this.state.turn.number;
    this.turnStartedAt = this.clock.now();
    this.turnPlayer = this.state.players[this.state.turn.current].id;
    this.turnTouched = false;
    this.broadcastRoom();
    this.afterChange(created.events);
  }

  /** Hand a seat back from the bot to its (connected) human. */
  private reclaim(seat: Seat, announce = true): void {
    if (seat.control !== 'bot') return;
    seat.control = 'human';
    seat.botReason = null;
    seat.afkTurns = 0;
    seat.timedOutThisTurn = false;
    this.out.broadcast('humanBack', { seat: seat.id });
    if (announce) this.broadcastRoom();
  }

  private playerAction(seat: Seat, raw: unknown): void {
    // Acting in the game means the player is here again.
    if (seat.control === 'bot') this.reclaim(seat);
    if (!raw || typeof raw !== 'object' || typeof (raw as { type?: unknown }).type !== 'string') {
      throw new RoomError('BAD_MESSAGE');
    }
    const action = { ...(raw as Action), player: seat.id } as Action;
    if (SYSTEM_ACTIONS.has(action.type)) throw new RoomError('BAD_MESSAGE', `${action.type} is server-only`);
    this.apply(action);
  }

  private systemAction(action: Action): void {
    if (this.phase !== 'playing' || !this.state) return;
    try {
      this.apply(action);
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
    }
  }

  private apply(action: Action): void {
    const r = applyAction(this.state!, action, this.d);
    this.state = r.state;
    this.version++;
    this.log!.actions.push({ at: this.clock.now(), action });
    this.afterChange(r.events);
  }

  private afterChange(events: GameEvent[]): void {
    const s = this.state!;
    if (events.some((e) => e.type === 'auctionStarted')) this.passed.clear();
    this.collectStats(events);
    if (s.turn.number !== this.turnNumber) this.onTurnPassed();
    this.syncTradeTimers();
    if (s.status === 'over') {
      this.finish(events);
      return;
    }
    this.syncDecisionTimer();
    this.out.broadcast('game', { state: publicView(s), events, clock: this.clockInfo() });
    this.playingUntil = Math.max(this.playingUntil, this.clock.now() + playbackMs(events, this.d.config.animation));
    if (this.onlyComputersLeft()) return this.systemAction({ type: 'endGame' });
    this.scheduleBots();
  }

  /** At a table with computer players every person is out: nobody is left to play for. */
  private onlyComputersLeft(): boolean {
    if (!this.seats.some((s) => s.bot)) return false;
    return this.people().every((s) => this.state!.players.find((p) => p.id === s.id)?.bankrupt ?? true);
  }

  /**
   * AFK accounting for the player whose turn just ended (GDD 7.2): so many turns in a row in
   * which a clock ran out and they did nothing at all → a bot plays on for them.
   */
  private onTurnPassed(): void {
    const s = this.state!;
    const seat = this.seats.find((x) => x.id === this.turnPlayer);
    if (seat) {
      seat.afkTurns = seat.timedOutThisTurn && !this.turnTouched ? seat.afkTurns + 1 : 0;
      seat.timedOutThisTurn = false;
      if (seat.control === 'human' && seat.afkTurns >= this.timers.afkTurnsBeforeBot) this.toBot(seat, 'afk');
    }
    this.turnNumber = s.turn.number;
    this.turnStartedAt = this.clock.now();
    this.turnPlayer = s.players[s.turn.current].id;
    this.turnTouched = false;
  }

  private syncTradeTimers(): void {
    const s = this.state!;
    // An offer that can no longer go through (a tile sold or built on, the cash spent) is withdrawn.
    const stale = s.status === 'playing' ? s.trades.find((t) => !tradeStillPossible(s, t, this.d)) : undefined;
    if (stale) {
      this.clock.setTimeout(() => {
        if (this.state?.trades.some((t) => t.id === stale.id && !tradeStillPossible(this.state!, t, this.d))) {
          this.systemAction({ type: 'cancelTrade', tradeId: stale.id });
        }
      }, 0);
    }
    const live = new Set(s.trades.map((t) => t.id));
    for (const [id, t] of this.tradeTimers) {
      if (!live.has(id)) {
        t.clear();
        this.tradeTimers.delete(id);
      }
    }
    for (const id of live) {
      if (this.tradeTimers.has(id)) continue;
      this.tradeTimers.set(
        id,
        this.tradeExpiry(id),
      );
    }
  }

  /** Offers lapse after tradeOfferSec — but never while the recipient's side has Giao dịch open. */
  private tradeExpiry(id: string): Timer {
    return this.clock.setTimeout(() => {
      const t = this.state?.trades.find((x) => x.id === id);
      const team = t && this.state!.players.find((p) => p.id === t.to)?.team;
      const side = t
        ? this.state!.players.filter((p) => p.id === t.to || (team !== undefined && p.team === team && !p.bankrupt)).map((p) => p.id)
        : [];
      // A lone person against computers takes all the time they want, offers to them too.
      const people = this.people();
      const lone = this.seats.some((x) => x.bot) && people.length === 1 && people[0].control === 'human' && side.includes(people[0].id);
      if (lone || this.seats.some((x) => side.includes(x.id) && x.thinking === 'trade')) {
        this.tradeTimers.set(id, this.tradeExpiry(id));
        return;
      }
      this.tradeTimers.delete(id);
      this.systemAction({ type: 'cancelTrade', tradeId: id });
    }, this.timers.tradeOfferSec * 1000);
  }

  /** The clock may run differently now (a player is back, or only one is left): tell the table. */
  private resyncClock(): void {
    const before = this.decision;
    this.syncDecisionTimer();
    if (this.decision !== before) this.out.broadcast('clock', { clock: this.clockInfo() });
  }

  /** One decision clock at a time; it only restarts when the decision changes. */
  private syncDecisionTimer(): void {
    const s = this.state!;
    const pend = s.pending;
    const t = this.timers;
    const a = this.d.economy.auction;
    // The turn's own clock does not run while the others decide.
    if (this.othersDecide()) this.othersSince ??= this.clock.now();
    else if (this.othersSince !== null) {
      this.turnStartedAt += this.clock.now() - Math.max(this.othersSince, this.turnStartedAt);
      this.othersSince = null;
    }
    if (pend?.type === 'auction') {
      const bid = `auction:${pend.propertyId}:${pend.highBid}:${pend.highBidder}`;
      const open = this.mayBeRaised(pend);
      let ms = (pend.highBidder ? a.resetSec : a.timerSec) * 1000;
      if (!open) {
        // Nobody else can or wants to bid: no need to sit through the countdown.
        const left = this.decision?.key === bid ? this.decision.deadline - this.clock.now() : ms;
        ms = Math.min(left, a.settledSec * 1000);
      }
      this.setDecision(open ? bid : `${bid}:settled`, 'auction', ms, () => this.systemAction({ type: 'closeAuction' }));
      return;
    }
    const base = `${s.turn.number}:${s.turn.phase}:${JSON.stringify(s.turn.dice)}:${s.players[s.turn.current].position}`;
    let kind: TimerKind;
    let ms: number;
    let idle = false;
    if (pend) {
      const byType: Partial<Record<string, [TimerKind, number]>> = {
        buy: ['buy', t.buyDecisionSec],
        liquidation: ['liquidation', t.liquidationSec],
        revealCard: ['reveal', t.revealCardSec ?? t.buyDecisionSec],
        payRent: ['rent', t.payRentSec ?? t.buyDecisionSec],
        payTax: ['rent', t.payRentSec ?? t.buyDecisionSec],
        gamble: ['decision', t.gambleSec ?? t.buyDecisionSec],
        sicboBet: ['decision', t.sicboBetSec ?? t.buyDecisionSec],
        marketPick: ['decision', t.marketPickSec ?? t.buyDecisionSec],
        marketBuy: ['decision', t.marketBuySec ?? t.buyDecisionSec],
      };
      const [k, sec] = byType[pend.type] ?? ['decision', t.buyDecisionSec];
      kind = k;
      ms = sec * 1000;
    } else if (s.turn.phase === 'roll') {
      kind = 'roll';
      ms = t.rollSec * 1000;
    } else {
      kind = 'turn';
      ms = Math.max(1000, this.turnStartedAt + t.turnSec * 1000 - this.clock.now());
      // A clock already ran out on this player and they have touched nothing since: they are
      // away, so the table does not sit through the rest of the turn.
      idle = !!this.seats.find((x) => x.id === s.players[s.turn.current].id)?.timedOutThisTurn;
      if (idle) ms = Math.min(ms, t.idleEndTurnSec * 1000);
    }
    const key = pend
      ? `${base}:${pend.type}:${'player' in pend ? pend.player : ''}:${'propertyId' in pend ? pend.propertyId : ''}:${pend.type === 'liquidation' ? pend.task.amount : ''}`
      : `${base}:${kind}${idle ? ':idle' : ''}`;
    this.setDecision(key, kind, ms, () => this.onDecisionTimeout());
  }

  /** The game waits for somebody who is not the player whose turn it is. */
  private othersDecide(): boolean {
    const s = this.state!;
    const pend = s.pending;
    if (!pend) return false;
    const now = s.players[s.turn.current].id;
    if (pend.type === 'auction') return true;
    return 'waiting' in pend ? pend.waiting.some((id) => id !== now) : pend.player !== now;
  }

  /** Someone besides the leader may still bid: a person with the money who has not passed, a computer that wants to. */
  private mayBeRaised(pend: Extract<GameState['pending'], { type: 'auction' }>): boolean {
    const s = this.state!;
    const min = pend.highBidder ? pend.highBid + this.d.economy.auction.minIncrement : auctionFloor(this.d, pend);
    const leader = s.players.find((p) => p.id === pend.highBidder);
    return this.seats.some((seat) => {
      const p = s.players.find((x) => x.id === seat.id)!;
      if (!pend.eligible.includes(p.id) || p.bankrupt || p === leader) return false;
      if (p.team !== undefined && p.team === leader?.team) return false;
      if (seat.control === 'bot') return botActionFor(s, p.id, this.d, this.botOptions(seat))?.type === 'bid';
      return !this.passed.has(p.id) && p.cash >= min;
    });
  }

  private onDecisionTimeout(): void {
    const s = this.state;
    if (!s) return;
    const actor = actorOf(s);
    const seat = this.seats.find((x) => x.id === actor);
    if (seat && seat.control === 'human' && actor === s.players[s.turn.current].id) seat.timedOutThisTurn = true;
    this.systemAction({ type: 'timeout' });
  }

  private setDecision(what: string, kind: TimerKind, ms: number, fire: () => void): void {
    const actor =
      this.phase === 'picking' ? (this.currentPicker()?.id ?? null) : this.state ? actorOf(this.state) : null;
    const untimed = kind !== 'auction' && this.waitsForLonePerson(actor);
    const key = untimed ? `${what}:untimed` : what;
    if (this.decision?.key === key) return;
    this.clearDecision();
    // New players (tutorial on) read a hint before answering: a few extra seconds per decision.
    const seat = this.seats.find((x) => x.id === actor);
    if (seat?.learner && seat.control === 'human' && kind !== 'turn' && kind !== 'pick') ms += (this.timers.learnerExtraSec ?? 0) * 1000;
    this.decision = {
      key,
      kind,
      deadline: this.clock.now() + ms,
      timer: null,
      fire,
      actor,
      extended: false,
      paused: null,
      pauseCap: null,
      pauseSpent: false,
      untimed,
    };
    if (untimed) return;
    this.armDecision();
    this.applyThinking(false);
  }

  /** The table waits for one person and everyone else is a computer player: no need to hurry them. */
  private waitsForLonePerson(actor: string | null): boolean {
    if (!this.seats.some((s) => s.bot)) return false;
    const people = this.people();
    if (people.length !== 1 || people[0].control !== 'human') return false;
    const pend = this.phase === 'playing' ? this.state?.pending : null;
    if (pend?.type === 'sicboBet' || pend?.type === 'marketPick') return pend.waiting.includes(people[0].id);
    return actor === people[0].id;
  }

  private armDecision(): void {
    const d = this.decision;
    if (!d) return;
    d.timer?.clear();
    const key = d.key;
    d.timer = this.clock.setTimeout(() => {
      if (this.decision?.key === key) this.decision = null;
      // Nobody is here to miss it: `thaw` starts this clock afresh when somebody is back.
      if (this.frozen) return;
      d.fire();
    }, Math.max(0, d.deadline - this.clock.now()));
  }

  /**
   * The actor's open panel bends their clock: Tài sản adds assetsExtraSec once
   * per decision, Giao dịch pauses it until the panel closes (tradePauseMaxSec at most).
   */
  private applyThinking(announce = true): void {
    const d = this.decision;
    if (!d || !d.actor || d.untimed) return;
    const seat = this.seats.find((x) => x.id === d.actor);
    const mode = seat?.thinking ?? null;
    let changed = false;
    const resume = () => {
      d.pauseCap?.clear();
      d.pauseCap = null;
      d.deadline = this.clock.now() + (d.paused ?? 0);
      d.paused = null;
      this.armDecision();
    };
    if (mode === 'trade' && d.paused === null && !d.pauseSpent) {
      d.timer?.clear();
      d.timer = null;
      d.paused = Math.max(0, d.deadline - this.clock.now());
      // Left open and forgotten, the panel must not stop the table for good.
      d.pauseCap = this.clock.setTimeout(() => {
        if (this.decision !== d || d.paused === null) return;
        d.pauseSpent = true;
        if (seat) seat.thinking = null;
        resume();
        this.out.broadcast('clock', { clock: this.clockInfo() });
      }, this.timers.tradePauseMaxSec * 1000);
      changed = true;
    } else if (mode !== 'trade' && d.paused !== null) {
      resume();
      changed = true;
    }
    if (mode === 'assets' && !d.extended && d.paused === null) {
      d.extended = true;
      d.deadline += (this.timers.assetsExtraSec ?? 120) * 1000;
      if (d.kind === 'turn') this.turnStartedAt += (this.timers.assetsExtraSec ?? 120) * 1000;
      this.armDecision();
      changed = true;
    }
    if (changed && announce) this.out.broadcast('clock', { clock: this.clockInfo() });
  }

  private clearDecision(): void {
    this.decision?.timer?.clear();
    this.decision?.pauseCap?.clear();
    this.decision = null;
  }

  clockInfo(): { kind: TimerKind; deadline: number; now: number; paused?: boolean; extended?: boolean } | null {
    const d = this.decision;
    if (!d || d.untimed) return null;
    const now = this.clock.now();
    return {
      kind: d.kind,
      deadline: d.paused !== null ? now + d.paused : d.deadline,
      // Players' own clocks may be minutes off: they count down from here.
      now,
      ...(d.paused !== null ? { paused: true } : {}),
      ...(d.extended ? { extended: true } : {}),
    };
  }

  // ------------------------------------------------------------ bots

  private scheduleBots(): void {
    if (this.botTimer || this.phase !== 'playing' || this.frozen) return;
    const next = this.nextBotAction();
    if (!next) return;
    // Decide as soon as the piece has arrived; ending a turn shows nothing new, so it is
    // quicker. A delay of 0 (tests) plays flat out.
    const pause = next.type === 'endTurn' ? this.botDelayMs / 2 : this.botDelayMs;
    const wait = this.botDelayMs && Math.max(pause, this.playingUntil - this.clock.now());
    this.botTimer = this.clock.setTimeout(() => {
      this.botTimer = null;
      if (this.phase !== 'playing' || this.frozen) return;
      const a = this.nextBotAction();
      if (!a) return;
      try {
        this.apply(a);
      } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        console.warn(`[${this.o.code}] bot action refused: ${JSON.stringify(a)} — ${e.message}`);
        this.botBlockedAt = this.version; // the decision clock will move the game on
        return;
      }
      this.scheduleBots();
    }, wait);
  }

  private nextBotAction(): Action | null {
    const s = this.state;
    if (!s || this.botBlockedAt === this.version) return null;
    // Offers are answered before anyone plays on, as in the simulator: their sender might
    // otherwise build on the land he offered, and the deal could no longer go through.
    const asked = new Set(s.trades.map((t) => t.to));
    const seats = this.seats.filter((x) => x.control === 'bot').sort((a, b) => Number(asked.has(b.id)) - Number(asked.has(a.id)));
    for (const seat of seats) {
      const a = botActionFor(s, seat.id, this.d, this.botOptions(seat));
      if (a) return a;
    }
    return null;
  }

  /**
   * How a seat's computer plays: a computer player at the room's level, trading with the
   * people at the table by price; standing in for an absent person, it trades nothing away.
   */
  private botOptions(seat: Seat): Partial<BotOptions> {
    const people = this.seats.filter((x) => x.bot === null && x.control === 'human').map((x) => x.id);
    if (seat.bot === null) return { standIn: true, people };
    return { ...(this.d.config.botLevels?.[this.settings.botLevel] ?? {}), people };
  }

  // ------------------------------------------------------------ end

  /** Rents for the results screen, and which cards the table has seen. */
  private collectStats(events: GameEvent[]): void {
    const add = (m: Record<string, number>, k: string, v: number) => (m[k] = (m[k] ?? 0) + v);
    const s = this.state;
    if (s && events.length) {
      const peak = (this.stats.peak ??= {});
      for (const p of s.players) {
        if (p.bankrupt) continue;
        const w = netWorth(s, p.id, this.d);
        if (!peak[p.id] || w > peak[p.id].worth) peak[p.id] = { worth: w, round: s.turn.round };
      }
      this.stats.rounds = s.turn.round;
    }
    for (const e of events) {
      if (e.type === 'bankrupt') {
        (this.stats.knockouts ??= []).push({
          player: e.player as string,
          by: typeof e.creditor === 'string' ? e.creditor : null,
          tile: e.kind === 'rent' && typeof e.reason === 'string' ? e.reason : null,
          amount: (e.paid as number) ?? 0,
          round: this.state?.turn.round ?? 0,
        });
      }
      if (e.type === 'tradeProposed') {
        const tr = e.trade as { from: string; to: string };
        const from = this.seats.find((x) => x.id === tr.from);
        const to = this.seats.find((x) => x.id === tr.to);
        if (from?.bot && to && to.bot === null) (this.stats.offered ??= {})[to.id] ??= { round: this.state?.turn.round ?? 0, by: from.id };
      }
      if (e.type === 'cardDrawn') this.drawnCards = [...this.drawnCards.filter((id) => id !== e.cardId), e.cardId as string];
      // The rent that bankrupts somebody is paid with everything he had left.
      if (e.type === 'bankrupt' && e.kind === 'rent' && typeof e.creditor === 'string' && (e.paid as number) > 0) {
        add(this.stats.rentPaid, e.player as string, e.paid as number);
        add(this.stats.rentEarned, e.creditor, e.paid as number);
        add(this.stats.rentByTile, e.reason as string, e.paid as number);
        add(((this.stats.earnedByTile ??= {})[e.creditor] ??= {}), e.reason as string, e.paid as number);
        continue;
      }
      if (e.type !== 'payment' || e.kind !== 'rent') continue;
      const amount = e.amount as number;
      add(this.stats.rentPaid, e.from as string, amount);
      add(this.stats.rentEarned, (e.to as { id: string }).id, amount);
      add(this.stats.rentByTile, e.reason as string, amount);
      add(((this.stats.earnedByTile ??= {})[(e.to as { id: string }).id] ??= {}), e.reason as string, amount);
    }
  }

  /** After a game: the room goes back to its lobby with the players still here. */
  private backToLobby(): void {
    this.dispose();
    // Still connected (an AFK player too: their screen follows the room) and not gone for
    // good. Computer players stay for another game.
    const gone = this.seats.filter((s) => !s.connected || s.botReason === 'left');
    this.seats = this.seats.filter((s) => !gone.includes(s));
    for (const s of gone) this.release(s);
    for (const s of this.seats) {
      const fresh = { character: null, second: null, botReason: null, afkTurns: 0, timedOutThisTurn: false, thinking: null, away: null };
      Object.assign(s, fresh, s.bot ? { ready: true, control: 'bot' } : { ready: false, control: 'human' });
    }
    this.state = null;
    this.log = null;
    this.stats = { rentPaid: {}, rentEarned: {}, rentByTile: {} };
    this.version = 0;
    this.botBlockedAt = -1;
    this.phase = 'lobby';
    // Friends who came to play and could only watch sit down now, while there is room
    // (a computer player gets up for them).
    for (const [sessionId, who] of this.watchers) {
      if (!who.seat || !this.spectators.has(sessionId)) continue;
      if (this.seats.length >= this.settings.maxPlayers) {
        const spare = [...this.seats].reverse().find((x) => x.bot);
        if (!spare) break;
        this.seats = this.seats.filter((x) => x !== spare);
      }
      this.spectators.delete(sessionId);
      this.watchers.delete(sessionId);
      this.seats.push({ ...this.newSeat(sessionId), name: who.name, secret: who.secret });
      this.out.send(sessionId, 'joined', { role: 'player', code: this.o.code, version: gameVersion() });
    }
    this.settleLobby();
    this.broadcastRoom();
  }

  private finish(events: GameEvent[]): void {
    const s = this.state!;
    this.phase = 'over';
    this.clearDecision();
    this.botTimer?.clear();
    this.botTimer = null;
    this.abandonTimer?.clear();
    this.abandonTimer = null;
    for (const t of this.tradeTimers.values()) t.clear();
    this.tradeTimers.clear();
    for (const t of this.disconnectTimers.values()) t.clear();
    this.disconnectTimers.clear();
    const log = this.log!;
    log.finishedAt = this.clock.now();
    log.winner = s.winner;
    this.out.broadcast('game', { state: publicView(s), events, clock: null });
    this.out.broadcast('gameOver', {
      winner: s.winner,
      winnerTeam: s.winnerTeam ?? null,
      ranking: s.ranking,
      seed: s.seed,
      stats: this.stats,
      log,
    });
    this.o.onFinished?.(log);
    // Everyone lands back in the room's lobby at once; the results show over it.
    this.backToLobby();
  }

  dispose(): void {
    this.abandonTimer?.clear();
    this.abandonTimer = null;
    this.clearDecision();
    this.botTimer?.clear();
    this.botTimer = null;
    for (const t of this.tradeTimers.values()) t.clear();
    this.tradeTimers.clear();
    for (const t of this.disconnectTimers.values()) t.clear();
    this.disconnectTimers.clear();
    this.clearLobbyTimers();
  }

  // ------------------------------------------------------------ views

  seatBySession(sessionId: string): Seat | undefined {
    return this.seats.find((s) => s.sessionId === sessionId);
  }

  roomView(sessionId?: string) {
    const picker = this.phase === 'picking' ? this.currentPicker() : undefined;
    return {
      code: this.o.code,
      phase: this.phase,
      settings: this.settings,
      you: sessionId ? (this.seatBySession(sessionId)?.id ?? null) : null,
      seats: this.seats.map((s) => ({
        id: s.id,
        name: s.name,
        bot: s.bot,
        host: s.host,
        // Whoever opened the room is in the game also while somebody stands in for them.
        ready: s.ready || s.id === this.owner,
        character: s.character,
        second: s.second,
        connected: s.connected,
        control: s.control,
        botReason: s.botReason,
        team: s.team,
        learner: s.learner,
      })),
      spectators: this.spectators.size,
      now: this.clock.now(),
      picking: picker
        ? { order: this.pickOrder, index: this.pickIndex, current: picker.id, available: this.availableCharacters(), clock: this.clockInfo() }
        : null,
    };
  }

  private broadcastRoom(): void {
    for (const s of this.seats) if (s.connected && !s.bot) this.out.send(s.sessionId, 'room', this.roomView(s.sessionId));
    for (const id of this.spectators) this.out.send(id, 'room', this.roomView(id));
  }

  private sendSnapshot(sessionId: string): void {
    this.out.send(sessionId, 'room', this.roomView(sessionId));
    if (this.state) this.out.send(sessionId, 'game', { state: publicView(this.state), events: [], clock: this.clockInfo() });
  }
}

function cleanSecret(raw: unknown): string | null {
  return typeof raw === 'string' && raw.length >= 16 && raw.length <= 128 ? raw : null;
}

function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  return name || null;
}
