import { emit, getPlayer, hotelLevel, ownsFullGroup, ownedBy, pushFront, teammates, type Ctx } from './ctx';
import { onPayRent, ownerRentFactor, payerRentFactor } from './characters';
import { promote } from './detours';
import { rentBlocked, rentMultipliers, tileClosed } from './effects';
import { payTask } from './money';
import { rollDice } from './rng';
import type { LandContext, PlayerState } from './types';
import { worksRule } from './works';

export interface RentQuote {
  /** Unrounded amount after multipliers (before Ăn vạ). */
  raw: number;
  amount: number;
  owner: string | null;
  note?: 'unowned' | 'self' | 'mortgaged' | 'blocked' | 'closed' | 'team';
}

/** Sốt đất: how many times the rents have gone up so far (0 before it starts, or played without it). */
export function landRushSteps(c: Ctx): number {
  const rule = c.d.economy.landRush;
  if (!c.s.config.landRush || !rule || c.s.turn.round < rule.fromRound) return 0;
  return 1 + Math.floor((c.s.turn.round - rule.fromRound) / rule.everyRounds);
}

/** Sốt đất: what the rents of full sets are multiplied by after so many rises (default: now). */
export function landRushFactor(c: Ctx, steps: number = landRushSteps(c)): number {
  return 1 + steps * (c.d.economy.landRush?.step ?? 0);
}

/**
 * Does the Sốt đất raise this tile's rent? Land of a full colour group; stations and utilities
 * from `landRushHeld` of a kind on. A lone tile keeps its usual rent: the way up is a trade.
 */
export function rushedSet(c: Ctx, owner: string, id: string): boolean {
  const held = c.d.economy.landRushHeld;
  if (held === undefined) return true;
  const def = c.d.ownables[id];
  if (def.kind === 'property') return ownsFullGroup(c, owner, def.group!);
  return ownedBy(c, owner).filter((x) => c.d.ownables[x].kind === def.kind).length >= held;
}

/**
 * Sốt đất on one tile: a full set rises at once. Lone land follows `landRushLoneLag` rises later, so
 * that a table where nobody trades still comes to an end (left out: it never rises).
 */
export function landRushStepsOn(c: Ctx, owner: string, id: string): number {
  const steps = landRushSteps(c);
  if (rushedSet(c, owner, id)) return steps;
  return loneSteps(c);
}

/** The rises lone land has followed so far. */
export function loneSteps(c: Ctx): number {
  if (c.d.economy.landRushHeld === undefined) return landRushSteps(c);
  return Math.max(0, landRushSteps(c) - (c.d.economy.landRushLoneLag ?? Infinity));
}

/**
 * What a tile held by `owner` asks before ⏳ cards and discounts: its houses (or ×2 for the
 * full group) or works → the owner's character factor → Sốt đất.
 */
export function listedRent(c: Ctx, owner: string, id: string, ctx: LandContext = {}, diceSum = 0): number {
  const own = c.s.ownables[id];
  const def = c.d.ownables[id];
  let raw: number;
  if (def.kind === 'property') {
    const rent = def.rent!;
    if (own.level === 0) {
      raw = rent.base;
      if (ownsFullGroup(c, owner, def.group!)) raw *= c.d.economy.monopolyBaseRentMultiplier;
    } else if (own.level === hotelLevel(c)) {
      raw = rent.hotel;
    } else {
      raw = rent[`h${own.level}` as 'h1'];
    }
  } else {
    const count = ownedBy(c, owner).filter((x) => c.d.ownables[x].kind === def.kind).length;
    const works = own.works ? worksRule(c, owner, id) : undefined;
    const built = (list: unknown) => (works ? (list as number[])[own.works! - 1] : 0);
    if (def.kind === 'transport') {
      raw = (c.d.economy.transportRent[count - 1] + built(works?.bonus)) * (ctx.transportMultiplier ?? 1);
    } else {
      // CH08 asks at least what the tile would.
      raw = Math.max(ctx.utilityRollMultiplier ?? c.d.economy.utilityMultiplier[String(count)], built(works?.multipliers)) * diceSum;
    }
  }
  return raw * ownerRentFactor(c, getPlayer(c, owner), id) * landRushFactor(c, landRushStepsOn(c, owner, id));
}

/**
 * Rent order (GDD 4.4): base → ×2 full group → owner's character factor (Chủ trọ) → Sốt đất
 * → card multipliers (in order) → what is between payer and owner (a debt, the payer's own
 * discount) → skill discount (applied later, on `raw`) → round up.
 */
export function quoteRent(c: Ctx, payer: PlayerState, id: string, ctx: LandContext = {}, diceSum?: number): RentQuote {
  const own = c.s.ownables[id];
  const owner = own.owner;
  if (!owner) return { raw: 0, amount: 0, owner, note: 'unowned' };
  if (owner === payer.id) return { raw: 0, amount: 0, owner, note: 'self' };
  if (teammates(c, owner, payer.id)) return { raw: 0, amount: 0, owner, note: 'team' };
  if (own.mortgaged) return { raw: 0, amount: 0, owner, note: 'mortgaged' };
  if (rentBlocked(c, owner)) return { raw: 0, amount: 0, owner, note: 'blocked' };
  if (tileClosed(c, id)) return { raw: 0, amount: 0, owner, note: 'closed' };

  let raw = listedRent(c, owner, id, ctx, diceSum ?? (c.s.turn.dice ?? []).reduce((a, b) => a + b, 0));
  for (const m of rentMultipliers(c, id, payer, owner)) raw *= m;
  raw *= payerRentFactor(c, payer, owner, id);
  return { raw, amount: Math.ceil(raw - 1e-9), owner };
}

/** Landed on someone else's property: compute and queue rent (may ask Ăn vạ). */
export function execRent(c: Ctx, payer: PlayerState, id: string, ctx: LandContext = {}): void {
  let diceSum: number | undefined;
  const noDice = c.d.ownables[id].kind === 'utility' && !c.s.turn.dice;
  if ((ctx.utilityRollMultiplier || noDice) && c.s.ownables[id].owner && c.s.ownables[id].owner !== payer.id) {
    const dice = rollDice(c.s, 2);
    diceSum = dice[0] + dice[1];
    emit(c, 'diceRolled', { player: payer.id, dice, purpose: 'utilityRent' });
  }
  const q = quoteRent(c, payer, id, ctx, diceSum);
  if (q.amount === 0) {
    if (q.owner && q.note !== 'self') emit(c, 'rentWaived', { player: payer.id, propertyId: id, why: q.note });
    return;
  }
  // MC danh hài may be waiting to take the payer to a tile of his own instead.
  if (!ctx.promoted && promote(c, payer, id, q.amount, diceSum)) return;
  const task = payTask(payer.id, { kind: 'player', id: q.owner! }, q.amount, 'rent', id, q.owner!);
  emit(c, 'rentDue', { player: payer.id, owner: q.owner, propertyId: id, amount: q.amount });
  if (onPayRent(c, payer, task, q.raw, id)) return;
  pushFront(c, task);
}
