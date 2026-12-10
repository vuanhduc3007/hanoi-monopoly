import { describe, expect, it } from 'vitest';
import {
  botActionFor,
  createGame,
  mortgageOffer,
  publicView,
  tradeSuggestions,
  whyCantBuild,
  whyCantFreeBuild,
  whyCantMoveHouse,
  whyCantRewind,
} from '../src';
import { D, G, has } from './helpers';

// Xây sớm (2 of 3 tiles) and buying opponents' mortgaged land. Numbers come from economy.json.
const early = D.economy.earlyBuild!;
const sale = D.economy.mortgageSale!;
const three = Object.values(D.groups).filter((g) => g.properties.length === 3);
const [A, B, C3] = three[0].properties;
const pair = Object.values(D.groups).find((g) => g.properties.length === 2)!.properties;
const price = (id: string) => D.ownables[id].price;
const redeem = (id: string, interest = D.economy.unmortgageInterest) =>
  D.ownables[id].mortgage + Math.ceil(D.ownables[id].mortgage * interest - 1e-9);
const build = (g: G, player: string, propertyId: string) => g.do({ type: 'build', player, propertyId });
const teamGame = (chars: (string | null)[]) =>
  new G(createGame({ players: chars.map((character, i) => ({ id: `p${i + 1}`, character, team: i % 2 })), seed: 42 }, D).state, D);

/** `id` ends his turn right away (no roll), without landing anywhere. */
const passTurn = (g: G, id: string) => {
  g.setCurrent(id);
  g.s.turn.phase = 'end';
  g.do({ type: 'endTurn', player: id });
};

/** p2 mortgaged `tile` on his own turn and let his next turns go by; now it is p1's turn. */
const forSale = (chars: (string | null)[], tile = A): G => {
  const g = G.create(chars).give('p2', [tile]).setCurrent('p2');
  g.do({ type: 'mortgage', player: 'p2', propertyId: tile });
  passTurn(g, 'p2');
  for (let i = 0; i < sale.graceTurns; i++) {
    passTurn(g, 'p1');
    passTurn(g, 'p2');
  }
  return g.setCurrent('p1');
};

