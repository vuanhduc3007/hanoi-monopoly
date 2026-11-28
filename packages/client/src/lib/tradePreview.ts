import type { PublicState, TradeBundle } from '@hanoi-monopoly/engine';
import { D } from './gameData';
import { sideTiles } from './selectors';

export interface TradePreview {
  /** Rough worth of what I give and what I get: land at list price (half when mortgaged), cash, CH11 at the jail fine. */
  gives: number;
  gets: number;
  /** Colour groups each side holds whole after the trade but not before, and those it no longer holds. */
  mine: { completes: string[]; breaks: string[] };
  theirs: { completes: string[]; breaks: string[] };
}

/** Rough worth of a bundle (for the preview line only; the engine never uses it). */
export function bundleWorth(state: PublicState, b: TradeBundle): number {
  const land = b.properties.reduce((a, id) => {
    const price = D.ownables[id]?.price ?? 0;
    return a + (state.ownables[id]?.mortgaged ? Math.floor(price / 2) : price);
  }, 0);
  return land + b.cash + b.jailCards.length * (D.economy.jailFine ?? 0);
}

function wholeGroups(tiles: Set<string>): Set<string> {
  return new Set(Object.entries(D.groups).filter(([, g]) => g.properties.every((id) => tiles.has(id))).map(([g]) => g));
}

function diff(before: Set<string>, after: Set<string>) {
  return { completes: [...after].filter((g) => !before.has(g)), breaks: [...before].filter((g) => !after.has(g)) };
}

/**
 * What a trade does: me (`meId`'s side) gives `give` and gets `get` from `otherId`'s side.
 * Teammates' tiles count with each side, as in the engine.
 */
export function tradePreview(state: PublicState, meId: string, otherId: string, give: TradeBundle, get: TradeBundle): TradePreview {
  const mineBefore = new Set(sideTiles(state, meId));
  const theirsBefore = new Set(sideTiles(state, otherId));
  const mineAfter = new Set([...mineBefore].filter((id) => !give.properties.includes(id)).concat(get.properties));
  const theirsAfter = new Set([...theirsBefore].filter((id) => !get.properties.includes(id)).concat(give.properties));
  return {
    gives: bundleWorth(state, give),
    gets: bundleWorth(state, get),
    mine: diff(wholeGroups(mineBefore), wholeGroups(mineAfter)),
    theirs: diff(wholeGroups(theirsBefore), wholeGroups(theirsAfter)),
  };
}
