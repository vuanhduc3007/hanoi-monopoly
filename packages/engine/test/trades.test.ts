import { describe, expect, it } from 'vitest';
import { createGame, dataFor, SUGGEST_BUY_RATE, tradeSuggestions, whyCantPropose } from '../src';
import { D, G, baseCharacters, has } from './helpers';

const tradeOf = (ev: { type: string; trade?: unknown }[]) => (ev.find((e) => e.type === 'tradeProposed')!.trade as { id: string });

describe('Trả giá (counter-offer)', () => {
  it('replaces the offer it answers, and goes back to its sender', () => {
    const g = G.create([null, null, null]).give('p1', ['P01']).give('p2', ['P02']);
    const first = tradeOf(g.do({ type: 'proposeTrade', player: 'p1', to: 'p2', offer: { properties: ['P01'] }, request: { cash: 100 } }));
    const ev = g.do({ type: 'proposeTrade', player: 'p2', to: 'p1', offer: { cash: 60 }, request: { properties: ['P01'] }, replaces: first.id });
    expect(has(ev, 'tradeCountered', { tradeId: first.id, player: 'p2', to: 'p1' })).toBe(true);
    expect(g.s.trades).toHaveLength(1);
    expect(g.s.trades[0]).toMatchObject({ from: 'p2', to: 'p1', offer: { cash: 60 } });
  });

  it('an invalid counter-offer leaves the original offer in place', () => {
    const g = G.create([null, null, null]).give('p1', ['P01']);
    const first = tradeOf(g.do({ type: 'proposeTrade', player: 'p1', to: 'p2', offer: { properties: ['P01'] }, request: { cash: 100 } }));
    expect(() =>
      g.do({ type: 'proposeTrade', player: 'p2', to: 'p1', offer: { cash: 99_999 }, request: { properties: ['P01'] }, replaces: first.id }),
    ).toThrow(/afford/);
    expect(g.s.trades.map((t) => t.id)).toEqual([first.id]);
  });

  it('only the side it was sent to may counter, and only back to the sender', () => {
    const g = G.create([null, null, null]).give('p1', ['P01']);
    const first = tradeOf(g.do({ type: 'proposeTrade', player: 'p1', to: 'p2', offer: { properties: ['P01'] }, request: { cash: 100 } }));
    expect(() => g.do({ type: 'proposeTrade', player: 'p3', to: 'p1', offer: { cash: 10 }, request: {}, replaces: first.id })).toThrow(
      /Not your trade/,
    );
    expect(() => g.do({ type: 'proposeTrade', player: 'p2', to: 'p3', offer: { cash: 10 }, request: {}, replaces: first.id })).toThrow(
      /back to the proposer/,
    );
  });

  it('team games: a teammate of the recipient counters for the team', () => {
    const d = baseCharacters(dataFor(undefined));
    const players = [0, 1, 0, 1].map((team, i) => ({ id: `p${i + 1}`, team }));
    const g = new G(createGame({ players, seed: 42 }, d).state, d).give('p1', ['P01']);
    const first = tradeOf(g.do({ type: 'proposeTrade', player: 'p1', to: 'p2', offer: { properties: ['P01'] }, request: { cash: 100 } }));
    g.do({ type: 'proposeTrade', player: 'p4', to: 'p3', offer: { cash: 50 }, request: { properties: ['P01'] }, replaces: first.id });
    expect(g.s.trades).toEqual([expect.objectContaining({ from: 'p4', to: 'p3' })]);
  });
});

