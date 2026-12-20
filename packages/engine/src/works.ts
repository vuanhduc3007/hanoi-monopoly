/**
 * Works on a station, the airport or a utility, and buying such a tile off its owner.
 *
 * - `tile_works` (Phú thợ điện on Điện lực, Thủy Tinh on Nước sạch, Thuyền trưởng on every
 *   station): `costs` is the price of each level. On a utility a level replaces the dice
 *   multiplier (`multipliers`), on a station it adds to the rent (`bonus`). In team games any
 *   member of the side builds and sells, as with houses.
 * - `forced_purchase`: on his own turn the player may buy the tile from an opponent for
 *   `premium` × its list price, without their agreement.
 *
 * Works are not houses (`OwnableState.works`, not `level`): they take nothing from the bank's
 * stock and no repair card counts them. They go with the side that built them: a tile with works
 * is not traded or mortgaged, and when it is lost the bank takes them back like houses.
 */
import { canOwn } from './characters';
import { activePlayers, emit, fail, getPlayer, isMyTurn, ownedBySide, teammates, type Ctx } from './ctx';
import type { OwnableDef } from './data';
import { buildFreezeActive } from './effects';
import { traitsOf } from './roles';
import type { Effect, PlayerId, PlayerState } from './types';

const covers = (t: Effect, def: OwnableDef): boolean =>
  ((t.properties as string[] | undefined) ?? []).includes(def.id) || ((t.kinds as string[] | undefined) ?? []).includes(def.kind);

/** The `tile_works` rule for this tile on the player's side (his own or a living teammate's), if any. */
export function worksRule(c: Ctx, playerId: PlayerId, id: string): Effect | undefined {
  const def = c.d.ownables[id];
  for (const p of activePlayers(c)) {
    if (p.id !== playerId && !teammates(c, p.id, playerId)) continue;
    const t = traitsOf(c, p, 'tile_works').find((x) => covers(x, def));
    if (t) return t;
  }
  return undefined;
}

export function worksLevel(c: Ctx, id: string): number {
  return c.s.ownables[id].works ?? 0;
}

/** What the works standing on a tile cost to build. */
export function worksCost(c: Ctx, id: string): number {
  const level = worksLevel(c, id);
  const owner = c.s.ownables[id].owner;
  if (!level || !owner) return 0;
  const costs = (worksRule(c, owner, id)?.costs as number[] | undefined) ?? [];
  return costs.slice(0, level).reduce((a, x) => a + x, 0);
}

/** What the bank gives back for them. */
export function worksRefund(c: Ctx, id: string): number {
  return Math.floor(worksCost(c, id) * c.d.economy.buildingSellRate);
}

export type WorksBlock = 'notBuildable' | 'notOwner' | 'groupMortgaged' | 'frozen' | 'maxLevel' | 'noCash';

/** Why the next level cannot go up now, or null. (Whose turn it is, the caller checks.) */
export function worksBlock(c: Ctx, p: PlayerState, id: string): WorksBlock | null {
  const rule = worksRule(c, p.id, id);
  if (!rule) return 'notBuildable';
  if (!ownedBySide(c, id, p.id)) return 'notOwner';
  if (c.s.ownables[id].mortgaged) return 'groupMortgaged';
  if (buildFreezeActive(c, p)) return 'frozen';
  const costs = rule.costs as number[];
  const level = worksLevel(c, id);
  if (level >= costs.length) return 'maxLevel';
  if (p.cash < costs[level]) return 'noCash';
  return null;
}

/** The price of the next level on this tile for the player's side; null when there is none. */
export function nextWorksCost(c: Ctx, p: PlayerState, id: string): number | null {
  const costs = worksRule(c, p.id, id)?.costs as number[] | undefined;
  return costs?.[worksLevel(c, id)] ?? null;
}

/** Puts the next level up (the caller has checked `worksBlock`). */
export function addWorks(c: Ctx, p: PlayerState, id: string): void {
  const cost = nextWorksCost(c, p, id)!;
  const own = c.s.ownables[id];
  p.cash -= cost;
  own.works = (own.works ?? 0) + 1;
  emit(c, 'built', { player: p.id, propertyId: id, level: own.works, hotel: false, cost, works: true });
}

/** Sells the top level back to the bank. */
export function sellWorksLevel(c: Ctx, p: PlayerState, id: string): void {
  const own = c.s.ownables[id];
  const before = worksRefund(c, id);
  own.works = worksLevel(c, id) - 1;
  const refund = before - worksRefund(c, id);
  if (own.works <= 0) delete own.works;
  p.cash += refund;
  emit(c, 'buildingSold', { player: p.id, propertyId: id, level: own.works ?? 0, refund, works: true });
}

/** The tile leaves the side that built on it: the works go back to the bank. Returns what it pays. */
export function clearWorks(c: Ctx, id: string): number {
  const refund = worksRefund(c, id);
  delete c.s.ownables[id].works;
  return refund;
}

// ---------------------------------------------------------------- ép mua lại

export type ForceBuyBlock = 'noRight' | 'notOpponent' | 'forbidden' | 'notYourTurn' | 'noCash';

const FORCE_BUY_TEXT: Record<ForceBuyBlock, string> = {
  noRight: 'This character has no claim on that tile',
  notOpponent: "Choose an opponent's tile",
  forbidden: 'This character may not own that property',
  notYourTurn: 'Only during your own turn',
  noCash: 'Not enough cash',
};

export function forceBuyRule(c: Ctx, p: PlayerState, id: string): Effect | undefined {
  return traitsOf(c, p, 'forced_purchase').find((t) => (t.properties as string[]).includes(id));
}

export function forceBuyPrice(c: Ctx, rule: Effect, id: string): number {
  return Math.ceil(c.d.ownables[id].price * (rule.premium as number) - 1e-9);
}

export function forceBuyBlock(c: Ctx, p: PlayerState, id: string): ForceBuyBlock | null {
  const rule = forceBuyRule(c, p, id);
  if (!rule) return 'noRight';
  const owner = c.s.ownables[id].owner;
  if (!owner || ownedBySide(c, id, p.id)) return 'notOpponent';
  if (!canOwn(c, p, id)) return 'forbidden';
  if (!isMyTurn(c, p.id) || c.s.pending) return 'notYourTurn';
  if (p.cash < forceBuyPrice(c, rule, id)) return 'noCash';
  return null;
}

/**
 * Ép mua lại. `loan`: what the bank takes back first when the tile is mortgaged (the owner gets
 * the rest, the buyer the tile free of it). The owner's works on it are sold to the bank.
 */
export function forceBuy(c: Ctx, p: PlayerState, id: string, loan: number): void {
  const why = forceBuyBlock(c, p, id);
  if (why) fail(FORCE_BUY_TEXT[why]);
  const own = c.s.ownables[id];
  const seller = getPlayer(c, own.owner!);
  const price = forceBuyPrice(c, forceBuyRule(c, p, id)!, id);
  const toBank = own.mortgaged ? Math.min(price, loan) : 0;
  const refund = clearWorks(c, id);
  p.cash -= price;
  seller.cash += price - toBank + refund;
  own.owner = p.id;
  own.mortgaged = false;
  emit(c, 'forceBought', { player: p.id, from: seller.id, propertyId: id, price, toOwner: price - toBank + refund });
}
