/**
 * What the board plays for each thing that happens (pure — tested). The words for it are in
 * i18n/vi.ts, the moving pictures in lib/fxPlayer.ts. Every event of the engine is either
 * played here or listed in SEEN_OTHERWISE with where it shows instead.
 */
import { landRushOn, type GameEvent, type PublicState, type Trade } from '@hanoi-monopoly/engine';
import { money, skillName, t, vehicleName, worksName } from '../i18n/vi';
import type { PrintName } from '../art/prints';
import type { SoundName } from '../sound/sound';
import { D } from './gameData';

/** A board index, somebody's piece, or a place in the middle of the board. */
export type Place = number | { player: string } | 'bank' | 'fund' | 'centre';
export type Tone = 'good' | 'bad' | 'plain';

export type Cue = { delay?: number } & (
  | { kind: 'coins'; from: Place; to: Place; n: number }
  | { kind: 'fly'; from: Place; to: Place; icon: PrintName }
  /** A paper medallion slammed down, with a few words under it. */
  | { kind: 'stamp'; at: Place; icon: PrintName; text?: string; tone?: Tone }
  | { kind: 'burst' | 'rise' | 'fall'; at: Place; icons: PrintName[]; n?: number }
  | { kind: 'ring'; at: Place; player?: string }
  | { kind: 'swirl'; at: Place; icon: PrintName }
  /** The same sign on many tiles, one after the other. */
  | { kind: 'sweep'; tiles: number[]; icon: PrintName }
  /** What a skill looks like (lib/scenes.ts). */
  | { kind: 'scene'; event: GameEvent; state: PublicState }
  | { kind: 'mood'; player: string; mood: 'hurt' | 'cheer' }
);

/** Events the board does not play here, and where they show. */
export const SEEN_OTHERWISE: Record<string, string> = {
  moved: 'the piece walks',
  promoted: 'banner and arrow (PullFx)',
  shuttled: 'banner and arrow (PullFx)',
  sicbo: 'its own dice (SicboResult)',
  sicboRolled: 'its own dice (SicboResult)',
  pkRolled: 'the skill banner shows both throws',
  groupCompleted: 'ribbon and golden tiles (BigMoment)',
  cardDrawing: 'the face-down card (CardDraw)',
  cardDrawn: 'the card turns over (CardDraw)',
  cardEffect: 'what the card did has events of its own',
  effectExpired: 'the sign leaves the tile',
  decisionRequired: 'the decision panel',
  bid: 'the auction panel',
  betPlaced: 'the betting panel',
  purchaseDeclined: 'the auction that follows',
  rentDue: 'the payment that follows',
  paymentSkipped: 'nothing was paid',
  marketPassed: 'the market panel',
  tradeProposed: 'the offer card',
  tradeCountered: 'the offer card',
  tradeRejected: 'a message to the one who asked',
  tradeCancelled: 'the offer card goes',
  teamSurrenderProposed: 'the vote panel',
  teamSurrenderAgreed: 'the vote panel',
  teamSurrenderDeclined: 'the vote panel',
  deckEmpty: 'nothing happens',
  gameCreated: 'the board opens',
  gameOver: 'the results',
};

/** What happens most, drawn while nothing goes on: lib/fxPlayer.ts. The skills of the players at the table follow. */
export const COMMON_PRINTS: PrintName[] = ['coin', 'die', 'petal', 'apricot', 'deed', 'brick', 'puff', 'shred', 'bank', 'gavel', 'lock', 'unlock', 'signUp', 'signDown'];
/** By the stage of Dân độ xe. */
export const VEHICLE_PRINT: PrintName[] = ['wheelchair', 'scooter', 'car', 'racecar'];

/** Rolls that move a piece: their dice fall on the board. The others are read off a stamp. */
const MOVING = ['normal', 'jail', 'reroll', 'overtime', 'thirdDie'];
/** A sum worth a reaction of the piece, as a share of the starting cash. */
const FELT = 0.02;
const MOST_COINS = 12;

const at = (propertyId: unknown): number => D.ownables[String(propertyId)]?.position ?? 0;
const piece = (id: unknown): Place => ({ player: String(id) });
const share = (amount: unknown): number => Math.abs(Number(amount) || 0) / D.economy.startingCash;
/** More money, more coins. */
export const coinsFor = (amount: unknown): number => Math.min(MOST_COINS, 3 + Math.round(share(amount) * 45));

