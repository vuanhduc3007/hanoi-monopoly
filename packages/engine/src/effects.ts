import { emit, groupProperties, hotelLevel, ownedBySide, type Ctx } from './ctx';
import type { GameData } from './data';
import { charactersOf, traitsOf } from './roles';
import type { ActiveEffect, Effect, PlayerId, PlayerState } from './types';

/** Is the player immune to this card (character passive or card's own immune list)? */
export function isImmune(c: Ctx, p: PlayerState, cardId: string | null, effect: Effect): boolean {
  if (!c.s.config.characters) return false;
  if (Array.isArray(effect.immune) && charactersOf(p).some((id) => effect.immune.includes(id))) return true;
  return !!cardId && traitsOf(c, p, 'immune_events').some((t) => (t.cards as string[]).includes(cardId));
}

function cardIdOf(e: ActiveEffect): string | null {
  return e.source.kind === 'card' ? e.source.cardId : null;
}

/** Active ⏳ effects of a type that apply to `p` (not exempt, not immune). */
export function effectsFor(c: Ctx, type: string, p: PlayerState): ActiveEffect[] {
  return c.s.activeEffects.filter(
    (e) => e.effect.type === type && !e.exempt.includes(p.id) && !isImmune(c, p, cardIdOf(e), e.effect),
  );
}

export function singleDieActive(c: Ctx, p: PlayerState): boolean {
  return effectsFor(c, 'single_die', p).length > 0;
}

export function buildFreezeActive(c: Ctx, p: PlayerState): boolean {
  return effectsFor(c, 'build_freeze', p).length > 0;
}

/** EV14/EV29: the most recently drawn interest card wins. */
export function unmortgageInterestRate(c: Ctx, p: PlayerState): number {
  const list = effectsFor(c, 'unmortgage_interest', p);
  if (list.length === 0) return c.d.economy.unmortgageInterest;
  return list[list.length - 1].effect.value as number;
}

export function rentBlocked(c: Ctx, ownerId: PlayerId): boolean {
  return c.s.activeEffects.some((e) => e.effect.type === 'block_rent' && e.effect.target === ownerId);
}

/** Tổ trưởng dân phố closed this tile (Lập biên bản): nobody pays rent on it. */
export function tileClosed(c: Ctx, propertyId: string): boolean {
  return c.s.activeEffects.some((e) => e.effect.type === 'close_tile' && e.effect.propertyId === propertyId);
}

/** Side of the board (0–3, each from its corner on) a board index lies on. */
export function boardSide(d: GameData, position: number): number {
  return Math.floor(position / (d.board.length / 4));
}

/** Rent multipliers (cards ⏳, Tung tin quy hoạch, Dâng nước, Đốt vía) for a property, in draw order. */
export function rentMultipliers(c: Ctx, propertyId: string, payer: PlayerState, ownerId: PlayerId): number[] {
  const def = c.d.ownables[propertyId];
  const out: number[] = [];
  for (const e of c.s.activeEffects) {
    // Dâng nước: a whole side under water; only the houses of Thủy Tinh's own side float.
    if (e.effect.type === 'flood') {
      const bonus = (e.effect.ownBonus as number | undefined) ?? 0;
      const change = ownedBySide(c, propertyId, e.activator) ? bonus : -(e.effect.rate as number);
      if (change && boardSide(c.d, def.position) === e.effect.side) out.push(1 + change);
      continue;
    }
    // Đốt vía: his own tiles, hotels aside.
    if (e.effect.type === 'burn_luck') {
      if (e.activator === ownerId && c.s.ownables[propertyId].level < hotelLevel(c)) out.push(1 + (e.effect.rate as number));
      continue;
    }
    if (e.effect.type !== 'rent_multiplier') continue;
    if (e.exempt.includes(payer.id) || e.exempt.includes(ownerId)) continue;
    const props: string[] = e.effect.properties ?? [];
    const groups: string[] = e.effect.groups ?? [];
    const hit =
      props.includes(propertyId) ||
      (def.group !== undefined && groups.includes(def.group)) ||
      groups.some((g) => groupProperties(c, g).includes(propertyId));
    if (hit) out.push(e.effect.multiplier as number);
  }
  return out;
}

export function addActiveEffect(c: Ctx, e: Omit<ActiveEffect, 'uid'>): void {
  const uid = c.s.nextUid++;
  c.s.activeEffects.push({ uid, ...e });
  emit(c, 'effectStarted', {
    uid,
    source: e.source,
    activator: e.activator,
    effect: e.effect.type,
    exempt: e.exempt,
  });
}

/** Ends every effect `over` picks. */
function endEffects(c: Ctx, over: (e: ActiveEffect) => boolean): void {
  const keep: ActiveEffect[] = [];
  for (const e of c.s.activeEffects) {
    if (over(e)) emit(c, 'effectExpired', { uid: e.uid, source: e.source });
    else keep.push(e);
  }
  c.s.activeEffects = keep;
}

/** The player's turn starts: their effects end, or have a turn less to go. One that waits to be used stays. */
export function expireEffectsOf(c: Ctx, playerId: PlayerId): void {
  endEffects(c, (e) => {
    if (e.activator !== playerId || e.untilUsed) return false;
    const left = (e.turns ?? 1) - 1;
    if (left > 0) e.turns = left;
    return left <= 0;
  });
}

/** The player is out of the game: nothing of theirs goes on, their solar panels come down. */
export function dropEffectsOf(c: Ctx, playerId: PlayerId): void {
  endEffects(c, (e) => e.activator === playerId);
  for (const own of Object.values(c.s.ownables)) if (own.solar === playerId) delete own.solar;
}

export function endEffect(c: Ctx, uid: number): void {
  endEffects(c, (e) => e.uid === uid);
}
