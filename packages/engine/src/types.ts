export type PlayerId = string;
export type DeckName = 'chance' | 'community' | 'event';
/** standard = 40 tiles (GDD §2), extended = 48 tiles for 5–6 players, large = 56 tiles for 7–8. */
export type BoardId = 'standard' | 'extended' | 'large';
/** Tài xỉu bet. */
export type SicboPick = 'tai' | 'xiu';

export interface GameConfig {
  /** Board layout (default standard). */
  board?: BoardId;
  /** Character system on/off ("Cổ điển" = off). */
  characters: boolean;
  /** Quỹ khuyến học. */
  scholarshipFund: boolean;
  /** 32 houses / 12 hotels stock. */
  buildingLimit: boolean;
  /** Sốt đất: from a certain round on every rent goes up step by step, so a long game ends. */
  landRush?: boolean;
}

/** Whether a skill was used, and the player's own turns until it is back. */
export interface SkillSlot {
  skillUsed: boolean;
  skillCooldown?: number;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  character: string | null;
  cash: number;
  position: number;
  inJail: boolean;
  /** Failed attempts to roll out of jail during the current stay. */
  jailTurns: number;
  /** Kept cards (CH11). */
  jailCards: string[];
  bankrupt: boolean;
  /** One-shot character skill already consumed. */
  skillUsed: boolean;
  /** Own turns left until a used skill is ready again (rechargeable skills only). */
  skillCooldown?: number;
  /** Song nhân vật: the player's second character, whose skill recharges on its own. */
  second?: { character: string; skillUsed: boolean; skillCooldown?: number; extra?: SkillSlot };
  /** State of the character's second skill (`extraSkill`), once it is looked at. */
  extra?: SkillSlot;
  /** How many times this player has collected GO salary. */
  goPasses: number;
  /** Tài xế Grab: ±1 step already used this lap. */
  lapAdjustUsed: boolean;
  /** Tài xế Grab: ±1 uses this game (for an optional `maxUses`). */
  adjustUses: number;
  doublesCount: number;
  /** Team games only: players sharing a team never pay each other and win together. */
  team?: number;
  /** Tín dụng đen loans this player owes, repaid automatically at the next pass of the start. */
  debts?: Debt[];
  /** Thiếu gia Vin's Bố ơi cứu con already saved this player (once a game). */
  bailoutUsed?: boolean;
  /** Đại Ái Tiên Tôn: where his last turn began (Nghịch chuyển quang âm, Xuân Thu Thiền). */
  turnStart?: {
    position: number;
    cash: number;
    inJail?: boolean;
    jailTurns?: number;
    /** Loans owed, passes of the start and ±1 uses as they were, for a rewind to put back. */
    debts?: Debt[];
    goPasses?: number;
    lapAdjustUsed?: boolean;
    adjustUses?: number;
    luck?: number;
  };
  /** Đại Ái Tiên Tôn's Xuân Thu Thiền already used (once a game). */
  reviveUsed?: boolean;
  /** Chủ trọ's Tăng giá phòng: raises per property (they count while this player owns it). */
  rentBoosts?: Record<string, number>;
  /** Thánh Nhọ: vía gathered and not burnt yet. */
  luck?: number;
  /** Dân độ xe: the older vehicle (index of `stages`) his next roll is made with. */
  gear?: number;
  /** Bà trà đá's stall: board index, extra chairs, guests since her last turn; shut until her next one. */
  stall?: { position: number; chairs: number; guests: number; shut?: true };
}

export interface Debt {
  /** The lender. */
  to: PlayerId;
  /** What is owed (interest included). */
  amount: number;
}

export interface OwnableState {
  owner: PlayerId | null;
  mortgaged: boolean;
  /** 0 = empty, 1..H = houses, H+1 = hotel (H = economy `housesForHotel`). */
  level: number;
  /**
   * While mortgaged: the owner's time to redeem. `since` is the turn it began, `turns` how
   * many of his own turns have ended since. Starts over when the tile changes hands.
   */
  redeem?: { owner: PlayerId; since: number; turns: number };
  /** Works on a station or a utility (characters with `tile_works`); absent = none. */
  works?: number;
  /** Phú thợ điện's solar panel: a share of every rent paid here is his until the game ends (onRentPaid). */
  solar?: PlayerId;
  /** Cán bộ thuế: red stamps on idle land. */
  stamps?: number;
}

/** Card / character effect description, straight from JSON. */
export type Effect = { type: string; [key: string]: any };