describe('Gợi ý giao dịch (tradeSuggestions)', () => {
  it('a swap that completes a group for both sides comes first', () => {
    // p1 lacks P01 (p2 has it); p2 lacks P04 (p1 has it) for P03–P05.
    const g = G.create([null, null]).give('p1', ['P02', 'P03', 'P05']).give('p2', ['P01', 'P04']);
    const list = tradeSuggestions(g.s, 'p1', g.d);
    expect(list[0]).toMatchObject({ kind: 'swap', to: 'p2', offer: { properties: ['P03', 'P05'] }, request: { properties: ['P01'] } });
  });

  it('swap details: give what the partner lacks, ask what I lack', () => {
    const g = G.create([null, null]).give('p1', ['P02', 'P04']).give('p2', ['P01', 'P03', 'P05']);
    const swap = tradeSuggestions(g.s, 'p1', g.d).find((x) => x.kind === 'swap')!;
    expect(swap).toMatchObject({ to: 'p2', offer: { properties: ['P04'], cash: 0 }, request: { properties: ['P01'] } });
  });

  it('buying the last tile for cash: 1.5× list price rounded up to tens, only with the money', () => {
    const g = G.create([null, null]).give('p1', ['P02']).give('p2', ['P01']);
    const buy = tradeSuggestions(g.s, 'p1', g.d).find((x) => x.kind === 'buy')!;
    const cash = Math.ceil((D.ownables.P01.price * SUGGEST_BUY_RATE) / 10) * 10;
    expect(buy).toMatchObject({ to: 'p2', offer: { cash, properties: [] }, request: { properties: ['P01'] }, group: D.ownables.P01.group });
    g.setCash('p1', cash - 1);
    expect(tradeSuggestions(g.s, 'p1', g.d).some((x) => x.kind === 'buy')).toBe(false);
  });

  it("never suggests mortgaged land or a group where its owner has houses", () => {
    const g = G.create([null, null]).give('p1', ['P02']).give('p2', ['P01'], { mortgaged: true });
    expect(tradeSuggestions(g.s, 'p1', g.d)).toEqual([]);
    const h = G.create([null, null]).give('p1', ['P02']).give('p2', ['P01'], { level: 1 });
    expect(tradeSuggestions(h.s, 'p1', h.d)).toEqual([]);
  });
});

describe('chống spam đề nghị (config tradeLimits)', () => {
  const lim = D.config.tradeLimits!;
  const offer = (g: G, from: string, to: string) =>
    g.do({ type: 'proposeTrade', player: from, to, offer: { cash: 10 }, request: {} });

  it('one open offer per partner: the next waits for an answer', () => {
    const g = G.create([null, null, null]);
    offer(g, 'p1', 'p2');
    expect(whyCantPropose(g.s, 'p1', 'p2', g.d)).toBe('open');
    expect(() => offer(g, 'p1', 'p2')).toThrow(/last offer/);
    // Another partner is fine.
    offer(g, 'p1', 'p3');
  });

  it(`at most ${lim.perPartnerPerTurn} offers to the same partner in one turn, counting rejected ones; a new turn resets it`, () => {
    const g = G.create([null, null, null]);
    for (let i = 0; i < lim.perPartnerPerTurn; i++) {
      offer(g, 'p1', 'p2');
      g.do({ type: 'respondTrade', player: 'p2', tradeId: g.s.trades[0].id, accept: false });
    }
    expect(whyCantPropose(g.s, 'p1', 'p2', g.d)).toBe('tooMany');
    expect(() => offer(g, 'p1', 'p2')).toThrow(/Too many/);
    g.s.turn.number += 1;
    expect(whyCantPropose(g.s, 'p1', 'p2', g.d)).toBeNull();
  });

  it('a counter-offer is not stopped by the per-turn count', () => {
    const g = G.create([null, null]);
    g.s.tradeCounts = { turn: g.s.turn.number, counts: { 'p2>p1': lim.perPartnerPerTurn } };
    const first = tradeOf(offer(g, 'p1', 'p2'));
    g.do({ type: 'proposeTrade', player: 'p2', to: 'p1', offer: {}, request: { cash: 5 }, replaces: first.id });
    expect(g.s.trades).toEqual([expect.objectContaining({ from: 'p2' })]);
  });

  it('team games count a whole team as one side', () => {
    const d = baseCharacters(dataFor(undefined));
    const players = [0, 1, 0, 1].map((team, i) => ({ id: `p${i + 1}`, team }));
    const g = new G(createGame({ players, seed: 42 }, d).state, d);
    offer(g, 'p1', 'p2');
    expect(() => offer(g, 'p3', 'p4')).toThrow(/last offer/);
  });
});