describe('Xây sớm (economy earlyBuild)', () => {
  it('two of three tiles: one house on each tile held, at the normal price, no more', () => {
    const g = G.create([null, null]).give('p1', [A, B]).setCurrent('p1');
    const before = g.cash('p1');
    build(g, 'p1', A);
    build(g, 'p1', B);
    expect(g.s.ownables[A].level).toBe(early.maxLevel);
    expect(g.s.ownables[B].level).toBe(early.maxLevel);
    expect(g.cash('p1')).toBe(before - 2 * D.ownables[A].buildCost!);
    expect(whyCantBuild(g.s, 'p1', A, D)).toBe('earlyMax');
    expect(() => build(g, 'p1', A)).toThrow(/full colour group/);
  });

  it('one of three, or one of a two-tile group, is not enough', () => {
    const g = G.create([null, null]).give('p1', [A, pair[0]]).setCurrent('p1');
    expect(whyCantBuild(g.s, 'p1', A, D)).toBe('needFullGroup');
    expect(whyCantBuild(g.s, 'p1', pair[0], D)).toBe('needFullGroup');
  });

  it('not while one of my tiles of the group is mortgaged; an opponent mortgaging his does not matter', () => {
    const g = G.create([null, null]).give('p1', [A]).give('p1', [B], { mortgaged: true }).setCurrent('p1');
    expect(whyCantBuild(g.s, 'p1', A, D)).toBe('groupMortgaged');
    const h = G.create([null, null]).give('p1', [A, B]).give('p2', [C3], { mortgaged: true }).setCurrent('p1');
    expect(whyCantBuild(h.s, 'p1', A, D)).toBeNull();
  });

  it('the house charges the one-house rent', () => {
    const g = G.create([null, null]).give('p1', [A, B]).setCurrent('p1');
    build(g, 'p1', A);
    const at = D.ownables[A].position;
    g.setCurrent('p2').at('p2', at - 3).roll('p2', 1, 2);
    expect(g.cash('p2')).toBe(1500 - D.ownables[A].rent!.h1);
  });

  it('after completing the group: the tile without a house comes first (build evenly)', () => {
    const g = G.create([null, null]).give('p1', [A, B]).setCurrent('p1');
    build(g, 'p1', A);
    build(g, 'p1', B);
    g.give('p1', [C3]);
    expect(whyCantBuild(g.s, 'p1', A, D)).toBe('buildEvenly');
    build(g, 'p1', C3);
    build(g, 'p1', A);
    expect(g.s.ownables[A].level).toBe(2);
  });

  it('a tile cannot be mortgaged or traded while the side has an early house in its group', () => {
    const g = G.create([null, null]).give('p1', [A, B]).setCurrent('p1');
    build(g, 'p1', A);
    expect(() => g.do({ type: 'mortgage', player: 'p1', propertyId: B })).toThrow(/Sell all buildings/);
    expect(() => g.do({ type: 'proposeTrade', player: 'p1', to: 'p2', offer: { properties: [B] }, request: { cash: 10 } })).toThrow(
      /has buildings/,
    );
    g.do({ type: 'sellBuilding', player: 'p1', propertyId: A });
    g.do({ type: 'mortgage', player: 'p1', propertyId: B });
    expect(g.s.ownables[B].mortgaged).toBe(true);
  });

  it('team game: two tiles held by two teammates count together', () => {
    const g = teamGame([null, null, null, null]).give('p1', [A]).give('p3', [B]).setCurrent('p1');
    expect(whyCantBuild(g.s, 'p1', B, D)).toBeNull();
    build(g, 'p1', B);
    expect(g.s.ownables[B].level).toBe(1);
  });

  it("Thợ xây: early houses do not use up his nhà chui", () => {
    const max = D.characters.C10.skill.anyTileMax as number;
    const other = three[1].properties[0];
    const g = G.create(['C10', null]).give('p1', [A, B, other]).setCurrent('p1');
    for (const id of [A, B].slice(0, Math.max(1, max))) build(g, 'p1', id);
    expect(whyCantFreeBuild(g.s, 'p1', other, D)).toBeNull();
  });

  it('Thầy phong thủy moves a house onto an early tile, but not a second one', () => {
    const [x, y] = three[1].properties;
    const g = G.create(['C15', null]).give('p1', [A, B, x, y]).setCurrent('p1');
    build(g, 'p1', A);
    expect(whyCantMoveHouse(g.s, 'p1', A, x, D)).toBeNull();
    build(g, 'p1', x);
    expect(whyCantMoveHouse(g.s, 'p1', A, x, D)).toBe('earlyMax');
  });

  it('bots and Gợi ý still deal for the last tile when the buyer already has early houses', () => {
    const g = G.create([null, null]).give('p1', [A, B]).give('p2', [C3]).setCurrent('p1');
    build(g, 'p1', A);
    expect(tradeSuggestions(g.s, 'p1', D).map((s) => s.request.properties)).toContainEqual([C3]);
    // The other way round the tile's owner has the houses: nothing to suggest.
    const h = G.create([null, null]).give('p1', [C3]).give('p2', [A, B], { level: 1 });
    expect(tradeSuggestions(h.s, 'p1', D)).toEqual([]);
  });
});