export interface ActiveEffect {
  uid: number;
  source: { kind: 'card'; cardId: string } | { kind: 'skill'; character: string };
  /** The player whose next turn start ends this effect. */
  activator: PlayerId;
  effect: Effect;
  /** Players for whom the effect is cancelled (Giải hạn). */
  exempt: PlayerId[];
  /** Turn starts of the activator until it ends (absent: 1). */
  turns?: number;
  /** Waits until it happens (MC danh hài's Nâng đỡ) instead of ending with the activator's next turn. */
  untilUsed?: true;
}

export type PayTarget = { kind: 'player'; id: PlayerId } | { kind: 'bank' } | { kind: 'fund' };

export type PayKind =
  | 'rent'
  | 'card'
  | 'tax'
  | 'fee'
  | 'jail'
  | 'interest'
  | 'other';

export interface PayTask {
  t: 'pay';
  from: PlayerId;
  to: PayTarget;
  amount: number;
  kind: PayKind;
  reason: string;
  /** For rent: the property owner (receives Idol bonus). */
  owner?: PlayerId;
  /** Con bạc already chose whether to gamble on this payment. */
  gambled?: boolean;
}

export interface LandContext {
  /** CH06/CH07: transport rent multiplier. */
  transportMultiplier?: number;
  /** CH08: pay N × fresh dice roll at utility. */
  utilityRollMultiplier?: number;
  /** Tăng ca's stop between two rolls: nothing to pay, no card, no jail; unowned land may be bought. */
  freeStop?: true;
  /** Moved here by MC danh hài's Nâng đỡ: not moved again. */
  promoted?: true;
}

export type Task =
  | PayTask
  | { t: 'move'; player: PlayerId; steps: number; ctx?: LandContext }
  | { t: 'moveTo'; player: PlayerId; position: number; ctx?: LandContext }
  | { t: 'land'; player: PlayerId; ctx?: LandContext }
  | { t: 'rent'; player: PlayerId; propertyId: string; ctx?: LandContext }
  | { t: 'tax'; player: PlayerId; ref: string }
  | { t: 'drawCard'; player: PlayerId; deck: DeckName }
  | { t: 'resolveCard'; player: PlayerId; cardId: string; exempt: PlayerId[] }
  | { t: 'effect'; player: PlayerId; cardId: string; effect: Effect; exempt: PlayerId[] }
  | { t: 'returnCard'; cardId: string }
  | { t: 'goToJail'; player: PlayerId; asked?: true }
  | { t: 'leaveJail'; player: PlayerId; how?: string }
  | { t: 'offerBuy'; player: PlayerId; propertyId: string }
  /** `seller`: a forced sale (Cưỡng chế) from `floor` up; without, the bank sells. */
  | { t: 'auction'; propertyId: string; seller?: PlayerId; floor?: number }
  | { t: 'gain'; player: PlayerId; amount: number; reason: string }
  | { t: 'inheritMortgage'; player: PlayerId; propertyId: string }
  | { t: 'afterRoll'; player: PlayerId };

export type Pending =
  | { type: 'buy'; player: PlayerId; propertyId: string; price: number }
  | {
      type: 'auction';
      propertyId: string;
      highBid: number;
      highBidder: PlayerId | null;
      eligible: PlayerId[];
      /** Cưỡng chế: whose tile it is (the money is his) and the lowest first bid. */
      seller?: PlayerId;
      floor?: number;
    }
  /** `extra`: a third die on top of the two (Bay nhanh, xe đua); `vehicle`: what Dân độ xe rolled with. */
  | { type: 'postRoll'; player: PlayerId; dice: number[]; context: 'normal' | 'jail'; extra?: number; vehicle?: number }
  | { type: 'chooseCard'; player: PlayerId; deck: DeckName; options: string[] }
  /**
   * Landed on someone's property: the payer presses "Trả tiền" (or uses Ăn vạ when `discount`,
   * or turns the turn back with Nghịch chuyển quang âm when `rewind`, before paying).
   */
  | { type: 'payRent'; player: PlayerId; task: PayTask; raw: number; propertyId: string; discount: boolean; rewind?: true }
  /** Đại Ái Tiên Tôn on a tax tile: pay, or turn the turn back with Nghịch chuyển quang âm. */
  | { type: 'payTax'; player: PlayerId; task: PayTask; rewind: true }
  /** Cảnh sát on his way to Bãi giữ xe: in, or not at all? */
  | { type: 'jailChoice'; player: PlayerId }
  /** A card is drawn face down; the drawer flips it (its effect applies after). */
  | { type: 'revealCard'; player: PlayerId; deck: DeckName; cardId: string }
  | { type: 'eventCancel'; player: PlayerId; drawer: PlayerId; cardId: string }
  | { type: 'liquidation'; player: PlayerId; task: PayTask }
  | { type: 'inheritMortgage'; player: PlayerId; propertyId: string }
  /**
   * Bà trùm chợ's market being set up: `chooser` picks which of `options` the seller gives up.
   * Everybody at the same time; the tiles are sold once `waiting` is empty.
   */
  | {
      type: 'marketPick';
      host: PlayerId;
      picks: { seller: PlayerId; chooser: PlayerId; options: string[]; tile: string | null }[];
      waiting: PlayerId[];
    }
  /** The market is open: `player` buys one tile of the stall or none, then the rest of the `line`. */
  | { type: 'marketBuy'; host: PlayerId; player: PlayerId; stall: { id: string; from: PlayerId }[]; line: PlayerId[] }
  /** Con bạc: bet on this tax / fine / card payment (Liều ăn nhiều)? */
  | { type: 'gamble'; player: PlayerId; task: PayTask }
  /** Con bạc's Mở sòng: every opponent bets at the same time; the dice roll once `waiting` is empty. */
  | {
      type: 'sicboBet';
      host: PlayerId;
      stake: number;
      commission: number;
      bets: Record<PlayerId, SicboPick>;
      /** Everyone at the table who bets, in seat order from the host. */
      order: PlayerId[];
      /** Bettors who have not picked yet. */
      waiting: PlayerId[];
    };

