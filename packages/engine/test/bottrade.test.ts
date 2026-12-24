import { describe, expect, it } from 'vitest';
import { askingPrice, botActionFor, tradeSuggestions, type Action, type Trade } from '../src';
import { G } from './helpers';

const offer = (from: string, to: string, give: Partial<Trade['offer']>, get: Partial<Trade['request']>): Trade => ({
  id: 'TR1',
  from,
  to,
  offer: { cash: 0, properties: [], jailCards: [], ...give },
  request: { cash: 0, properties: [], jailCards: [], ...get },
  unmortgage: [],
});

/** p1 is a person, p2 and p3 computers. */
const table = () => G.create([null, null, null]);
const PEOPLE = { people: ['p1'] };

describe('computers trade with people by price', () => {
  it('sells the last tile of a group only well above its list price', () => {
    const g = table().give('p1', ['P09', 'P10']).give('p2', ['P11']);
    const ask = askingPrice(g.s, 'p2', 'p1', { properties: [] }, { properties: ['P11'] }, g.d)!;
    const price = g.d.ownables.P11.price;
    // About three times the price: the buyer's set is worth far more than the tile.
    expect(ask / price).toBeGreaterThan(2.4);
    expect(ask / price).toBeLessThan(3.4);
    g.s.trades = [offer('p1', 'p2', { cash: ask }, { properties: ['P11'] })];
    expect(botActionFor(g.s, 'p2', g.d, PEOPLE)).toMatchObject({ type: 'respondTrade', accept: true });
  });

  it('answers a cheap offer once with its own price, then says no', () => {
    const g = table().give('p1', ['P09', 'P10']).give('p2', ['P11']);
    g.s.trades = [offer('p1', 'p2', { cash: 200 }, { properties: ['P11'] })];
    const a = botActionFor(g.s, 'p2', g.d, PEOPLE) as Extract<Action, { type: 'proposeTrade' }>;
    expect(a).toMatchObject({ type: 'proposeTrade', to: 'p1', replaces: 'TR1', offer: { properties: ['P11'] } });
    const ask = askingPrice(g.s, 'p2', 'p1', { properties: [] }, { properties: ['P11'] }, g.d)!;
    expect(a.request.cash).toBe(ask);
    g.do(a);
    expect(g.s.trades).toHaveLength(1);
    // The person counters again the same round: no more haggling.
    g.do({ type: 'proposeTrade', player: 'p1', to: 'p2', offer: { cash: 250 }, request: { properties: ['P11'] }, replaces: g.s.trades[0].id });
    expect(botActionFor(g.s, 'p2', g.d, PEOPLE)).toMatchObject({ type: 'respondTrade', accept: false, reason: 'price' });
  });

  it('a fair swap that completes a group for both still costs the person something', () => {
    const g = table().give('p1', ['P09', 'P10', 'P04']).give('p2', ['P11', 'P03', 'P05']);
    const t = offer('p1', 'p2', { properties: ['P04'] }, { properties: ['P11'] });
    expect(askingPrice(g.s, 'p2', 'p1', t.offer, t.request, g.d)).toBeGreaterThan(0);
    const sg = tradeSuggestions(g.s, 'p1', g.d, 5, ['p2']).find((x) => x.kind === 'swap')!;
    expect(sg.offer.cash).toBe(askingPrice(g.s, 'p2', 'p1', sg.offer, { properties: sg.request.properties }, g.d));
  });

  it('takes nothing from a person far ahead, unless it completes its own group', () => {
    const g = table().give('p1', ['P21', 'P22', 'P09', 'P10']).give('p2', ['P11']).setCash('p1', 6000);
    expect(askingPrice(g.s, 'p2', 'p1', { cash: 5000 }, { properties: ['P11'] }, g.d)).toBeNull();
    g.s.trades = [offer('p1', 'p2', { cash: 5000 }, { properties: ['P11'] })];
    expect(botActionFor(g.s, 'p2', g.d, PEOPLE)).toMatchObject({ accept: false, reason: 'leader' });
  });

  it('standing in for an absent person it trades nothing away', () => {
    const g = table().give('p1', ['P21']).give('p2', ['P22']);
    g.s.trades = [offer('p2', 'p1', { cash: 1 }, { properties: ['P21'] })];
    expect(botActionFor(g.s, 'p1', g.d, { standIn: true })).toMatchObject({ type: 'respondTrade', accept: false, reason: 'away' });
  });

  it('other computers still trade among themselves as before', () => {
    const g = table().give('p3', ['P09', 'P10']).give('p2', ['P11']);
    g.s.trades = [offer('p3', 'p2', { cash: 1 }, { properties: ['P11'] })];
    // Not a group of its own: no.
    expect(botActionFor(g.s, 'p2', g.d, PEOPLE)).toMatchObject({ accept: false });
  });
});

