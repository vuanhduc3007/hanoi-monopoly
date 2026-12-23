import { groupProperties, ownedBy, ownsFullGroup, sideHasBuildings, type Ctx } from './ctx';
import { idleRule } from './idleLand';
import type { PlayerState } from './types';

/**
 * Thuế đầu cơ (GDD 4.4): once a side holds a full colour group, the tiles its members keep of
 * other groups are lone land. During a Sốt đất each costs `speculationTax` of its list price at
 * every pass through the start: sitting on what somebody else needs is no longer free. Mortgaged
 * tiles count; a group the side has already built on (xây sớm) does not. With Cán bộ thuế in the
 * game his own tax takes its place.
 */
export function speculation(c: Ctx, p: PlayerState): { tiles: string[]; amount: number } {
  const rate = c.d.economy.speculationTax;
  if (!rate || !c.s.config.landRush || !c.d.economy.landRush || idleRule(c)) return { tiles: [], amount: 0 };
  const full = new Set(Object.keys(c.d.groups).filter((g) => ownsFullGroup(c, p.id, g)));
  if (full.size === 0) return { tiles: [], amount: 0 };
  const tiles = ownedBy(c, p.id).filter((id) => {
    const { group } = c.d.ownables[id];
    return !!group && !full.has(group) && groupProperties(c, group).length > 1 && !sideHasBuildings(c, group, p.id);
  });
  return { tiles, amount: tiles.reduce((a, id) => a + Math.ceil(c.d.ownables[id].price * rate - 1e-9), 0) };
}
