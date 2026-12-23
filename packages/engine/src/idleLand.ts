/**
 * Cán bộ thuế's Thuế đất bỏ hoang (`idle_tax`) and Cưỡng chế (`foreclose`).
 *
 * A colour group whose tiles are all sold while no side holds it whole is idle land. While he is
 * in the game, every pass through the start puts a red stamp on each idle tile of whoever passes
 * (at most `maxStamps`) and costs `rate` of the list price per stamp, never more than the salary
 * just received: nobody goes broke over it. Stamps stay with the tile when it changes hands and
 * go once the group is no longer idle. A tile with every stamp may be put up for auction.
 */
import { activePlayers, emit, groupProperties, opponentsOf, ownedBy, ownedBySide, ownsFullGroup, sideHasBuildings, type Ctx } from './ctx';
import { trait } from './roles';
import type { Effect, PlayerState, Task } from './types';
import { payTask } from './money';
import { recordFlow } from './timeRewind';

/** The rule in force, or null when nobody at the table plays Cán bộ thuế. */
export function idleRule(c: Ctx): Effect | null {
  for (const p of activePlayers(c)) {
    const t = trait(c, p, 'idle_tax');
    if (t) return t;
  }
  return null;
}

/** All of its colour group is sold and no side holds the whole of it. */
export function isIdle(c: Ctx, id: string): boolean {
  const { group } = c.d.ownables[id];
  const owner = c.s.ownables[id].owner;
  if (!group || !owner) return false;
  const all = groupProperties(c, group);
  return all.length > 1 && all.every((x) => c.s.ownables[x].owner) && !ownsFullGroup(c, owner, group);
}

export interface IdleDue {
  tiles: { id: string; stamps: number; amount: number }[];
  /** All of it, before the cap. */
  amount: number;
}

/** What this player's idle tiles would cost at the next pass: one stamp more on each. */
export function idleDue(c: Ctx, p: PlayerState, rule: Effect | null = idleRule(c)): IdleDue {
  if (!rule) return { tiles: [], amount: 0 };
  const tiles = ownedBy(c, p.id)
    .filter((id) => isIdle(c, id))
    .map((id) => {
      const stamps = Math.min(rule.maxStamps as number, (c.s.ownables[id].stamps ?? 0) + 1);
      return { id, stamps, amount: Math.ceil(c.d.ownables[id].price * (rule.rate as number) * stamps - 1e-9) };
    });
  return { tiles, amount: tiles.reduce((sum, t) => sum + t.amount, 0) };
}

/**
 * Passing the start with `salary` in hand: stamps go on and the officer gets his share from the bank.
 * Returns the payment itself: a tax like any other (Lên sóng catches it, Con bạc may bet on it).
 */
export function idleTaxTasks(c: Ctx, p: PlayerState, salary: number): Task[] {
  const rule = idleRule(c);
  const due = idleDue(c, p, rule);
  if (!rule || due.tiles.length === 0) return [];
  for (const t of due.tiles) c.s.ownables[t.id].stamps = t.stamps;
  const amount = Math.min(due.amount, salary, Math.max(0, p.cash));
  emit(c, 'idleTaxed', { player: p.id, tiles: due.tiles.map((t) => t.id), amount, full: due.amount });
  if (amount <= 0) return [];
  for (const q of opponentsOf(c, p)) {
    const t = trait(c, q, 'idle_tax');
    if (!t) continue;
    const share = Math.ceil(amount * (t.share as number) - 1e-9);
    q.cash += share;
    // Turned back with the turn, like the tax.
    recordFlow(c, p.id, { kind: 'player', id: q.id }, share);
    emit(c, 'gain', { player: q.id, amount: share, reason: 'idleShare', from: p.id });
  }
  return [payTask(p.id, { kind: 'bank' }, amount, 'tax', 'idleTax')];
}

/** After every action: stamps go with the end of the idle group, or of the officer. */
export function syncStamps(c: Ctx): void {
  let rule: Effect | null | undefined;
  for (const id in c.s.ownables) {
    const own = c.s.ownables[id];
    if (own.stamps === undefined) continue;
    if (rule === undefined) rule = idleRule(c);
    if (!rule || !isIdle(c, id)) delete own.stamps;
  }
}

export type ForecloseBlock = 'notOpponent' | 'notIdle' | 'stamps' | 'buildings';

/** Why `p` may not have `id` auctioned off, or null. */
export function forecloseBlock(c: Ctx, p: PlayerState, id: string): ForecloseBlock | null {
  const own = c.s.ownables[id];
  if (!own?.owner || ownedBySide(c, id, p.id)) return 'notOpponent';
  if (!isIdle(c, id)) return 'notIdle';
  if (sideHasBuildings(c, c.d.ownables[id].group, own.owner)) return 'buildings';
  return (own.stamps ?? 0) < ((idleRule(c)?.maxStamps as number | undefined) ?? Infinity) ? 'stamps' : null;
}

/** The lowest bid at a Cưỡng chế, in tens. */
export function forecloseFloor(c: Ctx, sk: Effect, id: string): number {
  return Math.ceil((c.d.ownables[id].price * (sk.floorRate as number)) / 10 - 1e-9) * 10;
}
