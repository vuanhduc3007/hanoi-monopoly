import boardJson from '../../../data/board.json';
import boardExtendedJson from '../../../data/board-extended.json';
import boardLargeJson from '../../../data/board-large.json';
import economyJson from '../../../data/economy.json';
import cardsJson from '../../../data/cards.json';
import charactersJson from '../../../data/characters.json';
import configJson from '../../../data/config.json';
import type { BoardId, DeckName, Effect } from './types';

export type TileType = 'corner' | 'property' | 'transport' | 'utility' | 'card' | 'tax';

export interface TileDef {
  position: number;
  type: TileType;
  ref: string;
  name: string;
}

export interface RentTable {
  base: number;
  h1: number;
  h2: number;
  h3: number;
  h4: number;
  hotel: number;
}

export interface OwnableDef {
  id: string;
  kind: 'property' | 'transport' | 'utility';
  position: number;
  name: string;
  price: number;
  mortgage: number;
  group?: string;
  rent?: RentTable;
  buildCost?: number;
}

export interface GroupDef {
  name: string;
  color: string;
  properties: string[];
}

export interface CardDef {
  id: string;
  name: string;
  effect: Effect;
  keep?: boolean;
  kind?: 'instant' | 'duration';
  /** A card about this character: in the deck only when somebody plays them. */
  needsCharacter?: string;
  deck: DeckName;
}

export interface CharacterDef {
  id: string;
  name: string;
  /**
   * What the character starts with, a base figure like `economy.startingCash` (left out: the
   * usual sum). It is the knob that keeps characters even, so tables may have their own below.
   * `characterFor` adds it to the sheet as a `starting_cash` trait: above the usual sum a
   * strength, below it a weakness.
   */
  startingCash?: number;
  passives: Effect[];
  drawbacks: Effect[];
  skill: Effect & { name: string };
  /** A second, smaller skill with its own button and its own cooldown. */
  extraSkill?: Effect & { name: string };
  /**
   * Different numbers for some table sizes (small tables play very differently):
   * the first entry whose `players` lists the game's player count replaces
   * `startingCash` / `passives` / `drawbacks` and shallow-merges into `skill`.
   */
  byTableSize?: TableSizeOverride[];
  /**
   * Different numbers for team games and / or Song nhân vật, applied after `byTableSize`:
   * every matching entry, in order (`players` optionally narrows it).
   */
  byMode?: ModeOverride[];
}

export interface TableSizeOverride {
  players: number[];
  startingCash?: number;
  passives?: Effect[];
  drawbacks?: Effect[];
  skill?: Partial<Effect>;
  extraSkill?: Partial<Effect>;
}

export interface ModeOverride {
  teams?: boolean;
  dual?: boolean;
  players?: number[];
  startingCash?: number;
  passives?: Effect[];
  drawbacks?: Effect[];
  skill?: Partial<Effect>;
  extraSkill?: Partial<Effect>;
}

/** What a character's numbers depend on besides the player count. */
export interface TableKind {
  teams?: boolean;
  /** Song nhân vật: everyone plays two characters. */
  dual?: boolean;
}

/** The character's own numbers for this kind of table (`byMode`), in the order they apply. */
export function modeOverrides(def: CharacterDef, players: number, table: TableKind = {}): ModeOverride[] {
  return (def.byMode ?? []).filter(
    (m) =>
      (m.teams === undefined || m.teams === !!table.teams) &&
      (m.dual === undefined || m.dual === !!table.dual) &&
      (!m.players || m.players.includes(players)),
  );
}

