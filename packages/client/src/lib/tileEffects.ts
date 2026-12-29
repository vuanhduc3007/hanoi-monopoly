import { concertSellsOn, sideOfTile, type PublicState } from '@hanoi-monopoly/engine';
import type { PrintName } from '../art/prints';
import { D } from './gameData';
import { hotelLevel, ownedBySide } from './selectors';

type Active = PublicState['activeEffects'][number];

/** Something in force that changes what a tile earns; `factor` 0: it earns nothing. */
export interface TileEffect {
  active: Active;
  kind: 'rent' | 'blocked' | 'closed';
  factor: number;
}

/** On the board and on the tile's card. */
export const SIGN = { up: 'signUp', down: 'signDown', blocked: 'banned', closed: 'barrier' } satisfies Record<string, PrintName>;

/** What is in force on a tile now, besides the concert and Sốt đất which have places of their own. */
export function tileEffects(state: PublicState, id: string): TileEffect[] {
  const def = D.ownables[id];
  const own = state.ownables[id];
  const out: TileEffect[] = [];
  if (!def) return out;
  for (const active of state.activeEffects) {
    // Its fields differ by type; a type this page does not know yet changes nothing here.
    const e = active.effect as { type: string } & Record<string, any>;
    if (e.type === 'close_tile') {
      if (e.propertyId === id) out.push({ active, kind: 'closed', factor: 0 });
      continue;
    }
    // The rest is about the rent somebody collects.
    if (!own?.owner || own.mortgaged) continue;
    if (e.type === 'block_rent' && e.target === own.owner) out.push({ active, kind: 'blocked', factor: 0 });
    else if (e.type === 'flood' && sideOfTile(D, def.position) === e.side) {
      const change = ownedBySide(state, id, active.activator) ? ((e.ownBonus as number | undefined) ?? 0) : -(e.rate as number);
      if (change) out.push({ active, kind: 'rent', factor: 1 + change });
    } else if (e.type === 'burn_luck') {
      if (active.activator === own.owner && own.level < hotelLevel()) out.push({ active, kind: 'rent', factor: 1 + (e.rate as number) });
    } else if (e.type === 'rent_multiplier' && !active.exempt.includes(own.owner)) {
      const groups = (e.groups as string[] | undefined) ?? [];
      const hit = (e.properties as string[] | undefined)?.includes(id) || groups.some((g) => D.groups[g]?.properties.includes(id));
      if (hit) out.push({ active, kind: 'rent', factor: e.multiplier as number });
    }
  }
  return out;
}

/** The same as plain values for the signs on the board. */
export function tileSigns(state: PublicState, id: string): { rent?: number; blocked?: boolean; closed?: boolean; raises?: number; ticket?: number; stamps?: number } {
  const own = state.ownables[id];
  if (!own) return {};
  const on = tileEffects(state, id);
  const rent = on.filter((x) => x.kind === 'rent').reduce((f, x) => f * x.factor, 1);
  const owner = own.owner && !own.mortgaged ? state.players.find((p) => p.id === own.owner) : undefined;
  const concert = state.activeEffects.find((e) => e.effect.type === 'concert' && e.effect.propertyId === id && concertSellsOn(state, e, D));
  return {
    rent: Math.abs(rent - 1) > 1e-9 ? rent : undefined,
    blocked: on.some((x) => x.kind === 'blocked') || undefined,
    closed: on.some((x) => x.kind === 'closed') || undefined,
    // A hotel's rent does not count them.
    raises: (own.level < hotelLevel() && owner?.rentBoosts?.[id]) || undefined,
    ticket: concert?.effect.ticket as number | undefined,
    stamps: own.stamps,
  };
}