const signs = (tiles: number[], icon: PrintName): Cue[] => (tiles.length ? [{ kind: 'sweep', tiles, icon }] : []);
const tilesOfGroups = (groups: string[] = [], ids: string[] = []): number[] =>
  [...new Set([...groups.flatMap((g) => D.groups[g]?.properties ?? []), ...ids])].map(at);

// ---------------------------------------------------------------- skills

const me = (e: GameEvent) => piece(e.player);

/** Skills without a banner have their name said on the spot: where, and under which picture. */
const NAMED: Record<string, [at: 'land' | 'centre', icon: PrintName]> = {
  reroll: ['centre', 'moon'],
  third_die: ['centre', 'plane'],
  free_build: ['land', 'hardhat'],
  flash_sale: ['land', 'tag'],
  buyout: ['land', 'ingot'],
  buy_mortgaged: ['land', 'net'],
};
/** The one it is done to flinches, the one who gains by it jumps. */
const HURTS = ['block_rent', 'foreclose', 'forced_loan', 'close_tile'];
const CHEERS = ['market', 'tour', 'arrest', 'stream_fundraiser', 'concert', 'scholarship'];
/** When: about the middle of its scene. */
const FELT_AFTER_MS = 700;
/** The name of a skill said on the spot comes once its scene is over. */
const SCENE_MS = 2000;

/** What a skill sounds like when its banner opens (else a plain card flip). */
export const SKILL_SOUND: Record<string, SoundName> = {
  parade: 'engine', gear_down: 'engine', travel: 'whoosh', sail: 'splash', stroll: 'bell', flood: 'splash',
  portal: 'magic', rewind: 'magic', cancel_event_for_self: 'magic', solar_panel: 'magic',
  foreclose: 'stamp', close_tile: 'stamp', raise_rent: 'stamp', move_stall: 'stamp', move_house: 'whoosh',
  concert: 'fanfare', stream_fundraiser: 'cheer', promote: 'cheer', tour: 'cheer', scholarship: 'cheer',
  market: 'bell', collect_contribution: 'bell', burn_luck: 'whoosh', overtime: 'turn', forced_loan: 'coins',
};

export function skillCues(e: GameEvent, state: PublicState): Cue[] {
  const skill = String(e.skill);
  const out: Cue[] = [{ kind: 'scene', event: e, state }];
  const name = NAMED[skill];
  if (name) out.push({ kind: 'stamp', at: name[0] === 'land' ? at(e.propertyId) : 'centre', icon: name[1], text: `${skillName(skill)}!`, delay: WITH_THE_DICE.includes(skill) ? 0 : SCENE_MS });
  if (HURTS.includes(skill) && e.target) out.push({ kind: 'mood', player: String(e.target), mood: 'hurt', delay: FELT_AFTER_MS });
  if (CHEERS.includes(skill)) out.push({ kind: 'mood', player: String(e.player), mood: 'cheer', delay: FELT_AFTER_MS });
  return out;
}

/** Said at once, while the dice are thrown: no use after the piece has arrived. */
export const WITH_THE_DICE = ['reroll', 'third_die'];

// ---------------------------------------------------------------- everything else

/** Money from one place to another, and how both take it. */
function pay(from: Place, to: Place, amount: unknown): Cue[] {
  if (!Number(amount)) return [];
  const out: Cue[] = [{ kind: 'coins', from, to, n: coinsFor(amount) }];
  if (share(amount) < FELT) return out;
  if (typeof from === 'object') out.push({ kind: 'mood', player: from.player, mood: 'hurt' });
  if (typeof to === 'object') out.push({ kind: 'mood', player: to.player, mood: 'cheer', delay: 550 });
  return out;
}

const target = (to: unknown): Place => {
  const x = to as { kind?: string; id?: string } | undefined;
  return x?.kind === 'player' ? piece(x.id) : x?.kind === 'fund' ? 'fund' : 'bank';
};

/** A trade: papers and money cross the board, the tiles take their new colours. */
function traded(x: Trade): Cue[] {
  const [a, b] = [piece(x.from), piece(x.to)];
  const half = (from: Place, to: Place, gives: Trade['offer']): Cue[] => [
    ...gives.properties.flatMap((id, i): Cue[] => [
      { kind: 'fly', from, to, icon: 'deed', delay: i * 120 },
      { kind: 'ring', at: at(id), player: (to as { player: string }).player, delay: 500 + i * 120 },
    ]),
    ...gives.jailCards.map((): Cue => ({ kind: 'fly', from, to, icon: 'card' })),
    ...(gives.cash ? pay(from, to, gives.cash).slice(0, 1) : []),
  ];
  return [{ kind: 'stamp', at: 'centre', icon: 'betel', text: t.fx.traded, tone: 'good' }, ...half(a, b, x.offer), ...half(b, a, x.request)];
}