describe("Mua đất thế chấp của đối thủ (economy mortgageSale)", () => {
  it('the owner first has his own next turn to redeem it', () => {
    const g = G.create([null, null]).give('p2', [A]).setCurrent('p2');
    g.do({ type: 'mortgage', player: 'p2', propertyId: A });
    // Ending the turn he mortgaged it in does not count.
    passTurn(g, 'p2');
    expect(mortgageOffer(g.s, 'p1', A, false, D).block).toBe('grace');
    expect(() => g.do({ type: 'buyMortgaged', player: 'p1', propertyId: A })).toThrow(/may still redeem/);
    passTurn(g, 'p1');
    g.do({ type: 'unmortgage', player: 'p2', propertyId: A });
    expect(g.s.ownables[A].redeem).toBeUndefined();
    passTurn(g, 'p2');
    expect(mortgageOffer(g.s, 'p1', A, false, D).block).toBe('notMortgaged');
  });

  it('then anyone may buy it: the bank takes its loan back, the owner the rest, the buyer a redeemed tile', () => {
    const g = forSale([null, null]);
    const [c1, c2] = [g.cash('p1'), g.cash('p2')];
    const cost = Math.ceil(price(A) * sale.priceRate - 1e-9);
    const offer = mortgageOffer(g.s, 'p1', A, false, D);
    expect(offer).toEqual({ block: null, price: cost, toBank: redeem(A), toOwner: cost - redeem(A) });
    const ev = g.do({ type: 'buyMortgaged', player: 'p1', propertyId: A });
    expect(g.s.ownables[A]).toEqual({ owner: 'p1', mortgaged: false, level: 0 });
    expect(g.cash('p1')).toBe(c1 - cost);
    expect(g.cash('p2')).toBe(c2 + cost - redeem(A));
    expect(has(ev, 'mortgageBought', { player: 'p1', from: 'p2', propertyId: A, price: cost })).toBe(true);
  });

  it('clients get the same answer from the public state', () => {
    const g = forSale([null, null]);
    expect(mortgageOffer(publicView(g.s), 'p1', A, false, D)).toEqual(mortgageOffer(g.s, 'p1', A, false, D));
  });

  it(`at most ${sale.perTurn} a turn; the next turn starts over`, () => {
    const g = forSale([null, null]);
    g.give('p2', [B], { mortgaged: true });
    g.s.ownables[B].redeem = { owner: 'p2', since: 0, turns: sale.graceTurns };
    g.do({ type: 'buyMortgaged', player: 'p1', propertyId: A });
    expect(mortgageOffer(g.s, 'p1', B, false, D).block).toBe('limit');
    passTurn(g, 'p1');
    passTurn(g, 'p2');
    expect(mortgageOffer(g.s, 'p1', B, false, D).block).toBeNull();
  });

  it('only in my own free turn, with the money, and never my own side or land I may not own', () => {
    const g = forSale([null, null]);
    g.setCash('p1', price(A) - 1);
    expect(mortgageOffer(g.s, 'p1', A, false, D).block).toBe('noCash');
    g.setCurrent('p2');
    expect(mortgageOffer(g.s, 'p1', A, false, D).block).toBe('notYourTurn');
    expect(mortgageOffer(g.s, 'p2', A, false, D).block).toBe('notOpponent');
    const team = teamGame([null, null, null, null]).give('p3', [A], { mortgaged: true }).setCurrent('p1');
    team.s.ownables[A].redeem = { owner: 'p3', since: 0, turns: sale.graceTurns };
    expect(mortgageOffer(team.s, 'p1', A, false, D).block).toBe('notOpponent');
  });

  it('a mortgaged tile that changes hands gives the new owner his own time to redeem', () => {
    const g = forSale([null, null]);
    expect(g.s.ownables[A].redeem?.turns).toBe(sale.graceTurns);
    g.do({ type: 'proposeTrade', player: 'p1', to: 'p2', offer: { cash: 100 }, request: { properties: [A] } });
    g.do({ type: 'respondTrade', player: 'p2', tradeId: g.s.trades[0].id, accept: true });
    expect(g.s.ownables[A]).toMatchObject({ owner: 'p1', mortgaged: true, redeem: { owner: 'p1', turns: 0 } });
  });

  it('the loan follows the interest cards (EV14: none, EV29: more)', () => {
    for (const ev of ['EV14', 'EV29']) {
      const g = forSale([null, null]);
      const rate = D.cards[ev].effect.value as number;
      g.draw('p1', ev);
      expect(mortgageOffer(g.s, 'p1', A, false, D).toBank, ev).toBe(redeem(A, rate));
    }
  });

  it('completing a group with it is allowed, and opens the second house', () => {
    const g = forSale([null, null], C3);
    g.give('p1', [A, B]);
    g.do({ type: 'buyMortgaged', player: 'p1', propertyId: C3 });
    build(g, 'p1', A);
    build(g, 'p1', B);
    build(g, 'p1', C3);
    build(g, 'p1', A);
    expect(g.s.ownables[A].level).toBe(2);
  });

  it('Đại Ái Tiên Tôn cannot turn the turn back after buying', () => {
    const g = forSale(['C20', null]);
    passTurn(g, 'p1');
    passTurn(g, 'p2');
    g.at('p1', 7).roll('p1', 1, 2); // → Bãi giữ xe, ghé qua
    expect(whyCantRewind(g.s, 'p1', D)).toBeNull();
    g.do({ type: 'buyMortgaged', player: 'p1', propertyId: A });
    expect(whyCantRewind(g.s, 'p1', D)).toBe('changed');
  });

  it('bots buy the tile that completes a group, and redeem their own before they lose it', () => {
    const g = forSale([null, null], C3);
    g.give('p1', [A, B], { level: 1 });
    g.s.turn.phase = 'end';
    expect(botActionFor(g.s, 'p1', D)).toEqual({ type: 'buyMortgaged', player: 'p1', propertyId: C3 });
    // Nothing of that group: at the full price the bot leaves it alone.
    const h = forSale([null, null], C3);
    h.s.turn.phase = 'end';
    expect(botActionFor(h.s, 'p1', D)).toEqual({ type: 'endTurn', player: 'p1' });
    // Its own: last turn to redeem, a small reserve is enough.
    const own = G.create([null, null]).give('p2', [A]).setCurrent('p2');
    own.do({ type: 'mortgage', player: 'p2', propertyId: A });
    passTurn(own, 'p2');
    passTurn(own, 'p1');
    own.setCurrent('p2').setCash('p2', redeem(A) + 250);
    own.s.turn.phase = 'end';
    expect(botActionFor(own.s, 'p2', D)).toEqual({ type: 'unmortgage', player: 'p2', propertyId: A });
  });
});