describe('computers bring people offers', () => {
  const endOf = (g: G, id: string) => {
    g.setCurrent(id);
    g.s.turn.phase = 'end';
    g.s.turn.round = 5;
  };

  it('offers a person a deal good for both, not every round', () => {
    const g = table().give('p1', ['P03', 'P12']).give('p2', ['P04', 'P13']).setCash('p1', 1500).setCash('p2', 1500);
    endOf(g, 'p2');
    const a = botActionFor(g.s, 'p2', g.d, PEOPLE) as Extract<Action, { type: 'proposeTrade' }>;
    expect(a).toMatchObject({ type: 'proposeTrade', to: 'p1' });
    g.do(a);
    // The same pair waits several rounds; the table waits too.
    g.s.trades = [];
    g.s.turn.offeredTo = [];
    g.s.tradeCounts = undefined;
    g.s.turn.round = 6;
    expect(botActionFor(g.s, 'p2', g.d, PEOPLE)?.type).not.toBe('proposeTrade');
    g.setCurrent('p3');
    g.s.turn.phase = 'end';
    g.give('p3', ['P05']);
    expect(botActionFor(g.s, 'p3', g.d, PEOPLE)?.type).not.toBe('proposeTrade');
  });

  it('brings nothing in the first rounds, nor to a stand-in seat, nor to other computers', () => {
    const g = table().give('p1', ['P03', 'P12']).give('p2', ['P04', 'P13']);
    endOf(g, 'p2');
    g.s.turn.round = 1;
    expect(botActionFor(g.s, 'p2', g.d, PEOPLE)?.type).not.toBe('proposeTrade');
    g.s.turn.round = 5;
    expect(botActionFor(g.s, 'p2', g.d, { standIn: true, people: ['p1'] })?.type).not.toBe('proposeTrade');
    expect(botActionFor(g.s, 'p2', g.d, { people: [] })?.type).not.toBe('proposeTrade');
  });
});

describe('ĐỦ BỘ and the last rent', () => {
  it('says when a side completes a group, once', () => {
    const g = table().give('p1', ['P01']).setCash('p1', 1500);
    g.s.pending = { type: 'buy', player: 'p1', propertyId: 'P02', price: 60 };
    const ev = g.do({ type: 'buy', player: 'p1' });
    expect(ev).toContainEqual({ type: 'groupCompleted', player: 'p1', group: 'brown' });
    expect(g.do({ type: 'mortgage', player: 'p1', propertyId: 'P01' }).some((e) => e.type === 'groupCompleted')).toBe(false);
  });

  it('a rent that bankrupts says which tile it was', () => {
    const g = table().give('p2', ['P21']).setCash('p1', 10);
    g.s.ownables.P21.level = 5;
    g.at('p1', 30);
    const ev = g.roll('p1', 3, 4);
    const bust = ev.find((e) => e.type === 'bankrupt') ?? g.do({ type: 'declareBankruptcy', player: 'p1' }).find((e) => e.type === 'bankrupt');
    expect(bust).toMatchObject({ player: 'p1', kind: 'rent', reason: 'P21' });
  });
});
