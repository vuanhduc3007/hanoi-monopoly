/**
 * What goes on in the street:
 * - Trưởng đoàn đi bão's `parade`: rolls one die from his tile and sweeps along every opponent on
 *   the way, up to where it stops (never past the start; whoever is taken there gets the salary).
 *   Whoever stands on land of their own side stays. On land of the leader's side the ones swept
 *   along pay the rent; any other tile does nothing to them.
 * - Thánh Nhọ's `bad_luck`: a vía for every rent, tax, fine or card he pays and every arrest;
 *   `burn_luck` turns them into money and dearer rents.
 * - Bà trà đá's `tea_stall`: opponents who stop near it have a glass, the bank pays her.
 */
import { onPassGo } from './characters';
import { emit, opponentsOf, ownedBySide, pushFront, type Ctx } from './ctx';
import { gain } from './money';
import { charactersOf, trait } from './roles';
import { recordFlow } from './timeRewind';
import type { Effect, PayKind, PlayerState, Task } from './types';

// ---------------------------------------------------------------- đi bão

/** Where a parade of `die` tiles from `from` stops: at the start at the latest. */
export function paradeStop(c: Ctx, from: number, die: number): number {
  return from + die >= c.d.board.length ? 0 : from + die;
}

/** How far the parade may go, with how many of the 6^dice ways to roll it: one die, or two at a small table. */
export function paradeRolls(sk: Effect | null | undefined): { die: number; ways: number }[] {
  const dice = Math.max(1, (sk?.dice as number | undefined) ?? 1);
  let ways = new Map<number, number>([[0, 1]]);
  for (let i = 0; i < dice; i++) {
    const next = new Map<number, number>();
    for (const [total, w] of ways) for (let f = 1; f <= 6; f++) next.set(total + f, (next.get(total + f) ?? 0) + w);
    ways = next;
  }
  return [...ways].map(([die, w]) => ({ die, ways: w })).sort((a, b) => a.die - b.die);
}

/** Opponents a parade from his tile takes along when the die shows `die` (nobody already where it stops). */
export function paradeCrowd(c: Ctx, p: PlayerState, die: number): PlayerState[] {
  const n = c.d.board.length;
  const reach = Math.min(die, n - p.position);
  return opponentsOf(c, p).filter((q) => {
    if (q.inJail || (q.position - p.position + n) % n >= reach) return false;
    return !ownedBySide(c, c.d.board[q.position].ref, q.id);
  });
}

export function runParade(c: Ctx, p: PlayerState, sk: Effect, die: number): void {
  const crowd = paradeCrowd(c, p, die);
  const to = paradeStop(c, p.position, die);
  emit(c, 'skillUsed', { player: p.id, skill: sk.type, die, position: to, swept: crowd.map((q) => q.id) });
  const { ref } = c.d.board[to];
  const tasks: Task[] = [];
  for (const q of crowd) {
    const from = q.position;
    q.position = to;
    emit(c, 'moved', { player: q.id, from, to, steps: (to - from + c.d.board.length) % c.d.board.length, parade: true });
    if (to === 0) tasks.push(...onPassGo(c, q));
    // `promoted`: taken here once is enough, Nâng đỡ does not pull them on.
    if (ownedBySide(c, ref, p.id)) tasks.push({ t: 'rent', player: q.id, propertyId: ref, ctx: { promoted: true } });
  }
  gain(c, p, crowd.length * (sk.perHead as number), 'parade');
  pushFront(c, ...tasks);
}

// ---------------------------------------------------------------- vía

/** Kinds of payment that are bad luck. */
const UNLUCKY: PayKind[] = ['rent', 'tax', 'card', 'fee', 'jail'];
/** Fines another player collects. */
const FINES = ['closeTile', 'jailBounty'];

/** Something bad happened to him: Thánh Nhọ gains a vía. */
export function unlucky(c: Ctx, p: PlayerState, kind: PayKind | 'arrest', amount = Infinity, reason = ''): void {
  const t = trait(c, p, 'bad_luck');
  if (!t || (kind !== 'arrest' && !UNLUCKY.includes(kind) && !FINES.includes(reason)) || amount < (t.minAmount as number)) return;
  const luck = p.luck ?? 0;
  if (luck >= (t.max as number)) return;
  p.luck = luck + 1;
  emit(c, 'badLuck', { player: p.id, luck: p.luck, max: t.max });
}

// ---------------------------------------------------------------- quán trà đá

/** Every seat's stall as the game begins. */
export function openStall(c: Ctx, p: PlayerState): void {
  const t = trait(c, p, 'tea_stall');
  if (t) p.stall = { position: c.d.board.findIndex((x) => x.ref === t.startTile), chairs: 0, guests: 0 };
}

/** What the next guest brings her. */
export function stallTakes(t: Effect, chairs: number): number {
  return (t.pay as number) + chairs * (t.perChair as number);
}

/** Her turn begins: the seats are free again, and a stall left where it was has one more chair. */
export function stallTurn(c: Ctx, p: PlayerState): void {
  const t = p.stall && trait(c, p, 'tea_stall');
  if (!t || !p.stall) return;
  p.stall.guests = 0;
  if (p.stall.shut) delete p.stall.shut;
  else p.stall.chairs = Math.min(t.maxChairs as number, p.stall.chairs + 1);
}

/** `guest` stops on his tile: a glass at every opponent's stall in reach; the police clear one they stop at. */
export function visitStalls(c: Ctx, guest: PlayerState): void {
  const n = c.d.board.length;
  for (const q of opponentsOf(c, guest)) {
    const t = q.stall && trait(c, q, 'tea_stall');
    if (!t || !q.stall || q.stall.shut) continue;
    const ahead = (guest.position - q.stall.position + n) % n;
    if (ahead === 0 && charactersOf(guest).includes(t.clearedBy as string)) {
      q.stall.chairs = 0;
      q.stall.shut = true;
      emit(c, 'stallCleared', { player: guest.id, host: q.id, position: q.stall.position });
      continue;
    }
    if (Math.min(ahead, n - ahead) > (t.reach as number) || q.stall.guests >= (t.maxGuests as number)) continue;
    q.stall.guests += 1;
    const takes = stallTakes(t, q.stall.chairs);
    gain(c, q, takes, 'teaStall');
    // A guest who turns time back was never there.
    recordFlow(c, guest.id, { kind: 'player', id: q.id }, takes);
    gain(c, guest, t.treat as number, 'teaTreat');
  }
}
