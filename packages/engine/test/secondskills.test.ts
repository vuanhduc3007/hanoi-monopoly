/** The second skill of C12, C18 and C22: each skill recharges on its own; what the three of them do. */
import { describe, expect, it } from 'vitest';
import { applyAction, botAction, closeOffer, createGame, rentQuoteOf, shuttleStopOf, type GameState } from '../src';
import { D, G, has, startTurn, testData } from './helpers';

const CH = D.characters;
const extra = (id: string) => CH[id].extraSkill!;
const n = (v: unknown) => v as number;
const pos = (id: string) => D.ownables[id].position;
const use = (g: G, skill: string, more: object = {}) => g.do({ type: 'useSkill', player: 'p1', skill, ...more });
const turns = (g: G, k: number) => {
  for (let i = 0; i < k; i++) startTurn(g, 'p1');
};

describe('a second skill', () => {
  it('the two recharge apart: using one leaves the other ready', () => {
    const g = G.create(['C18', null]);
    startTurn(g, 'p1');
    use(g, 'pk_live', { target: 'p2' });
    expect(g.p('p1').skillUsed).toBe(false);
    expect(g.p('p1').extra).toMatchObject({ skillUsed: true });
    expect(() => use(g, 'pk_live', { target: 'p2' })).toThrow();
    use(g, 'stream_fundraiser');
    expect(g.p('p1').skillUsed).toBe(true);
    const [fast, slow] = [n(extra('C18').cooldownRounds), n(CH.C18.skill.cooldownRounds)];
    expect(fast).toBeLessThan(slow);
    turns(g, fast);
    expect(g.p('p1')).toMatchObject({ skillUsed: true, extra: { skillUsed: false } });
    turns(g, slow - fast);
    expect(g.p('p1').skillUsed).toBe(false);
  });

  it('a card that readies skills readies both', () => {
    const card = Object.values(D.cards).find((c) => c.effect.type === 'skill_ready');
    if (!card) return expect(card).toBeTruthy();
    const g = G.create(['C18', null]);
    startTurn(g, 'p1');
    use(g, 'pk_live', { target: 'p2' });
    use(g, 'stream_fundraiser');
    g.draw('p1', card.id);
    expect(g.p('p1')).toMatchObject({ skillUsed: false, extra: { skillUsed: false } });
  });

  it('Song nhân vật: the second character brings its second skill along', () => {
    const d = testData();
    const g = new G(createGame({ players: [{ id: 'p1', character: 'C01', second: 'C18' }, { id: 'p2', character: 'C02', second: 'C04' }], seed: 5 }, d).state, d);
    startTurn(g, 'p1');
    use(g, 'pk_live', { target: 'p2' });
    expect(g.p('p1').second!.extra).toMatchObject({ skillUsed: true });
    expect(g.p('p1').second!.skillUsed).toBe(false);
  });
});

describe('C18 — PK trực tiếp', () => {
  const pk = (...dice: number[]) => {
    const g = G.create(['C18', null, null]);
    startTurn(g, 'p1');
    const before = [g.cash('p1'), g.cash('p2')];
    g.rig(...dice);
    const ev = use(g, 'pk_live', { target: 'p2' });
    return { g, ev, mine: g.cash('p1') - before[0], theirs: g.cash('p2') - before[1] };
  };
  const [stake, gift] = [n(extra('C18').stake), n(extra('C18').giftPerPoint)];

  it('the viewers pay for every point; whoever throws less pays the stake', () => {
    const won = pk(5, 4, 1, 2);
    expect(won.mine).toBe(9 * gift + stake);
    expect(won.theirs).toBe(-stake);
    expect(has(won.ev, 'pkRolled', { target: 'p2', won: true, gift: 9 * gift, stake })).toBe(true);
  });

  it('a tie goes to the streamer; a lost PK costs nothing and still pays the gifts', () => {
    expect(pk(3, 3, 4, 2).theirs).toBe(-stake);
    const lost = pk(1, 2, 6, 6);
    expect([lost.mine, lost.theirs]).toEqual([3 * gift, 0]);
  });

  it('not against himself, a teammate, or in somebody else’s turn; the dice do not move anybody', () => {
    const g = G.create(['C18', null]);
    startTurn(g, 'p1');
    expect(() => use(g, 'pk_live', { target: 'p1' })).toThrow();
    const at = g.p('p1').position;
    use(g, 'pk_live', { target: 'p2' });
    expect([g.p('p1').position, g.s.turn.phase]).toEqual([at, 'roll']);
    startTurn(g, 'p2');
    expect(() => use(g, 'stream_fundraiser')).toThrow();
  });
});