export interface TradeBundle {
  cash: number;
  properties: string[];
  jailCards: string[];
}

/** Why a computer refused an offer: too cheap, it would help the leader, or it leaves it without cash. */
export type TradeRefusal = 'price' | 'leader' | 'cash' | 'away';

export interface Trade {
  id: string;
  from: PlayerId;
  to: PlayerId;
  /** What `from` gives. */
  offer: TradeBundle;
  /** What `from` wants from `to`. */
  request: TradeBundle;
  /** Mortgaged properties `from` receives and wants to unmortgage immediately. */
  unmortgage: string[];
}

export interface GameState {
  seed: number;
  rng: number;
  config: GameConfig;
  players: PlayerState[];
  turn: {
    current: number;
    number: number;
    /** Times the turn has gone round the table, counting the one being played (1 at the start). */
    round: number;
    phase: 'roll' | 'end';
    /** Real dice of the last movement roll (before Grab ±1). */
    dice: number[] | null;
    /** Rolled doubles this turn and may roll again. */
    extraRoll: boolean;
    /** Players the current player already sent a trade offer to this turn (bots offer once each). */
    offeredTo?: PlayerId[];
    /** Mortgaged tiles the current player bought this turn (limit: economy `mortgageSale`). */
    mortgageBuys?: number;
    /**
     * Đại Ái Tiên Tôn's turn, while his rewind is ready: what to undo. `flows` is the net
     * money he paid each player this turn (negative: received), `holdings` the tiles'
     * owners / levels / mortgages at the start, `fundPaid` what he put into the Quỹ (negative:
     * took), `promoted` the Nâng đỡ his moves used up.
     */
    rewind?: {
      player: PlayerId;
      holdings: string;
      flows: Record<PlayerId, number>;
      fundPaid: number;
      blocked: boolean;
      promoted?: ActiveEffect[];
      /** Red stamps on idle land when the turn began. */
      stamps?: Record<string, number>;
      /** The other players' stalls when the turn began. */
      stalls?: Record<PlayerId, NonNullable<PlayerState['stall']>>;
    };
  };
  ownables: Record<string, OwnableState>;
  decks: Record<DeckName, string[]>;
  fund: number;
  activeEffects: ActiveEffect[];
  pending: Pending | null;
  queue: Task[];
  trades: Trade[];
  nextUid: number;
  bankruptOrder: PlayerId[];
  status: 'playing' | 'over';
  winner: PlayerId | null;
  /** Team games: the winning team (winner is its best-placed player). */
  winnerTeam?: number | null;
  /**
   * Team games: each team's shared wallet, keyed by team number. Every member's `cash`
   * shows the whole wallet; the engine folds members' changes back in after each step.
   */
  teamCash?: Record<string, number>;
  /**
   * Team games: a proposal to surrender as a team, keyed by team number — the members who
   * agreed. The team leaves once every living member has agreed.
   */
  surrenderVotes?: Record<string, PlayerId[]>;
  /** Offers sent this turn, per "fromSide>toSide" (anti-spam, see config `tradeLimits`). */
  tradeCounts?: { turn: number; counts: Record<string, number> };
  /** The round each side last sent an offer to another, per "fromSide>toSide" (computers wait between offers). */
  offerRounds?: Record<string, number>;
  ranking: { player: PlayerId; score: number }[] | null;
  /** Forced dice values (tests / replay). Consumed before the RNG. */
  riggedDice: number[];
}

