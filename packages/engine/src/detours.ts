/**
 * What changes where a player ends up, or what the way there costs them:
 *
 * - `airport_shuttle` (Tiếp viên hàng không, while her side owns the airport): an opponent who
 *   stops next to it is taken there and plays that tile instead. A tile with houses on it keeps
 *   its visitors, so the shuttle never robs somebody of a hotel they paid for.
 * - `promote` (MC danh hài's Nâng đỡ, waits until it happens): an opponent about to pay rent to
 *   somebody else goes to the MC's dearest tile that is still cheaper, and pays him. With one
 *   opposing side left there is nobody else: an opponent on one of his own tiles goes up to his
 *   next dearer one instead.
 * - `concert` (J79's Mở concert, until his next turn): opponents who pass or reach the tile
 *   buy a ticket, on foot only (a swap, a shuttle or Nâng đỡ onto it costs none).
 * - `tour` (Hướng dẫn viên): opponents on his way back to the start buy a ticket.
 */
import { aliveSides, emit, getPlayer, opponentsOf, ownedBy, ownedBySide, pushFront, teammates, type Ctx } from './ctx';
import { endEffect } from './effects';
import { payTask } from './money';
import { listedRent, quoteRent } from './rent';
import { trait } from './roles';
import { recordPromote } from './timeRewind';
import type { ActiveEffect, Effect, PlayerState, Task } from './types';

/** Is `pos` one of the tiles a walk of `steps` from `from` passes or stops on? */
function onTheWay(n: number, from: number, steps: number, pos: number): boolean {
  const ahead = (pos - from + n) % n || n;
  return ahead <= steps;
}

// ---------------------------------------------------------------- đưa đón sân bay

/** Where the airport shuttle takes this player from `pos` (a board index) and whose it is, or null. */
export function shuttleTo(c: Ctx, p: PlayerState, pos: number): { to: number; host: string } | null {
  const n = c.d.board.length;
  const here = c.s.ownables[c.d.board[pos].ref];
  if (here && here.level > 0) return null;
  for (const q of opponentsOf(c, p)) {
    const t = trait(c, q, 'airport_shuttle');
    if (!t) continue;
    const id = t.property as string;
    const own = c.s.ownables[id];
    if (!own || own.mortgaged || !ownedBySide(c, id, q.id)) continue;
    const to = c.d.ownables[id].position;
    const gap = Math.min((pos - to + n) % n, (to - pos + n) % n);
    if (gap > 0 && gap <= ((t.reach as number | undefined) ?? 1)) return { to, host: q.id };
  }
  return null;
}

/** Stopped next to the airport: fly there (no salary) and play that tile. Returns true if flown. */
export function shuttle(c: Ctx, p: PlayerState): boolean {
  const flight = shuttleTo(c, p, p.position);
  if (!flight) return false;
  const { to, host } = flight;
  const from = p.position;
  p.position = to;
  emit(c, 'shuttled', { player: p.id, host, from, to });
  emit(c, 'moved', { player: p.id, from, to, steps: 0, direct: true, portal: true });
  pushFront(c, { t: 'land', player: p.id });
  return true;
}

// ---------------------------------------------------------------- nâng đỡ

/** The MC's tile this payer would be moved to instead of paying `amount` on `id`, and its rent, or null. */
function promotedTo(c: Ctx, mc: PlayerState, payer: PlayerState, id: string, amount: number, diceSum?: number): { id: string; amount: number } | null {
  const others = !ownedBySide(c, id, mc.id);
  // Only one side left to play against: nobody else collects rent any more.
  if (!others && aliveSides(c) > 2) return null;
  let best: { id: string; amount: number } | null = null;
  for (const own of ownedBy(c, mc.id)) {
    if (own === id) continue;
    const x = quoteRent(c, payer, own, {}, diceSum).amount;
    if (x <= 0 || (others ? x >= amount : x <= amount)) continue;
    if (!best || (others ? x > best.amount : x < best.amount)) best = { id: own, amount: x };
  }
  return best;
}

/**
 * The payer owes `amount` on `id`: does a waiting Nâng đỡ take them elsewhere? Returns true
 * when they were moved (the rent of the new tile is queued).
 */
export function promote(c: Ctx, payer: PlayerState, id: string, amount: number, diceSum?: number): boolean {
  for (const e of c.s.activeEffects) {
    if (e.effect.type !== 'promote' || e.activator === payer.id || teammates(c, e.activator, payer.id)) continue;
    const mc = getPlayer(c, e.activator);
    const pulled = promotedTo(c, mc, payer, id, amount, diceSum);
    if (!pulled) continue;
    const to = pulled.id;
    endEffect(c, e.uid);
    recordPromote(c, payer.id, e);
    const from = payer.position;
    payer.position = c.d.ownables[to].position;
    emit(c, 'promoted', { player: payer.id, host: mc.id, from: id, propertyId: to, was: amount, amount: pulled.amount });
    emit(c, 'moved', { player: payer.id, from, to: payer.position, steps: 0, direct: true, portal: true });
    pushFront(c, { t: 'rent', player: payer.id, propertyId: to, ctx: { promoted: true } });
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- vé

/** A concert's ticket on this tile: a share of its rent, in tens, never below `minTicket`. */
export function concertTicket(c: Ctx, sk: Effect, owner: PlayerState, id: string): number {
  const rent = listedRent(c, owner.id, id, {}, 7) * (sk.rate as number);
  return Math.max(sk.minTicket as number, Math.ceil(rent / 10 - 1e-9) * 10);
}

/** Does this concert still sell tickets? Only while the tile is his side's and not mortgaged. */
export function concertSells(c: Ctx, e: Pick<ActiveEffect, 'activator' | 'effect'>): boolean {
  const id = e.effect.propertyId as string;
  return ownedBySide(c, id, e.activator) && !c.s.ownables[id].mortgaged;
}

/** Tickets this walk costs: one per concert tile passed or reached. */
export function concertTickets(c: Ctx, p: PlayerState, from: number, steps: number): Task[] {
  if (steps <= 0) return [];
  const out: Task[] = [];
  for (const e of c.s.activeEffects) {
    if (e.effect.type !== 'concert' || e.activator === p.id || teammates(c, e.activator, p.id) || !concertSells(c, e)) continue;
    const pos = c.d.ownables[e.effect.propertyId as string].position;
    if (!onTheWay(c.d.board.length, from, steps, pos)) continue;
    out.push(payTask(p.id, { kind: 'player', id: e.activator }, e.effect.ticket as number, 'other', 'concert'));
  }
  return out;
}

/** Opponents the guide passes on his way to the start (those in jail cannot come along). */
export function tourGuests(c: Ctx, guide: PlayerState): PlayerState[] {
  const n = c.d.board.length;
  return opponentsOf(c, guide).filter((q) => !q.inJail && q.position !== 0 && onTheWay(n, guide.position, n - guide.position, q.position));
}