type Play = (e: GameEvent, x: { state: PublicState; you: string | null }) => Cue[];
const say = (at: Place, icon: PrintName, text: string, tone: Tone = 'plain'): Cue => ({ kind: 'stamp', at, icon, text, tone });
const bought = (buyer: unknown, id: unknown, price: unknown, seller?: unknown): Cue[] => [
  { kind: 'coins', from: piece(buyer), to: seller ? piece(seller) : 'bank', n: coinsFor(price) },
  { kind: 'ring', at: at(id), player: String(buyer) },
  { kind: 'burst', at: at(id), icons: ['petal'], n: 7 },
];
const got: Play = (e) => pay('bank', me(e), e.amount);

export const EVENT_FX: Record<string, Play> = {
  turnStarted: (e, { you }) => (e.player === you ? [say(me(e), 'die', t.fx.yourTurn, 'good')] : [{ kind: 'ring', at: me(e), player: String(e.player) }]),
  landed: (e) => [{ kind: 'ring', at: e.position as number, player: String(e.player) }],
  diceRolled: (e) => {
    if (MOVING.includes(String(e.purpose))) return [];
    const dice = e.dice as number[];
    return [say(me(e), 'die', dice.length > 1 ? `${dice.join(' + ')} = ${dice.reduce((a, b) => a + b, 0)}` : t.fx.rolled(dice[0]))];
  },
  stepAdjusted: (e) => [say(me(e), 'feet', t.fx.steps(e.delta as number))],
  tripleDoubles: (e) => [say(me(e), 'die', t.fx.tripleDoubles, 'bad')],
  freeStop: (e) => [say(e.position as number, 'clock', t.fx.freeStop)],
  salary: (e) => pay(0, me(e), e.amount),
  payment: (e) => pay(piece(e.from), target(e.to), e.amount),
  gain: got,
  rentBonus: got,
  commission: got,
  bailout: (e) => [...got(e, null as never), { kind: 'burst', at: me(e), icons: ['note', 'lifebuoy'], n: 8 }],
  revived: (e) => [{ kind: 'swirl', at: me(e), icon: 'butterfly' }, { kind: 'rise', at: me(e), icons: ['petal'], n: 8 }],
  fundCollected: (e) => [
    { kind: 'coins', from: 'fund', to: me(e), n: MOST_COINS },
    { kind: 'stamp', at: me(e), icon: 'gradcap', tone: 'good', delay: 500 },
    { kind: 'burst', at: me(e), icons: ['shred', 'petal', 'book'], n: 12, delay: 500 },
    { kind: 'mood', player: String(e.player), mood: 'cheer', delay: 500 },
  ],
  fundDeposit: (e) => pay('bank', 'fund', e.amount),
  loan: (e) => [...pay(piece(e.lender), me(e), e.amount).slice(0, 1), ...(e.forced ? [] : [{ kind: 'stamp', at: me(e), icon: 'note' } as Cue])],
  debt: (e) => [say(me(e), 'wallet', t.fx.debt, 'bad'), { kind: 'mood', player: String(e.player), mood: 'hurt' }],
  rentWaived: (e) => [say(at(e.propertyId), 'lotus', t.fx.rentWaived, 'good')],
  purchased: (e) => bought(e.player, e.propertyId, e.price),
  marketBought: (e) => bought(e.player, e.propertyId, e.price),
  marketPicked: (e) => [say(at(e.propertyId), 'basket', t.fx.onSale)],
  marketSold: (e) => pay('bank', me(e), e.price),
  marketOpened: () => [],
  marketClosed: (e) => (e.unsold as string[]).map((id) => say(at(id), 'bank', t.fx.toBank)),
  forceBought: (e) => bought(e.player, e.propertyId, e.price, e.from),
  mortgageBought: (e) => bought(e.player, e.propertyId, e.price, e.from),
  auctionStarted: (e) => [say(at(e.propertyId), 'gavel', t.fx.auction)],
  auctionEnded: (e) => (e.winner ? bought(e.winner, e.propertyId, e.price, e.seller) : [say(at(e.propertyId), 'gavel', t.fx.noBuyer)]),
  built: (e) => [
    ...(e.free ? [] : [{ kind: 'coins', from: me(e), to: at(e.propertyId), n: coinsFor(e.cost) } as Cue]),
    { kind: 'burst', at: at(e.propertyId), icons: e.hotel ? ['shred', 'petal', 'brick'] : ['brick', 'puff'], n: e.hotel ? 12 : 7 },
  ],
  buildingSold: (e) => [
    say(at(e.propertyId), 'ruin', e.works ? t.fx.worksSold(worksName(String(e.propertyId), (e.level as number) + 1)) : t.fx.buildingSold, 'bad'),
    ...pay('bank', me(e), e.refund).slice(0, 1),
  ],
  mortgaged: (e) => [say(at(e.propertyId), 'bank', t.fx.mortgaged, 'bad'), ...pay('bank', me(e), e.amount).slice(0, 1)],
  unmortgaged: (e) => [say(at(e.propertyId), 'unlock', t.fx.unmortgaged, 'good'), ...pay(me(e), 'bank', e.amount).slice(0, 1)],
  tradeAccepted: (e) => traded(e.trade as Trade),
  cardKept: (e) => [
    { kind: 'fly', from: 'centre', to: me(e), icon: 'card' },
    { ...say(me(e), 'card', t.fx.cardKept, 'good'), delay: 600 },
  ],
  cardImmune: (e) => [say(me(e), 'shield', t.fx.immune, 'good')],
  /** Only what a card starts: a skill's own banner lights its tiles. */
  effectStarted: (e, { state }) => {
    if ((e.source as { kind?: string })?.kind !== 'card') return [];
    const x = state.activeEffects.find((a) => a.uid === e.uid)?.effect as { groups?: string[]; properties?: string[]; multiplier?: number } | undefined;
    return x?.multiplier === undefined ? [] : signs(tilesOfGroups(x.groups, x.properties), x.multiplier > 1 ? 'signUp' : 'signDown');
  },
  jailed: (e) => [{ ...say(me(e), 'lock', t.fx.jailed, 'bad') }],
  leftJail: (e) => [say(me(e), 'unlock', t.fx.free, 'good'), { kind: 'mood', player: String(e.player), mood: 'cheer' }],
  stayedInJail: (e) => [say(me(e), 'lock', t.fx.stillIn, 'bad')],
  goToJailIgnored: (e) => [say(me(e), 'whistle', t.fx.letGo, 'good')],
  landRush: (_, { state }) => [
    { kind: 'rise', at: 'centre', icons: ['flame'], n: 14 },
    ...signs(Object.keys(state.ownables).filter((id) => state.ownables[id].owner && landRushOn(state, id, D) > 1).map(at), 'flame'),
  ],
  skillUsed: () => [],
  skillTriggered: (e) => [say(me(e), 'gradcap', t.fx.graduated(money(e.amount as number)), 'good'), { kind: 'burst', at: me(e), icons: ['gradcap', 'shred'], n: 10 }],
  skillReady: (e) => [say(me(e), 'petal', t.fx.skillReady(skillName(e.skill)), 'good')],
  idleTaxed: (e) => (e.tiles as string[]).map((id): Cue => ({ kind: 'stamp', at: at(id), icon: 'weed', tone: 'bad' })),
  badLuck: (e) => [say(me(e), 'cat', t.fx.badLuck(e.luck as number, e.max as number), 'bad'), { kind: 'mood', player: String(e.player), mood: 'hurt' }],
  vehicleUpgraded: (e) => [
    { ...say(me(e), VEHICLE_PRINT[e.stage as number] ?? 'scooter', `${vehicleName(e.stage as number)}!`, 'good') },
    { kind: 'burst', at: me(e), icons: ['wrench', 'gear', 'puff'], n: 10 },
  ],
  stallCleared: (e) => [
    { kind: 'stamp', at: e.position as number, icon: 'barrier', tone: 'bad' },
    { kind: 'burst', at: e.position as number, icons: ['stool', 'tea', 'puff'], n: 9 },
  ],
  sicboOpened: () => [],
  bankrupt: (e) => [
    { kind: 'fall', at: me(e), icons: ['note', 'petal'], n: 12 },
    { kind: 'mood', player: String(e.player), mood: 'hurt' },
  ],
  surrendered: (e) => [say(me(e), 'whiteflag', t.fx.surrendered, 'bad')],
  teamSurrendered: () => [say('centre', 'whiteflag', t.fx.teamSurrendered, 'bad')],
};