export type Action =
  | { type: 'roll'; player: PlayerId }
  | { type: 'confirmRoll'; player: PlayerId }
  | { type: 'adjustStep'; player: PlayerId; delta: number }
  | { type: 'buy'; player: PlayerId; gamble?: SicboPick }
  | { type: 'declineBuy'; player: PlayerId }
  | { type: 'bid'; player: PlayerId; amount: number }
  | { type: 'closeAuction' }
  | { type: 'build'; player: PlayerId; propertyId: string }
  | { type: 'sellBuilding'; player: PlayerId; propertyId: string }
  | { type: 'mortgage'; player: PlayerId; propertyId: string }
  | { type: 'unmortgage'; player: PlayerId; propertyId: string }
  /** Buy an opponent's mortgaged tile whose time to redeem ran out. */
  | { type: 'buyMortgaged'; player: PlayerId; propertyId: string }
  | {
      type: 'proposeTrade';
      player: PlayerId;
      to: PlayerId;
      offer: Partial<TradeBundle>;
      request: Partial<TradeBundle>;
      unmortgage?: string[];
      /** A counter-offer: this offer replaces one sent to the player's side (it goes back to that sender). */
      replaces?: string;
    }
  /** `reason`: why a computer said no (shown to the proposer). */
  | { type: 'respondTrade'; player: PlayerId; tradeId: string; accept: boolean; unmortgage?: string[]; reason?: TradeRefusal }
  | { type: 'cancelTrade'; player?: PlayerId; tradeId: string }
  | { type: 'payJailFine'; player: PlayerId }
  | { type: 'useJailCard'; player: PlayerId }
  | {
      type: 'useSkill';
      player: PlayerId;
      /** Which skill (its type), for a player with two characters; left out: the first one's. */
      skill?: string;
      target?: PlayerId;
      group?: string;
      propertyId?: string;
      /** Du lịch: board index to go to. */
      position?: number;
      /** Dời nhà: the property a house is taken from (`propertyId` receives it). */
      from?: string;
      /** Dâng nước: side of the board (0 starts at Hoàng thành). */
      side?: number;
      /** Về số: index of the vehicle to roll with. */
      stage?: number;
    }
  /** Phiên chợ: which tile `seller` has to sell. */
  | { type: 'marketPick'; player: PlayerId; seller: PlayerId; propertyId: string }
  /** Phiên chợ: the tile he buys, or null for none. */
  | { type: 'marketBuy'; player: PlayerId; propertyId: string | null }
  /** Ép mua lại: buy the tile a character has a claim on from an opponent (`forced_purchase`). */
  | { type: 'forceBuy'; player: PlayerId; propertyId: string }
  /** Short of cash for a debt: borrow the shortfall from Tín dụng đen. */
  | { type: 'borrow'; player: PlayerId }
  | { type: 'gamble'; player: PlayerId; pick: SicboPick | null }
  | { type: 'placeBet'; player: PlayerId; pick: SicboPick }
  | { type: 'declineSkill'; player: PlayerId }
  | { type: 'chooseCard'; player: PlayerId; cardId: string }
  | { type: 'revealCard'; player: PlayerId }
  /** Pay what the pending decision asks: a rent (`payRent`) or a tax (`payTax`). */
  | { type: 'payRent'; player: PlayerId }
  /** Cảnh sát: `go` into Bãi giữ xe, or stay out of it. */
  | { type: 'jailChoice'; player: PlayerId; go: boolean }
  | { type: 'payDebt'; player: PlayerId }
  | { type: 'declareBankruptcy'; player: PlayerId }
  /** Leave the game for good (any time, unless a decision of his is waiting). */
  | { type: 'surrender'; player: PlayerId }
  /** Team games: propose / agree to surrender as a whole team (agree: false declines or withdraws). */
  | { type: 'teamSurrender'; player: PlayerId; agree: boolean }
  | { type: 'resolveMortgage'; player: PlayerId; unmortgage: boolean }
  | { type: 'endTurn'; player: PlayerId }
  /** Server: the active timer ran out; engine applies the default. */
  | { type: 'timeout' }
  /** The game stops here and is ranked by net worth (the simulator's round limit). */
  | { type: 'endGame' };

export interface GameEvent {
  type: string;
  [key: string]: unknown;
}

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}