/** A character as it plays at a table of `players` players. */
export function characterFor(d: GameData, id: string, players: number, table: TableKind = {}): CharacterDef {
  const def = d.characters[id];
  const o = def.byTableSize?.find((x) => x.players.includes(players));
  let out: CharacterDef = !o
    ? def
    : {
        ...def,
        passives: o.passives ?? def.passives,
        drawbacks: o.drawbacks ?? def.drawbacks,
        skill: { ...def.skill, ...o.skill } as CharacterDef['skill'],
        ...(def.extraSkill ? { extraSkill: { ...def.extraSkill, ...o.extraSkill } as CharacterDef['skill'] } : {}),
      };
  let cash = o?.startingCash ?? def.startingCash;
  for (const m of modeOverrides(def, players, table)) {
    out = {
      ...out,
      passives: m.passives ?? out.passives,
      drawbacks: m.drawbacks ?? out.drawbacks,
      skill: { ...out.skill, ...m.skill } as CharacterDef['skill'],
      ...(out.extraSkill ? { extraSkill: { ...out.extraSkill, ...m.extraSkill } as CharacterDef['skill'] } : {}),
    };
    cash = m.startingCash ?? cash;
  }
  const usual = d.economy.startingCash;
  if (cash === undefined || cash === usual) return out;
  const line: Effect = { type: 'starting_cash', value: cash };
  return cash > usual ? { ...out, passives: [...out.passives, line] } : { ...out, drawbacks: [...out.drawbacks, line] };
}

export interface Economy {
  currency: string;
  startingCash: number;
  goSalary: number;
  /**
   * Money on every board: multiplies `startingCash` and `goSalary`, the characters' own
   * figures too, so their perks keep their size (economy.json; 1.500 → 2.000, 200 → 250).
   */
  moneyScale?: { startingCash?: number; goSalary?: number };
  /** Added to every salary (incl. character overrides) on longer boards. */
  goSalaryBonus?: number;
  /** A bigger board's salary against the 40-tile board's (on top of `moneyScale`); applied before the bonus. */
  goSalaryMultiplier?: number;
  /** A bigger board's starting cash against the 40-tile board's (on top of `moneyScale`), rounded up to tens. */
  startingCashMultiplier?: number;
  taxes: Record<string, number>;
  jailFine: number;
  jailMaxTurns: number;
  mortgageRate: number;
  unmortgageInterest: number;
  buildingSellRate: number;
  /**
   * Xây sớm: in a colour group of at least `minGroupSize` tiles, a side missing no more than
   * `missing` of them may build up to `maxLevel` on each tile it holds.
   */
  earlyBuild?: { minGroupSize: number; missing: number; maxLevel: number };
  /**
   * Mua đất thế chấp: once the owner let `graceTurns` of his own turns go by without
   * redeeming, opponents may buy the tile for `priceRate` × list price (`perTurn` a turn).
   */
  mortgageSale?: { priceRate: number; graceTurns: number; perTurn: number };
  /**
   * Sốt đất (rooms that play with it): the rents of full sets rise by `step` × the normal rent in round
   * `fromRound` and again every `everyRounds` rounds, without end.
   */
  landRush?: { fromRound: number; everyRounds: number; step: number };
  /** Stations / utilities an owner needs of a kind for the Sốt đất to raise them (left out: every rent rises). */
  landRushHeld?: number;
  /** How many rises later lone land starts to follow (left out: never). */
  landRushLoneLag?: number;
  /** Thuế đầu cơ: share of the list price per lone tile, at every pass through the start during a Sốt đất. */
  speculationTax?: number;
  monopolyBaseRentMultiplier: number;
  buildingLimit: { houses: number; hotels: number };
  transportRent: number[];
  utilityMultiplier: Record<string, number>;
  housesForHotel: number;
  /**
   * `floorRate`: the first bid is at least this share of the list price (rounded up to tens),
   * so a tile never goes for a token sum just because the other players are broke.
   */
  auction: {
    startBid: number;
    floorRate?: number;
    minIncrement: number;
    timerSec: number;
    resetSec: number;
    /** The countdown once nobody else can or wants to raise. */
    settledSec: number;
    /** Computer players raise by this share of the list price (never less than `minIncrement`). */
    botStepRate: number;
  };
}

export interface CardRules {
  unownedPaymentsGoTo: string;
  selfPaymentSkipped: boolean;
  cardPaymentsToBankGoToFundWhenEnabled: boolean;
  durationEndsAt: string;
  tripleDoubleDrawsEvent: boolean;
}