/** Stamps on one spot come one after the other. */
const NEXT_STAMP_MS = 650;
/** Beyond this many the board is a mess nobody can read: the first ones matter most. */
const MOST_STAMPS = 8;
const MOST_COIN_CUES = 10;

/**
 * What one update plays once the pieces stand (skills with a banner play with their banner: see
 * SkillBanner). `soon`: what goes with the dice instead.
 */
export function cuesFor(events: GameEvent[], state: PublicState, you: string | null, withBanner: (e: GameEvent) => boolean): { soon: Cue[]; then: Cue[] } {
  const soon: Cue[] = [];
  const then: Cue[] = [];
  for (const e of events) {
    if (e.type === 'skillUsed') {
      if (WITH_THE_DICE.includes(String(e.skill))) soon.push(...skillCues(e, state));
      else if (!withBanner(e)) then.push(...skillCues(e, state));
      continue;
    }
    then.push(...(EVENT_FX[e.type]?.(e, { state, you }) ?? []));
  }
  const spots = new Map<string, number>();
  let stamps = 0;
  let coins = 0;
  const kept = then.filter((c) => (c.kind === 'stamp' ? ++stamps <= MOST_STAMPS : c.kind === 'coins' ? ++coins <= MOST_COIN_CUES : true));
  return {
    soon,
    then: kept.map((c) => {
      if (c.kind !== 'stamp') return coins > 4 && c.kind === 'coins' ? { ...c, n: Math.min(c.n, 4) } : c;
      const place = typeof c.at === 'object' ? state.players.find((p) => p.id === (c.at as { player: string }).player)?.position : c.at;
      const before = spots.get(String(place)) ?? 0;
      spots.set(String(place), before + 1);
      return before ? { ...c, delay: (c.delay ?? 0) + before * NEXT_STAMP_MS } : c;
    }),
  };
}

