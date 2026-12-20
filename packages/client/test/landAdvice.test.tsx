/** Buy prompt and auction: what the tile is worth to the player who has to decide. */
import { cleanup, render, screen } from '@testing-library/react';
import { cashOnBoard, createGame, publicView, type GameState, type PublicState } from '@hanoi-monopoly/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Decision } from '../src/components/Decision';
import { groupName, money, t } from '../src/i18n/vi';
import { D } from '../src/lib/gameData';
import { landInfo } from '../src/lib/landInfo';
import type { RoomView } from '../src/net/protocol';
import { store } from '../src/store';

vi.mock('../src/net/connection', () => ({ act: () => undefined, send: () => undefined }));
afterEach(() => {
  cleanup();
  store.reset();
});

const three = Object.keys(D.groups).find((g) => D.groups[g].properties.length === 3)!;
const pair = Object.keys(D.groups).find((g) => D.groups[g].properties.length === 2)!;
const [A, B, C] = D.groups[three].properties;
const [X, Y] = D.groups[pair].properties;
const rent = (id: string) => D.ownables[id].rent!;

function table(owners: Record<string, string>, mutate?: (s: GameState) => void, teams = false): PublicState {
  const { state } = createGame({ players: [0, 1, 2, 3].map((i) => ({ id: `u${i + 1}`, ...(teams ? { team: i % 2 } : {}) })), seed: 3, config: { characters: false } });
  for (const [id, owner] of Object.entries(owners)) state.ownables[id] = { owner, mortgaged: false, level: 0 };
  mutate?.(state);
  return publicView(state);
}
const room: RoomView = {
  code: 'ABC234', phase: 'playing', you: 'u1', spectators: 0, picking: null,
  settings: { board: 'auto', characters: false, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  seats: [1, 2, 3, 4].map((i) => ({ id: `u${i}`, name: `Tên ${i}`, host: i === 1, ready: true, character: null, connected: true, control: 'human', botReason: null, team: null })),
};

describe('what a tile means for a player', () => {
  it('rent now, with the group and with a house; who holds the rest', () => {
    expect(landInfo(table({ [B]: 'u2' }), A, 'u1')).toEqual({
      kind: 'property',
      rent: rent(A).base,
      rentAll: rent(A).base * D.economy.monopolyBaseRentMultiplier,
      rentHouse: rent(A).h1,
      others: [{ id: B, owner: 'u2' }, { id: C, owner: null }],
      gain: null,
      rival: null,
    });
  });

  it('completes the group: the rent shown is the doubled one', () => {
    const info = landInfo(table({ [B]: 'u1', [C]: 'u1' }), A, 'u1');
    expect(info).toMatchObject({ gain: 'set', rentAll: null, rent: rent(A).base * D.economy.monopolyBaseRentMultiplier });
  });

  it('two of three tiles allow a first house — not with a mortgaged tile, not in a group of two', () => {
    expect(landInfo(table({ [B]: 'u1' }), A, 'u1').gain).toBe('house');
    expect(landInfo(table({ [B]: 'u1' }, (s) => void (s.turn.current = 2)), A, 'u1').gain).toBe('house');
    expect(landInfo(table({ [B]: 'u1' }, (s) => void (s.ownables[B].mortgaged = true)), A, 'u1').gain).toBeNull();
    expect(landInfo(table({}), X, 'u1').gain).toBeNull();
  });

  it('the one tile an opponent lacks', () => {
    expect(landInfo(table({ [B]: 'u3', [C]: 'u3' }), A, 'u1').rival).toBe('u3');
    expect(landInfo(table({ [Y]: 'u2' }), X, 'u1').rival).toBe('u2');
    expect(landInfo(table({ [B]: 'u3', [C]: 'u2' }), A, 'u1').rival).toBeNull();
    expect(landInfo(table({ [B]: 'u3' }), A, 'u1').rival).toBeNull();
    expect(landInfo(table({ [B]: 'u1', [C]: 'u1' }), A, 'u1').rival).toBeNull();
  });

  it('team games count the whole side', () => {
    const info = (owners: Record<string, string>) => landInfo(table(owners, undefined, true), A, 'u1');
    expect(info({ [B]: 'u3', [C]: 'u1' }).gain).toBe('set');
    expect(info({ [B]: 'u2', [C]: 'u4' }).rival).toBe('u2');
    expect(info({ [B]: 'u3', [C]: 'u2' }).gain).toBe('house');
  });

  it('stations and utilities: by how many are held', () => {
    expect(landInfo(table({ T02: 'u1' }), 'T01', 'u1')).toMatchObject({
      kind: 'transport', rent: D.economy.transportRent[1], rentAll: D.economy.transportRent[3], rentHouse: null, gain: null,
    });
    expect(landInfo(table({ U02: 'u2' }), 'U01', 'u1')).toMatchObject({
      kind: 'utility', rent: D.economy.utilityMultiplier['1'], rentAll: D.economy.utilityMultiplier['2'], rival: 'u2',
    });
  });

  it('in a Sốt đất the rents are the ones really charged', () => {
    const rule = D.economy.landRush!;
    const info = landInfo(table({}, (s) => void (s.turn.round = rule.fromRound)), A, 'u1');
    expect(info.rent).toBe(rent(A).base); // alone: its usual rent
    expect(info.rentAll).toBe(rent(A).base * D.economy.monopolyBaseRentMultiplier * (1 + rule.step));
  });
});

describe('where it shows', () => {
  const show = (state: PublicState, you = 'u1') => render(<Decision state={state} room={{ ...room, you }} openAssets={() => undefined} openTrade={() => undefined} />);

  it('the buy prompt: advice and what is left after paying', () => {
    const price = D.ownables[A].price;
    show(table({ [B]: 'u3', [C]: 'u3' }, (s) => void (s.pending = { type: 'buy', player: 'u1', propertyId: A, price } as never)));
    expect(screen.getByText(new RegExp(t.land.rival('Tên 3', t.land.group(groupName(three)))))).toBeTruthy();
    expect(screen.getByText(money(cashOnBoard(D, D.economy.startingCash) - price))).toBeTruthy();
  });

  it('auctions: for whoever may bid, in anybody’s turn; not for the others', () => {
    const auction = table({ [B]: 'u1', [C]: 'u1' }, (s) => {
      s.turn.current = 1;
      s.pending = { type: 'auction', propertyId: A, highBid: 0, highBidder: null, eligible: ['u1', 'u3'] };
    });
    show(auction);
    expect(screen.getByText(new RegExp(t.land.completes(t.land.group(groupName(three)))))).toBeTruthy();
    cleanup();
    show(auction, 'u2');
    expect(document.querySelector('.land-advice')).toBeNull();
  });
});