export interface RoomConfigData {
  room: {
    maxPlayers: number;
    /** Song nhân vật (two characters each) is for tables up to this many players. */
    dualMaxPlayers: number;
    minPlayers: number;
    defaults: {
      characters: boolean;
      scholarshipFund: boolean;
      buildingLimit: boolean;
      landRush: boolean;
      /** Song nhân vật: everyone plays two characters. */
      dual: boolean;
      allowSpectators: boolean;
      /** 'auto' picks the biggest board whose `autoBoardFrom` threshold the table reaches. */
      board: BoardId | 'auto';
      /** Number of teams (0 = everyone for themselves). */
      teams: number;
      /** 'pick': players choose in reverse turn order; 'random': characters are drawn for everyone. */
      draft: 'pick' | 'random';
    };
    roomCodeLength: number;
    boards: BoardId[];
    /** Seats from which 'auto' uses each bigger board (standard otherwise). */
    autoBoardFrom: Partial<Record<BoardId, number>>;
    /** Team counts the lobby offers. */
    teamCounts: number[];
    /** Computer players waiting at the table when someone presses "Chơi với máy". */
    soloBots?: number;
  };
  timers: Record<string, number>;
  /**
   * How long the board takes to play a move: the dice fall, then the piece walks tile by
   * tile (a long walk speeds up to fit `walkMaxMs`). The client plays with these numbers
   * and the server makes computer players wait for them. The rest is the time they
   * leave people to follow: `readMs` a skill's banner, `cardMs` a drawn card, `lookMs` money or
   * land changing hands, `glanceMs` a house or a mortgage, `arriveMs` where a piece has stopped,
   * `turnMs` whose turn begins.
   */
  animation: { diceMs: number; stepMs: number; walkMaxMs: number; hopMs: number; arrestMs: number; pullMs: number; readMs: number; cardMs: number; lookMs: number; glanceMs: number; arriveMs: number; turnMs: number };
  /**
   * Against offer spam: open offers one side may have waiting with another, and offers
   * it may send that side in one turn (a counter-offer does not count).
   */
  tradeLimits?: { openPerPartner: number; perPartnerPerTurn: number };
  /**
   * How computers trade with people (bot.ts). From `fromRound` on a computer may bring a
   * person an offer good for both, the table at most one every `tableEveryRounds` rounds,
   * each pair every `pairEveryRounds`, never to a person who leads by `leaderBy` × the
   * average. A person's offer is taken when the computer gains at least `acceptMinRate` of
   * the dearest tile's price and `share` times what the person gains.
   */
  botTrade?: {
    fromRound: number;
    pairEveryRounds: number;
    tableEveryRounds: number;
    minGainRate: number;
    acceptMinRate: number;
    share: number;
    leaderBy: number;
    /** A person this far ahead gets no deal from computers, unless it completes their own group. */
    refuseLeaderBy: number;
    keepCash: number;
    acceptKeepCash: number;
  };
  /** Computer levels a room can choose: bot options per level ('gentle' is "Hiền"). */
  botLevels?: Record<string, Record<string, number>>;
  /** Ván đầu tiên: the first game of a new visitor. */
  firstGame?: { bots: number; botLevel: string; starters: string[]; botCharacters: string[] };
  /** Big moments: rent sizes as a share of the starting cash, and how long the board stays at the end. */
  moments?: { bigRentShare: number; hugeRentShare: number; endHoldMs: number };
  fund: { inflows: string[]; payout: string; start: number };
}

export interface GameData {
  /** Which board this data describes. */
  id: BoardId;
  /** Most players this board seats. */
  maxPlayers: number;
  board: TileDef[];
  groups: Record<string, GroupDef>;
  ownables: Record<string, OwnableDef>;
  economy: Economy;
  cardRules: CardRules;
  decks: Record<DeckName, CardDef[]>;
  cards: Record<string, CardDef>;
  characters: Record<string, CharacterDef>;
  characterRules: CharacterRules;
  config: RoomConfigData;
}