describe('F0 chứng khoán: Bắt đáy', () => {
  it('cheaper, without waiting, and not counted in the limit per turn', () => {
    const rate = D.characters.C11.skill.priceRate as number;
    expect(rate).toBeLessThan(sale.priceRate);
    const g = G.create(['C11', null]).give('p2', [A, B], { mortgaged: true }).give('p2', [C3]).setCurrent('p1');
    expect(mortgageOffer(g.s, 'p1', A, false, D).block).toBe('grace');
    expect(() => g.do({ type: 'useSkill', player: 'p1', propertyId: C3 })).toThrow(/mortgaged/);
    const cost = Math.ceil(price(A) * rate - 1e-9);
    const toBank = Math.min(cost, redeem(A));
    expect(mortgageOffer(g.s, 'p1', A, true, D)).toEqual({ block: null, price: cost, toBank, toOwner: cost - toBank });
    g.do({ type: 'useSkill', player: 'p1', propertyId: A });
    expect(g.s.ownables[A]).toEqual({ owner: 'p1', mortgaged: false, level: 0 });
    expect(g.cash('p1')).toBe(1500 - cost);
    expect(g.cash('p2')).toBe(1500 + cost - toBank);
    expect(g.s.turn.mortgageBuys).toBeUndefined();
    // The skill recharges: no second one at that price yet.
    expect(() => g.do({ type: 'useSkill', player: 'p1', propertyId: B })).toThrow();
  });
});