describe('C12 — Lập biên bản', () => {
  const setup = () => {
    const g = G.create(['C12', null, null]).give('p2', ['P05', 'P06'], { level: 0 }).give('p2', ['P07'], { level: 2 }).give('p1', ['P01']);
    startTurn(g, 'p1');
    return g;
  };
  const sk = extra('C12');

  it('the owner pays a fine that grows with the houses, and the tile earns nothing until his next turn', () => {
    const g = setup();
    const fine = n(sk.fine) + 2 * n(sk.perLevel);
    expect(closeOffer(g.s, 'p1', 'P07', g.d)).toEqual({ block: null, fine });
    const before = [g.cash('p1'), g.cash('p2')];
    use(g, 'close_tile', { propertyId: 'P07' });
    expect([g.cash('p1') - before[0], g.cash('p2') - before[1]]).toEqual([fine, -fine]);
    expect(rentQuoteOf(g.s, 'p3', 'P07', 7, g.d)).toMatchObject({ amount: 0, note: 'closed' });
    expect(rentQuoteOf(g.s, 'p3', 'P05', 7, g.d).amount).toBeGreaterThan(0);
    const third = g.cash('p3');
    g.setCurrent('p3').at('p3', pos('P07') - 3).roll('p3', 1, 2);
    expect(g.cash('p3')).toBe(third);
    startTurn(g, 'p1');
    expect(rentQuoteOf(g.s, 'p3', 'P07', 7, g.d).amount).toBeGreaterThan(0);
  });

  it('not on his own, unowned or mortgaged land', () => {
    const g = setup();
    g.s.ownables.P05.mortgaged = true;
    for (const id of ['P01', 'P20', 'P05']) {
      expect(closeOffer(g.s, 'p1', id, g.d).block).not.toBeNull();
      expect(() => use(g, 'close_tile', { propertyId: id })).toThrow();
    }
    expect(g.p('p1').extra?.skillUsed).toBeFalsy();
  });
});

describe('C22 — Đi xích lô', () => {
  const sk = extra('C22');
  const steps = n(sk.maxSteps);
  const from = (at: number) => {
    const g = G.create(['C22', null]);
    startTurn(g, 'p1');
    return g.at('p1', at);
  };

  it('instead of the roll: to a tile ahead, paid by the tile; then the tile counts as after a roll', () => {
    const g = from(pos('P05') - 2);
    const before = g.cash('p1');
    use(g, 'stroll', { position: pos('P05') });
    expect(g.p('p1').position).toBe(pos('P05'));
    expect(before - g.cash('p1')).toBe(2 * n(sk.farePerStep));
    expect(g.s.pending).toMatchObject({ type: 'buy', propertyId: 'P05' });
    g.do({ type: 'declineBuy', player: 'p1' });
    expect(() => g.do({ type: 'roll', player: 'p1' })).toThrow();
  });

  it('no further than its reach, not backwards, not without the fare, not from jail or after the roll', () => {
    const g = from(10 + 5);
    expect(() => use(g, 'stroll', { position: 15 + steps + 1 })).toThrow(/far/);
    expect(() => use(g, 'stroll', { position: 14 })).toThrow(/far/);
    g.setCash('p1', 2 * n(sk.farePerStep) - 1);
    expect(() => use(g, 'stroll', { position: 17 })).toThrow(/fare/);
    g.setCash('p1', 1000);
    g.p('p1').inJail = true;
    expect(() => use(g, 'stroll', { position: 17 })).toThrow();
    g.p('p1').inJail = false;
    g.s.turn.phase = 'end';
    expect(() => use(g, 'stroll', { position: 17 })).toThrow();
  });

  it('passing the start pays the salary, raised as usual', () => {
    const g = from(D.board.length - 1);
    const before = g.cash('p1');
    use(g, 'stroll', { position: 1 });
    expect(g.cash('p1')).toBe(before - 2 * n(sk.farePerStep) + D.economy.goSalary);
  });
});