export interface CharacterRules {
  pickOrder: string;
  unique: boolean;
  pickTimerSec: number;
  skillUsesPerGame: number;
  /** Skills recharge this many of the player's own turns after use (0 = once per game). */
  skillCooldownRounds: number;
  discountsApplyTo: string;
}

export interface RawData {
  board: unknown;
  economy: unknown;
  cards: unknown;
  characters: unknown;
  config: unknown;
}

/** Normalises the raw JSON files into lookup tables the engine uses. */
export function buildGameData(raw: RawData): GameData {
  const board = raw.board as {
    id?: BoardId;
    maxPlayers?: number;
    /** Board-specific economy overrides (salary, transport rents, building stock). */
    economy?: Partial<Economy>;
    board: TileDef[];
    groups: Record<string, GroupDef>;
    properties: Omit<OwnableDef, 'kind'>[];
    transports: Omit<OwnableDef, 'kind'>[];
    utilities: Omit<OwnableDef, 'kind'>[];
  };
  const ownables: Record<string, OwnableDef> = {};
  for (const p of board.properties) ownables[p.id] = { ...p, kind: 'property' };
  for (const t of board.transports) ownables[t.id] = { ...t, kind: 'transport' };
  for (const u of board.utilities) ownables[u.id] = { ...u, kind: 'utility' };

  const cardsRaw = raw.cards as {
    rules: CardRules;
    chance: Omit<CardDef, 'deck'>[];
    community: Omit<CardDef, 'deck'>[];
    event: Omit<CardDef, 'deck'>[];
  };
  const decks = {} as Record<DeckName, CardDef[]>;
  const cards: Record<string, CardDef> = {};
  for (const deck of ['chance', 'community', 'event'] as DeckName[]) {
    decks[deck] = cardsRaw[deck].map((c) => ({ ...c, deck }));
    for (const c of decks[deck]) cards[c.id] = c;
  }

  const chars = raw.characters as { rules: CharacterRules; characters: CharacterDef[] };
  const characters: Record<string, CharacterDef> = {};
  for (const ch of chars.characters) characters[ch.id] = ch;

  return {
    id: board.id ?? 'standard',
    maxPlayers: board.maxPlayers ?? (raw.config as RoomConfigData).room.maxPlayers,
    board: board.board,
    groups: board.groups,
    ownables,
    economy: { ...(raw.economy as Economy), ...(board.economy ?? {}) },
    cardRules: cardsRaw.rules,
    decks,
    cards,
    characters,
    characterRules: chars.rules,
    config: raw.config as RoomConfigData,
  };
}

export const defaultData: GameData = buildGameData({
  board: boardJson,
  economy: economyJson,
  cards: cardsJson,
  characters: charactersJson,
  config: configJson,
});

/** 48-tile board for 5–6 players: two more colour groups, a fifth transport, a third Hanoi Event. */
export const extendedData: GameData = buildGameData({
  board: boardExtendedJson,
  economy: economyJson,
  cards: cardsJson,
  characters: charactersJson,
  config: configJson,
});

/** 56-tile board for 7–8 players: twelve colour groups, six transports. */
export const largeData: GameData = buildGameData({
  board: boardLargeJson,
  economy: economyJson,
  cards: cardsJson,
  characters: charactersJson,
  config: configJson,
});

export const BOARDS: Record<BoardId, GameData> = { standard: defaultData, extended: extendedData, large: largeData };

/** Board 'auto' resolves to for a table of `seats` players. */
export function autoBoard(seats: number, d: GameData = defaultData): BoardId {
  let best: BoardId = 'standard';
  let bestFrom = 0;
  for (const [id, from] of Object.entries(d.config.room.autoBoardFrom) as [BoardId, number][]) {
    if (seats >= from && from > bestFrom) {
      best = id;
      bestFrom = from;
    }
  }
  return best;
}

/** Game data for a board (states without a board field are standard games). */
export function dataFor(board: BoardId | undefined): GameData {
  return BOARDS[board ?? 'standard'] ?? defaultData;
}
