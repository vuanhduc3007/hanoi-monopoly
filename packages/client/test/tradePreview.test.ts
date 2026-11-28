import { describe, expect, it } from 'vitest';
import { createGame, publicView } from '@hanoi-monopoly/engine';
import { bundleWorth, tradePreview } from '../src/lib/tradePreview';
import { D } from '../src/lib/gameData';

const empty = { cash: 0, properties: [] as string[], jailCards: [] as string[] };

function state(own: Record<string, string>, mortgaged: string[] = []) {
  const s = createGame({ players: [{ id: 'a' }, { id: 'b' }], seed: 1 }).state;
  for (const [id, owner] of Object.entries(own)) s.ownables[id] = { owner, level: 0, mortgaged: mortgaged.includes(id) };
  return publicView(s);
}

describe('tradePreview', () => {
  it('worth: land at list price (half when mortgaged), cash, CH11 at the jail fine', () => {
    const s = state({ P01: 'a', P02: 'a' }, ['P02']);
    const w = bundleWorth(s, { cash: 30, properties: ['P01', 'P02'], jailCards: ['CH11'] });
    expect(w).toBe(D.ownables.P01.price + Math.floor(D.ownables.P02.price / 2) + 30 + D.economy.jailFine);
  });

  it('says which colour groups each side completes or loses', () => {
    // a holds P02 + P03 + P05, b holds P01 + P04: a gives P03, P05 for P01.
    const s = state({ P02: 'a', P03: 'a', P05: 'a', P01: 'b', P04: 'b' });
    const p = tradePreview(s, 'a', 'b', { ...empty, properties: ['P03', 'P05'] }, { ...empty, properties: ['P01'] });
    const brown = D.ownables.P01.group!;
    const blue = D.ownables.P04.group!;
    expect(p.mine.completes).toEqual([brown]);
    expect(p.theirs.completes).toEqual([blue]);
    expect(p.mine.breaks).toEqual([]);
  });
});