describe('C20 — Nghịch chuyển quang âm in team games: one wallet', () => {
  const teams = (...chars: (string | null)[]) =>
    new G(createGame({ players: chars.map((character, i) => ({ id: `p${i + 1}`, character, team: i % 2 })), seed: 42 }, D).state, D);
  const solarHost = Object.values(CH).find((c) => [c.skill, c.extraSkill].some((k) => k?.type === 'solar_panel'))!.id;

  it('rent shared with a teammate’s solar panel: both teams get back exactly what they had', () => {
    const g = teams('C20', null, solarHost, null).give('p2', ['P07'], { level: 2 });
    g.s.ownables.P07.solar = 'p3';
    g.at('p1', pos('P07') - 3);
    startTurn(g, 'p1');
    const before = [g.cash('p1'), g.cash('p2')];
    const ev = g.roll('p1', 1, 2);
    expect(has(ev, 'payment', { from: 'p2', reason: 'solar' })).toBe(true);
    expect(g.cash('p1')).toBeLessThan(before[0]);
    use(g, 'rewind');
    expect([g.cash('p1'), g.cash('p3'), g.cash('p2'), g.cash('p4')]).toEqual([before[0], before[0], before[1], before[1]]);
  });

  it.each([['sells', 'p3', 'p2'], ['buys', 'p2', 'p3']])('a teammate %s a jail card during his turn: no rewind, as after his own trade', (_, seller, buyer) => {
    const g = teams('C20', null, null, null);
    const card = Object.values(D.cards).find((c) => c.effect.type === 'jail_free_card')!.id;
    g.p(seller).jailCards.push(card);
    startTurn(g, 'p1');
    g.do({ type: 'proposeTrade', player: seller, to: buyer, offer: { cash: 0, properties: [], jailCards: [card] }, request: { cash: 200, properties: [], jailCards: [] } });
    g.do({ type: 'respondTrade', player: buyer, tradeId: g.s.trades[0].id, accept: true });
    g.s.turn.phase = 'end';
    const cash = [g.cash('p1'), g.cash('p2')];
    expect(() => use(g, 'rewind')).toThrow('Too much changed');
    expect([g.cash('p1'), g.cash('p2')]).toEqual(cash);
  });
});

describe('shuttleStopOf', () => {
  it('names the airport exactly when a ride that stops there is flown to it, and changes nothing', () => {
    const airport = pos('T04');
    const g = G.create(['C22', 'C30']).give('p2', ['T04']);
    startTurn(g, 'p1');
    g.at('p1', airport - 3).setCash('p1', 1000);
    const before = JSON.stringify(g.s);
    const said = [2, 1, 0, -1].map((k) => shuttleStopOf(g.s, 'p1', airport - k, g.d));
    expect(said).toEqual([null, airport, null, airport]);
    expect(shuttleStopOf(g.s, 'p2', airport - 1, g.d)).toBeNull();
    expect(JSON.stringify(g.s)).toBe(before);
    expect(has(use(g, 'stroll', { position: airport - 1 }), 'shuttled', { from: airport - 1, to: airport })).toBe(true);
  });
});

describe('bots use the second skills', () => {
  it.each([['C12', 'close_tile'], ['C18', 'pk_live'], ['C22', 'stroll']])('%s: %s, in whole games, always as the rules allow', (id, skill) => {
    let used = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let s: GameState = createGame({ players: [id, 'C01', 'C02'].map((character, i) => ({ id: `p${i + 1}`, character })), seed }).state;
      for (let i = 0; i < 2500 && s.status === 'playing'; i++) {
        const r = applyAction(s, botAction(s)!);
        s = r.state;
        used += r.events.filter((e) => e.type === 'skillUsed' && e.skill === skill).length;
      }
    }
    expect(used).toBeGreaterThan(5);
  });
});