// ---------------------------------------------------------------- cards

export interface CardOutcome {
  /** Team games: one sum per team, which has one wallet. */
  changes: { player: string; delta: number; team?: number }[];
  /** How it went for the one who drew it. */
  tone: Tone;
}

/** What a card did in the update that turned it over: who paid, who got what. */
export function cardOutcome(events: GameEvent[], cardId: string, drawer: string, players: { id: string; team?: number | null }[] = []): CardOutcome {
  const teamOf = (id: string) => players.find((p) => p.id === id)?.team ?? undefined;
  /** Who stands for a side: the drawer for his own team, else the first one of it. */
  const side = (id: string): string => {
    const team = teamOf(id);
    if (team === undefined) return id;
    return teamOf(drawer) === team ? drawer : players.find((p) => p.team === team)!.id;
  };
  const sums = new Map<string, number>();
  const add = (id: unknown, n: number) => typeof id === 'string' && sums.set(side(id), (sums.get(side(id)) ?? 0) + n);
  let jailed = false;
  let kept = false;
  for (const e of events) {
    if (e.type === 'jailed' && e.player === drawer) jailed = true;
    if ((e.type === 'cardKept' || e.type === 'cardImmune') && e.player === drawer) kept = true;
    if (e.reason !== cardId) continue;
    if (e.type === 'payment') {
      add(e.from, -(e.amount as number));
      add((e.to as { id?: string })?.id, e.amount as number);
    } else if (e.type === 'gain') add(e.player, e.amount as number);
  }
  const changes = [...sums].map(([player, delta]) => ({ player, delta, ...(teamOf(player) === undefined ? {} : { team: teamOf(player) }) })).filter((x) => x.delta);
  changes.sort((a, b) => Number(b.player === drawer) - Number(a.player === drawer));
  const own = sums.get(drawer) ?? 0;
  return { changes, tone: jailed || own < 0 ? 'bad' : own > 0 || kept ? 'good' : 'plain' };
}

/** Whose of a player's characters has this skill: the portrait on its banner. */
export function characterWith(state: PublicState | undefined, player: string, skill: unknown): string | null {
  const p = state?.players.find((x) => x.id === player);
  if (!p) return null;
  const has = (id: string | null | undefined) => {
    const def = id ? D.characters[id] : undefined;
    return !!def && (def.skill.type === skill || def.extraSkill?.type === skill);
  };
  return has(p.second?.character) && !has(p.character) ? p.second!.character : p.character;
}


/** Every skill somebody at the table can use. */
export const skillsAtTable = (state: PublicState): { skill: string; player: string }[] =>
  state.players.flatMap((p) =>
    [p.character, p.second?.character]
      .flatMap((id) => (id ? [D.characters[id]?.skill, D.characters[id]?.extraSkill] : []))
      .flatMap((s) => (s ? [{ skill: s.type, player: p.id }] : [])),
  );
