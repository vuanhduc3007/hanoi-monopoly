/**
 * Dân độ xe: `vehicle` lists what he drives from which round on, each with its own dice. Về số
 * (`gear_down`) takes out an older one for the next roll. Doubles are always the two dice kept
 * (xe hơi) or the first two (xe đua, whose third die only adds steps, like Bay nhanh).
 */
import { activePlayers, emit, type Ctx } from './ctx';
import { singleDieActive } from './effects';
import { rollDice, rollDie } from './rng';
import { trait } from './roles';
import type { PlayerState } from './types';

export interface Vehicle {
  name: string;
  /** Table round from which he drives it. */
  fromRound: number;
  dice: 1 | 2 | 3;
  /** Of three dice the lowest is left out. */
  dropLowest?: boolean;
  /** Share of the rent he pays while it is the best he has. */
  rentRate?: number;
}

export function vehiclesOf(c: Ctx, p: PlayerState): Vehicle[] {
  return (trait(c, p, 'vehicle')?.stages as Vehicle[] | undefined) ?? [];
}

/** Index of the best vehicle he has in `round` (default: now); −1 for everybody else. */
export function vehicleAt(c: Ctx, p: PlayerState, round = c.s.turn.round): number {
  return vehiclesOf(c, p).filter((v) => v.fromRound <= round).length - 1;
}

/** The one his next roll is made with: an older one after Về số. */
export function drivenNow(c: Ctx, p: PlayerState): number {
  return p.gear ?? vehicleAt(c, p);
}

/** His rent share: the best vehicle counts, not one taken out for a single roll. */
export function vehicleRentRate(c: Ctx, p: PlayerState): number {
  return vehiclesOf(c, p)[vehicleAt(c, p)]?.rentRate ?? 1;
}

export interface Throw {
  dice: number[];
  extra?: number;
  /** The die left out. */
  dropped?: number;
}

/** A movement roll (not from jail) with this vehicle (−1: on foot, two dice). */
export function throwDice(c: Ctx, p: PlayerState, vehicle: number): Throw {
  if (singleDieActive(c, p)) return { dice: rollDice(c.s, 1) };
  const v = vehiclesOf(c, p)[vehicle];
  if (!v || v.dice === 2) return { dice: rollDice(c.s, 2) };
  if (v.dice === 1) return { dice: rollDice(c.s, 1) };
  if (!v.dropLowest) return { dice: rollDice(c.s, 2), extra: rollDie(c.s) };
  const dice = rollDice(c.s, 3);
  const low = dice.indexOf(Math.min(...dice));
  return { dice: dice.filter((_, i) => i !== low), dropped: dice[low] };
}

/** What the dice on the table show, and the event's own fields. */
export const shown = (t: Throw): number[] => (t.extra === undefined ? t.dice : [...t.dice, t.extra]);
export const throwEvent = (t: Throw) => ({
  dice: t.dice,
  ...(t.extra === undefined ? {} : { extra: t.extra }),
  ...(t.dropped === undefined ? {} : { dropped: t.dropped }),
});

const FACES = [1, 2, 3, 4, 5, 6];

/** Chance of every number of steps with this vehicle. */
export function vehicleOdds(v: Vehicle | undefined): Map<number, number> {
  const out = new Map<number, number>();
  const add = (steps: number, chance: number) => out.set(steps, (out.get(steps) ?? 0) + chance);
  const count = v?.dice ?? 2;
  if (count === 1) for (const a of FACES) add(a, 1 / 6);
  else if (count === 2) for (const a of FACES) for (const b of FACES) add(a + b, 1 / 36);
  else for (const a of FACES) for (const b of FACES) for (const x of FACES) add(a + b + x - (v!.dropLowest ? Math.min(a, b, x) : 0), 1 / 216);
  return out;
}

/** A new round began: who drives something better now? */
export function upgradeVehicles(c: Ctx): void {
  for (const p of activePlayers(c)) {
    const now = vehicleAt(c, p);
    if (now > vehicleAt(c, p, c.s.turn.round - 1)) emit(c, 'vehicleUpgraded', { player: p.id, stage: now, name: vehiclesOf(c, p)[now].name });
  }
}
