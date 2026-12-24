/**
 * Cán bộ thuế reworked (C19) and C31–C35: idle land, đi bão, vía, quán trà đá, the market, the
 * vehicles. Numbers come from characters.json so balancing never breaks the tests.
 */
import { describe, expect, it } from 'vitest';
import {
  beingSold,
  characterFor,
  defaultData,
  botAction,
  botActionFor,
  createGame,
  forecloseOffer,
  garageOf,
  idleTaxOf,
  marketChoicesOf,
  paradePreview,
  RuleError,
  speculationOf,
  stallOf,
  vehicleReach,
  whyCantMarket,
  whyCantRewind,
  type GameEvent,
} from '../src';
import { D, G, has, startTurn, withCharacter } from './helpers';

const num = (v: unknown) => v as number;
const trait = (id: string, type: string) => [...D.characters[id].passives, ...D.characters[id].drawbacks].find((t) => t.type === type)!;
const skill = (id: string) => D.characters[id].skill;
const price = (id: string) => D.ownables[id].price;
const SALARY = D.economy.goSalary;
const offer = (g: G, from: string, to: string, gives: { cash: number; properties: string[] }, takes: { cash: number; properties: string[] }) =>
  g.do({ type: 'proposeTrade', player: from, to, offer: gives, request: takes });
const swept = (ev: GameEvent[]) => ev.find((e) => e.type === 'skillUsed' && e.skill === 'parade')!.swept;

describe('C19 Cán bộ thuế: idle_tax', () => {
  const t = trait('C19', 'idle_tax');
  const rate = num(t.rate);
  /** Red (P12–P14) is sold to three players: idle land. */
  const idle = () => G.create(['C19', null, null]).give('p1', ['P12']).give('p2', ['P13']).give('p3', ['P14']);
  const pass = (g: G, id: string) => g.setCurrent(id).at(id, 38).roll(id, 1, 2);

  it('each pass through the start stamps the tile and costs more, up to the last stamp', () => {
    const g = idle();
    for (let n = 1; n <= num(t.maxStamps) + 1; n++) {
      const stamps = Math.min(n, num(t.maxStamps));
      const [c1, c2] = [g.cash('p1'), g.cash('p2')];
      const share = (x: number) => Math.ceil(x * num(t.share));
      const due = Math.min(SALARY, Math.ceil(price('P13') * rate * stamps));
      expect(idleTaxOf(g.s, 'p2', g.d)).toEqual({ tiles: [{ id: 'P13', stamps, amount: Math.ceil(price('P13') * rate * stamps) }], amount: due, rising: stamps < num(t.maxStamps) });
      const ev = pass(g, 'p2'); // on P01, for sale
      expect(has(ev, 'payment', { from: 'p2', reason: 'idleTax', amount: due })).toBe(true);
      expect(g.s.ownables.P13.stamps).toBe(stamps);
      expect(has(ev, 'gain', { player: 'p1', reason: 'idleShare', amount: share(due) })).toBe(true);
      expect([g.cash('p1') - c1, g.cash('p2') - c2]).toEqual([share(due), SALARY - due]);
      g.s.pending = null;
      g.s.queue = [];
    }
  });

  it('he pays for his own idle land too and earns nothing from it', () => {
    const g = idle();
    const ev = pass(g, 'p1');
    expect(has(ev, 'payment', { from: 'p1', reason: 'idleTax' })).toBe(true);
    expect(has(ev, 'gain', { reason: 'idleShare' })).toBe(false);
  });

  it('never more than the salary, whatever is owned', () => {
    const g = G.create(['C19', null]).give('p1', ['P12', 'P15', 'P18', 'P21']).give('p2', ['P13', 'P14', 'P16', 'P17', 'P19', 'P20', 'P22']);
    for (const id of ['P13', 'P14', 'P16', 'P17', 'P19', 'P20', 'P22']) g.s.ownables[id].stamps = 2;
    expect(idleTaxOf(g.s, 'p2', g.d)!.amount).toBe(SALARY);
    g.setCash('p2', 0);
    const ev = pass(g, 'p2');
    expect(has(ev, 'payment', { reason: 'idleTax', amount: SALARY })).toBe(true);
    expect(g.s.pending?.type).not.toBe('liquidation');
  });

  it('not idle: a group with a tile unsold, a group held whole; nothing without him', () => {
    const g = G.create(['C19', null, null]).give('p2', ['P13']).give('p3', ['P14']);
    expect(idleTaxOf(g.s, 'p2', g.d)!.tiles).toEqual([]);
    const whole = G.create(['C19', null]).give('p2', ['P12', 'P13', 'P14']);
    expect(idleTaxOf(whole.s, 'p2', whole.d)!.tiles).toEqual([]);
    const without = G.create([null, null]).give('p1', ['P12']).give('p2', ['P13', 'P14']);
    expect(idleTaxOf(without.s, 'p2', without.d)).toBeNull();
    expect(has(pass(without, 'p2'), 'idleTaxed')).toBe(false);
  });

  it('stamps go along with a trade, and are gone when it completes the group or he leaves', () => {
    const g = idle();
    g.s.ownables.P13.stamps = 2;
    g.setCurrent('p2');
    offer(g, 'p2', 'p3', { cash: 0, properties: ['P13'] }, { cash: 100, properties: [] });
    g.do({ type: 'respondTrade', player: 'p3', tradeId: g.s.trades[0].id, accept: true });
    expect(g.owner('P13')).toBe('p3');
    expect(g.s.ownables.P13.stamps).toBe(2);
    offer(g, 'p2', 'p3', { cash: 10, properties: [] }, { cash: 0, properties: ['P13'] });
    g.do({ type: 'respondTrade', player: 'p3', tradeId: g.s.trades[0].id, accept: true });
    g.do({ type: 'surrender', player: 'p1' });
    expect(g.s.ownables.P13.stamps).toBeUndefined();
  });

  it('takes the place of the tax on hoarding during Sốt đất', () => {
    const at = (character: string | null) => {
      const g = G.create([character, null]).give('p2', ['P01', 'P02', 'P13', 'P14']).give('p1', ['P12']);
      g.s.turn.round = 60;
      return speculationOf(g.s, 'p2', g.d).amount;
    };
    expect(at(null)).toBeGreaterThan(0);
    expect(at('C19')).toBe(0);
  });

  it('a turn that is turned back takes the stamp off again', () => {
    const g = G.create(['C20', 'C19', null]).give('p1', ['P12']).give('p2', ['P13']).give('p3', ['P14', 'P01', 'P02']);
    g.at('p1', 38);
    startTurn(g, 'p1');
    const [c0, officer] = [g.cash('p1'), g.cash('p2')];
    g.roll('p1', 1, 2); // passes the start, rent on P01
    expect(g.s.ownables.P12.stamps).toBe(1);
    g.s.turn.phase = 'end';
    expect(whyCantRewind(g.s, 'p1', g.d)).toBeNull();
    g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' });
    expect(g.s.ownables.P12.stamps).toBeUndefined();
    // The officer's share of a tax that was never paid goes back too.
    expect([g.cash('p1'), g.cash('p2')]).toEqual([c0, officer]);
  });

  it('it is a tax like any other: Lên sóng catches it, Con bạc may bet on it', () => {
    const g = G.create(['C18', 'C19', null]).give('p1', ['P12']).give('p2', ['P13']).give('p3', ['P14']);
    startTurn(g, 'p1');
    g.do({ type: 'useSkill', player: 'p1' });
    const ev = pass(g, 'p3');
    expect(has(ev, 'payment', { from: 'p3', reason: 'idleTax', stream: true })).toBe(true);
    const h = G.create(['C09', 'C19', null]).give('p1', ['P12', 'P16', 'P19']).give('p2', ['P13', 'P17', 'P20']).give('p3', ['P14', 'P15', 'P18']);
    for (const id of ['P12', 'P16', 'P19']) h.s.ownables[id].stamps = 2;
    pass(h, 'p1');
    expect(h.s.pending).toMatchObject({ type: 'gamble', player: 'p1', task: { reason: 'idleTax' } });
  });
});

describe('C19 Cán bộ thuế: foreclose', () => {
  const sk = skill('C19');
  const full = num(trait('C19', 'idle_tax').maxStamps);
  const game = (stamps = full) => {
    const g = G.create(['C19', null, null]).give('p1', ['P12', 'P14']).give('p2', ['P13']).setCurrent('p1');
    g.s.ownables.P13.stamps = stamps;
    return g;
  };
  const use = { type: 'useSkill', player: 'p1', propertyId: 'P13' } as const;
  const floor = Math.ceil((price('P13') * num(sk.floorRate)) / 10) * 10;

  it('auctions a tile with every stamp from the floor up, the owner aside; the money is the owner’s', () => {
    const g = game();
    expect(forecloseOffer(g.s, 'p1', 'P13', g.d)).toEqual({ block: null, floor });
    g.do(use);
    expect(g.s.pending).toMatchObject({ type: 'auction', propertyId: 'P13', seller: 'p2', floor, eligible: ['p1', 'p3'] });
    expect(() => g.do({ type: 'bid', player: 'p2', amount: floor })).toThrow(RuleError);
    expect(() => g.do({ type: 'bid', player: 'p1', amount: floor - 10 })).toThrow(RuleError);
    const [c1, c2] = [g.cash('p1'), g.cash('p2')];
    g.do({ type: 'bid', player: 'p1', amount: floor });
    g.do({ type: 'timeout' });
    expect(g.owner('P13')).toBe('p1');
    expect([g.cash('p1'), g.cash('p2')]).toEqual([c1 - floor, c2 + floor]);
    expect(g.s.ownables.P13.stamps).toBeUndefined();
  });

  it('nobody bids: it stays where it is, stamps and all', () => {
    const g = game();
    g.do(use);
    g.do({ type: 'timeout' });
    expect(g.owner('P13')).toBe('p2');
    expect(g.s.ownables.P13.stamps).toBe(full);
  });

  it('a mortgaged tile: the bank’s loan first, and the winner gets it free of it', () => {
    const g = game();
    g.s.ownables.P13.mortgaged = true;
    g.do(use);
    const c2 = g.cash('p2');
    g.do({ type: 'bid', player: 'p1', amount: floor });
    g.do({ type: 'timeout' });
    expect(g.s.ownables.P13).toMatchObject({ owner: 'p1', mortgaged: false });
    expect(g.cash('p2')).toBeGreaterThan(c2);
    expect(g.cash('p2')).toBeLessThan(c2 + floor);
  });

  it('refused: too few stamps, his own tile, a group no longer idle', () => {
    expect(() => game(full - 1).do(use)).toThrow(/stamps/);
    expect(() => game().do({ ...use, propertyId: 'P12' })).toThrow(/notOpponent/);
    const g = game();
    g.s.ownables.P14.owner = null;
    expect(() => g.do(use)).toThrow(/notIdle/);
  });

  it('the tile cannot be traded away under the hammer', () => {
    const g = game();
    offer(g, 'p2', 'p3', { cash: 0, properties: ['P13'] }, { cash: 0, properties: [] });
    const { id } = g.s.trades[0];
    g.do(use);
    expect(() => g.do({ type: 'respondTrade', player: 'p3', tradeId: id, accept: true } as never)).toThrow(RuleError);
  });

  it('nor may a trade complete its group meanwhile: the set would be broken up at once', () => {
    const g = game().give('p3', ['P12', 'P14']);
    offer(g, 'p3', 'p2', { cash: 0, properties: ['P12', 'P14'] }, { cash: 0, properties: [] });
    const { id } = g.s.trades[0];
    g.do(use);
    expect(beingSold(g.s, 'P14', g.d)).toBe(true);
    expect(beingSold(g.s, 'P01', g.d)).toBe(false);
    expect(() => g.do({ type: 'respondTrade', player: 'p2', tradeId: id, accept: true } as never)).toThrow(RuleError);
  });

  it('the bot forecloses on the tile that completes its group and bids for it', () => {
    const g = game();
    g.s.players[0].cash = 2000;
    const a = botAction(g.s, g.d)!;
    expect(a).toMatchObject({ type: 'useSkill', propertyId: 'P13' });
    g.do(a);
    expect(botActionFor(g.s, 'p1', g.d)).toMatchObject({ type: 'bid', player: 'p1' });
    expect(botActionFor(g.s, 'p3', g.d)).not.toMatchObject({ type: 'bid' });
  });
});

describe('C31 Trưởng đoàn đi bão: parade', () => {
  /** A 2-player game with Đi bão's own numbers for that table. */
  const two31 = () => G.createWith(withCharacter('C31', { byTableSize: defaultData.characters.C31.byTableSize }), ['C31', null]);
  const perHead = num(skill('C31').perHead);
  const use = { type: 'useSkill', player: 'p1' } as const;

  it('sweeps along everybody on the way, and so much a head comes from the bank; he stays', () => {
    const g = G.create(['C31', null, null, null]).setCurrent('p1').at('p1', 16).at('p2', 16).at('p3', 18).at('p4', 22).rig(4);
    const c = g.cash('p1');
    const ev = g.do(use);
    expect(swept(ev)).toEqual(['p2', 'p3']);
    expect(g.s.players.map((p) => p.position)).toEqual([16, 20, 20, 22]);
    expect(g.cash('p1')).toBe(c + 2 * perHead);
    expect(g.s.pending).toBeNull(); // the park does nothing to them
    expect(paradePreview(G.create(['C31', null, null]).setCurrent('p1').at('p1', 0).at('p2', 3).at('p3', 20).s, 'p1', g.d).map((x) => x.swept.length)).toEqual([0, 0, 0, 1, 1, 1]);
  });

  it('safe: on land of their own, and in jail', () => {
    const g = G.create(['C31', null, null]).setCurrent('p1').at('p1', 9).give('p2', ['P06']).at('p2', 11).at('p3', 10).rig(5);
    g.p('p3').inJail = true;
    expect(swept(g.do(use))).toEqual([]);
  });

  it('on his own land they pay the rent; on anybody else’s nothing', () => {
    const g = G.create(['C31', null, null]).give('p1', ['P13']).setCurrent('p1').at('p1', 20).at('p2', 21).rig(3);
    const c = g.cash('p2');
    g.do(use);
    expect(g.cash('p2')).toBe(c - D.ownables.P13.rent!.base);
    const h = G.create(['C31', null, null]).give('p3', ['P13']).setCurrent('p1').at('p1', 20).at('p2', 21).rig(3);
    h.do(use);
    expect(h.cash('p2')).toBe(c);
  });

  it('ends at the start: they get their salary', () => {
    const g = G.create(['C31', null, null]).setCurrent('p1').at('p1', 37).at('p2', 38).at('p3', 20).rig(6);
    const c = g.cash('p2');
    g.do(use);
    expect(g.p('p2').position).toBe(0);
    expect(g.cash('p2')).toBe(c + SALARY);
  });

  it('two players: two dice, so the parade reaches 2–12 tiles, and more a head', () => {
    const two = characterFor(defaultData, 'C31', 2).skill;
    expect(num(two.dice)).toBe(2);
    expect(num(two.perHead)).toBeGreaterThan(perHead);
    expect(characterFor(defaultData, 'C31', 3).skill.dice ?? 1).toBe(1);
    const g = two31().setCurrent('p1').at('p1', 10).at('p2', 18).rig(4, 5);
    const c = g.cash('p1');
    const ev = g.do(use);
    expect(ev.find((e) => e.type === 'skillUsed' && e.skill === 'parade')).toMatchObject({ die: 9, position: 19, swept: ['p2'] });
    expect(g.p('p2').position).toBe(19);
    expect(g.cash('p1')).toBe(c + num(two.perHead));
    // Every total two dice can show, nobody swept from 2 up to 8, then p2 (8 ahead) on.
    const preview = paradePreview(two31().setCurrent('p1').at('p1', 10).at('p2', 18).s, 'p1', g.d);
    expect(preview.map((x) => x.die)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(preview.map((x) => x.swept.length)).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  });

  it('the bot weighs two dice by how often each total comes up', () => {
    // p2 just within the longest rolls (11 ahead: 12 only, 1 way in 36): not worth using it.
    const far = two31().setCurrent('p1').at('p1', 10).at('p2', 21);
    startTurn(far, 'p1');
    expect(botActionFor(far.s, 'p1', far.d)).not.toMatchObject({ type: 'useSkill' });
    // 3 ahead: every total from 4 sweeps him (33 ways in 36).
    const near = two31().setCurrent('p1').at('p1', 10).at('p2', 13);
    startTurn(near, 'p1');
    expect(botActionFor(near.s, 'p1', near.d)).toMatchObject({ type: 'useSkill', player: 'p1' });
  });

  it('not from jail', () => {
    const g = G.create(['C31', null]).setCurrent('p1').at('p1', 10);
    g.p('p1').inJail = true;
    expect(() => g.do(use)).toThrow(/jail/);
  });
});

describe('C32 Thánh Nhọ', () => {
  const luck = trait('C32', 'bad_luck');
  const sk = skill('C32');

  it('bad_luck: a fine another player collects is one too', () => {
    const g = G.create(['C12', 'C32']).give('p2', ['P13']).setCurrent('p1');
    startTurn(g, 'p1');
    g.do({ type: 'useSkill', player: 'p1', skill: 'close_tile', propertyId: 'P13' });
    expect(g.p('p2').luck).toBe(1);
  });

  it('bad_luck: rent, tax and arrest each bring a vía, small change does not, up to the most', () => {
    const g = G.create(['C32', null]).give('p2', ['P22', 'P01']);
    g.setCurrent('p1').at('p1', 36).roll('p1', 1, 2);
    expect(g.p('p1').luck).toBe(1);
    g.setCurrent('p1').at('p1', 1).roll('p1', 1, 2); // TAX1
    expect(g.p('p1').luck).toBe(2);
    g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2); // P01: rent 2
    expect(g.p('p1').luck).toBe(2);
    g.setCurrent('p1').at('p1', 27).roll('p1', 1, 2);
    expect(g.p('p1')).toMatchObject({ inJail: true, luck: 3 });
    g.p('p1').inJail = false;
    g.p('p1').luck = num(luck.max);
    g.setCurrent('p1').at('p1', 1).roll('p1', 1, 2);
    expect(g.p('p1').luck).toBe(luck.max);
  });

  it('burn_luck: money for each, and dearer rents until his next turn, hotels aside', () => {
    const g = G.create(['C32', null]).give('p1', ['P22']).give('p1', ['P02'], { level: 5 }).setCurrent('p1');
    expect(() => g.do({ type: 'useSkill', player: 'p1' })).toThrow(/No bad luck/);
    g.p('p1').luck = 3;
    const c = g.cash('p1');
    g.do({ type: 'useSkill', player: 'p1' });
    expect(g.cash('p1')).toBe(c + 3 * num(sk.cash));
    expect(g.p('p1').luck).toBeUndefined();
    const c2 = g.cash('p2');
    g.setCurrent('p2').at('p2', 36).roll('p2', 1, 2);
    expect(c2 - g.cash('p2')).toBe(Math.ceil(D.ownables.P22.rent!.base * (1 + 3 * num(sk.rentRate)) - 1e-9));
    const c3 = g.cash('p2');
    g.setCurrent('p2').at('p2', 0).roll('p2', 1, 2);
    expect(c3 - g.cash('p2')).toBe(D.ownables.P02.rent!.hotel);
    startTurn(g, 'p1');
    expect(g.s.activeEffects).toEqual([]);
  });
});

describe('C33 Bà trà đá', () => {
  const t = trait('C33', 'tea_stall');
  const home = D.board.findIndex((x) => x.ref === t.startTile);

  it('tea_stall: an opponent who stops near it has a glass, she is paid for it', () => {
    const g = G.create(['C33', null]);
    expect(g.p('p1').stall).toEqual({ position: home, chairs: 1, guests: 0 }); // her first turn has begun
    const [c1, c2] = [g.cash('p1'), g.cash('p2')];
    const takes = stallOf(g.s, 'p1', g.d)!.takes;
    expect(takes).toBe(num(t.pay) + num(t.perChair));
    g.setCurrent('p2').at('p2', home - 3).roll('p2', 1, 2);
    expect([g.cash('p1'), g.cash('p2')]).toEqual([c1 + takes, c2 + num(t.treat)]);
    g.setCurrent('p2').at('p2', home - 6 - num(t.reach)).roll('p2', 1, 4);
    expect(g.p('p1').stall!.guests).toBe(1);
    // She is no guest of her own.
    g.setCurrent('p1').at('p1', home - 3).roll('p1', 1, 2);
    expect(g.p('p1').stall!.guests).toBe(1);
  });

  it('only so many guests between two of her turns, and a chair more for each turn it stays', () => {
    const g = G.create(['C33', null]);
    g.p('p1').stall!.guests = num(t.maxGuests);
    const c1 = g.cash('p1');
    g.setCurrent('p2').at('p2', home - 3).roll('p2', 1, 2);
    expect(g.cash('p1')).toBe(c1);
    for (let i = 0; i < 6; i++) startTurn(g, 'p1');
    expect(g.p('p1').stall).toEqual({ position: home, chairs: num(t.maxChairs), guests: 0 });
  });

  it('tea_stall: a guest who turns time back was never there', () => {
    const g = G.create(['C20', 'C33', null]);
    g.at('p1', home - 7);
    startTurn(g, 'p1');
    const before = [g.cash('p1'), g.cash('p2')];
    g.roll('p1', 3, 4);
    expect(g.p('p2').stall!.guests).toBe(1);
    g.s.turn.phase = 'end';
    g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' });
    expect(g.p('p2').stall!.guests).toBe(0);
    expect([g.cash('p1'), g.cash('p2')]).toEqual(before);
  });

  it('move_stall: to any other tile, without the chairs', () => {
    const g = G.create(['C33', null]).setCurrent('p1');
    expect(() => g.do({ type: 'useSkill', player: 'p1', position: home })).toThrow(RuleError);
    g.do({ type: 'useSkill', player: 'p1', position: 3 });
    expect(g.p('p1').stall).toEqual({ position: 3, chairs: 0, guests: 0 });
  });

  it('Cảnh sát stopping right at it clears it until her next turn', () => {
    const g = G.create(['C33', 'C21']);
    const c1 = g.cash('p1');
    const ev = g.setCurrent('p2').at('p2', home - 3).roll('p2', 1, 2);
    expect(has(ev, 'stallCleared', { player: 'p2', host: 'p1' })).toBe(true);
    expect(g.cash('p1')).toBe(c1);
    expect(stallOf(g.s, 'p1', g.d)!.seats).toBe(0);
    startTurn(g, 'p1');
    expect(g.p('p1').stall).toEqual({ position: home, chairs: 0, guests: 0 });
  });
});

describe('C34 Bà trùm chợ', () => {
  const fee = num(trait('C34', 'stall_fee').amount);
  /** p1 (host) holds P12; p2 P13 and P01; p3 P14. */
  const game = () => G.create(['C34', null, null]).give('p1', ['P12']).give('p2', ['P13', 'P01']).give('p3', ['P14']).setCurrent('p1');
  const open = (g: G) => g.do({ type: 'useSkill', player: 'p1' });

  it('market: everybody sells a tile the next player picks, then they buy in turn', () => {
    const g = game();
    open(g);
    expect(g.s.pending).toMatchObject({
      type: 'marketPick',
      picks: [
        { seller: 'p1', chooser: 'p2', options: ['P12'] },
        { seller: 'p2', chooser: 'p3', options: ['P01', 'P13'] },
        { seller: 'p3', chooser: 'p1', options: ['P14'] },
      ],
    });
    const c = ['p1', 'p2', 'p3'].map((id) => g.cash(id));
    g.do({ type: 'marketPick', player: 'p3', seller: 'p2', propertyId: 'P13' });
    expect(() => g.do({ type: 'marketPick', player: 'p3', seller: 'p2', propertyId: 'P01' })).toThrow(RuleError);
    g.do({ type: 'marketPick', player: 'p1', seller: 'p3', propertyId: 'P14' });
    g.do({ type: 'marketPick', player: 'p2', seller: 'p1', propertyId: 'P12' });
    expect(['p1', 'p2', 'p3'].map((id, i) => g.cash(id) - c[i])).toEqual([price('P12'), price('P13'), price('P14')]);
    // The dearest seller first; nobody buys back his own.
    expect(g.s.pending).toMatchObject({ type: 'marketBuy', player: 'p3' });
    expect(marketChoicesOf(g.s, 'p3', g.d).sort()).toEqual(['P12', 'P13']);
    expect(() => g.do({ type: 'marketBuy', player: 'p3', propertyId: 'P14' })).toThrow(RuleError);
    const c1 = g.cash('p1');
    g.do({ type: 'marketBuy', player: 'p3', propertyId: 'P13' });
    expect(g.owner('P13')).toBe('p3');
    expect(g.cash('p1')).toBe(c1 + fee);
    // Both others sold one of 220: the seat order decides.
    expect(g.s.pending).toMatchObject({ type: 'marketBuy', player: 'p1' });
    g.do({ type: 'marketBuy', player: 'p1', propertyId: 'P14' });
    g.do({ type: 'marketBuy', player: 'p2', propertyId: null });
    expect(g.s.pending).toBeNull();
    expect([g.owner('P12'), g.owner('P14')]).toEqual([null, 'p1']); // unsold: the bank's again
  });

  it('time runs out: the dearest is picked, and nobody buys', () => {
    const g = game();
    open(g);
    g.do({ type: 'timeout' });
    expect(g.owner('P13')).toBeNull();
    expect(g.owner('P01')).toBe('p2');
    while (g.s.pending) g.do({ type: 'timeout' });
    expect(has(g.events, 'marketClosed')).toBe(true);
    expect(g.s.turn.phase).toBe('roll');
  });

  it('a mortgaged tile is sold: the bank’s loan comes off, and it is sold on without it', () => {
    const g = game();
    g.s.ownables.P14.mortgaged = true;
    open(g);
    const c3 = g.cash('p3');
    g.do({ type: 'timeout' });
    expect(g.cash('p3') - c3).toBeGreaterThan(0);
    expect(g.cash('p3') - c3).toBeLessThan(price('P14'));
    expect(g.s.ownables.P14.mortgaged).toBe(false);
  });

  it('no trade frees or fills a group while the tiles are being picked', () => {
    const g = G.create(['C34', null, null]).give('p1', ['P01']).give('p2', ['P02', 'P13']).give('p3', ['P14']).setCurrent('p1');
    g.do({ type: 'useSkill', player: 'p1' });
    g.do({ type: 'marketPick', player: 'p3', seller: 'p2', propertyId: 'P13' });
    // P02 was not picked, but with it p1 would hold all of brown and still have to sell P01.
    expect(() => offer(g, 'p1', 'p2', { cash: 200, properties: [] }, { cash: 0, properties: ['P02'] })).toThrow(RuleError);
  });

  it('whole groups and built ones stay out; with one side to sell there is no market', () => {
    const g = G.create(['C34', null]).give('p1', ['P12']).give('p2', ['P01', 'P02']).setCurrent('p1');
    expect(whyCantMarket(g.s, g.d)).toBe('sellers');
    expect(() => open(g)).toThrow(RuleError);
  });

  it('a seller who gives up meanwhile sells nothing, and his pick is made for him', () => {
    const g = game();
    open(g);
    g.do({ type: 'marketPick', player: 'p2', seller: 'p1', propertyId: 'P12' });
    g.do({ type: 'marketPick', player: 'p3', seller: 'p2', propertyId: 'P01' });
    g.do({ type: 'surrender', player: 'p3' });
    expect(g.s.pending?.type).not.toBe('marketPick');
    expect(g.owner('P01')).not.toBe('p2');
  });

  it('teams: nobody picks from or buys what their own side sold, and the wallet stays one', () => {
    const players = ['C34', null, null, null].map((character, i) => ({ id: `p${i + 1}`, character, team: i % 2 }));
    const g = new G(createGame({ players, seed: 4}, D).state, D);
    g.give('p1', ['P12']).give('p2', ['P13']).give('p3', ['P15']).give('p4', ['P16']).setCurrent('p1');
    open(g);
    const pend = g.s.pending as Extract<typeof g.s.pending, { type: 'marketPick' }>;
    for (const x of pend!.picks) expect(g.p(x.seller).team).not.toBe(g.p(x.chooser).team);
    g.do({ type: 'timeout' });
    while (g.s.pending?.type === 'marketBuy') {
      const buyer = g.s.pending.player;
      const [id] = marketChoicesOf(g.s, buyer, g.d);
      const from = g.s.pending.stall.find((x) => x.id === id)!.from;
      expect(g.p(from).team).not.toBe(g.p(buyer).team);
      g.do({ type: 'marketBuy', player: buyer, propertyId: id });
      expect(g.cash('p1')).toBe(g.cash('p3'));
      expect(g.cash('p2')).toBe(g.cash('p4'));
    }
  });

  it('bots see it through', () => {
    const g = game();
    open(g);
    for (let i = 0; i < 12 && g.s.pending; i++) g.do(botAction(g.s, g.d)!);
    expect(g.s.pending).toBeNull();
    // Each takes what goes with his own tile where he can.
    expect(has(g.events, 'marketBought')).toBe(true);
  });
});

describe('C35 Dân độ xe', () => {
  type Stage = { fromRound: number; dice: number; rentRate?: number };
  const stages = trait('C35', 'vehicle').stages as Stage[];
  const at = (stage: number) => {
    const g = G.create(['C35', null]).setCurrent('p1').at('p1', 0);
    g.s.turn.round = stages[stage].fromRound;
    return g;
  };
  const rolled = (g: G) => g.events.filter((e) => e.type === 'diceRolled').at(-1)!;

  it('vehicle: one die, two, the best two of three, three', () => {

    const wheel = at(0).rig(4);
    wheel.do({ type: 'roll', player: 'p1' });
    expect(wheel.p('p1').position).toBe(4);
    const bike = at(1).rig(4, 5);
    bike.do({ type: 'roll', player: 'p1' });
    expect(bike.p('p1').position).toBe(9);
    const car = at(2).rig(1, 6, 4);
    car.do({ type: 'roll', player: 'p1' });
    expect(car.p('p1').position).toBe(10);
    expect(rolled(car)).toMatchObject({ dice: [6, 4], dropped: 1, vehicle: 2 });
    const race = at(3).rig(6, 5, 3);
    race.do({ type: 'roll', player: 'p1' });
    expect(race.p('p1').position).toBe(14);
    expect(rolled(race)).toMatchObject({ dice: [6, 5], extra: 3 });
  });

  it('doubles: the two dice kept, or the first two; never with one die', () => {
    const doubles = (stage: number, ...dice: number[]) => {
      const g = at(stage).rig(...dice);
      g.do({ type: 'roll', player: 'p1' });
      return g.p('p1').doublesCount;
    };
    expect(doubles(0, 3)).toBe(0);
    expect(doubles(2, 5, 1, 5)).toBe(1);
    expect(doubles(2, 1, 1, 5)).toBe(0);
    expect(doubles(3, 4, 4, 2)).toBe(1);
    expect(doubles(3, 4, 2, 4)).toBe(0);
  });

  it('from jail everybody throws two dice', () => {
    const g = at(3).at('p1', 10).rig(2, 2);
    g.p('p1').inJail = true;
    g.do({ type: 'roll', player: 'p1' });
    expect(rolled(g).dice).toEqual([2, 2]);
    expect(g.p('p1').inJail).toBe(false);
  });

  it('the xe lăn pays part of the rent, the others all of it', () => {
    const rent = D.ownables.P22.rent!.base;
    const paid = (stage: number, ...dice: number[]) => {
      const g = at(stage).give('p2', ['P22']);
      const c = g.cash('p1');
      g.at('p1', 39 - dice.reduce((a, b) => a + b, 0)).rig(...dice).do({ type: 'roll', player: 'p1' });
      return c - g.cash('p1');
    };
    expect(paid(0, 3)).toBe(Math.ceil(rent * stages[0].rentRate!));
    expect(paid(1, 1, 2)).toBe(rent);
  });

  it('gear_down: an older one for one roll, at full rent', () => {
    const g = at(1).give('p2', ['P22']).at('p1', 36);
    expect(() => g.do({ type: 'useSkill', player: 'p1', stage: 1 })).toThrow(RuleError);
    g.do({ type: 'useSkill', player: 'p1', stage: 0 });
    expect(garageOf(g.s, 'p1', g.d)).toMatchObject({ best: 1, next: 0 });
    const c = g.cash('p1');
    g.rig(3).do({ type: 'roll', player: 'p1' });
    expect(c - g.cash('p1')).toBe(D.ownables.P22.rent!.base);
    expect(garageOf(g.s, 'p1', g.d)!.next).toBe(1);
  });

  it('gear_down is not spent while a card has everybody roll one die', () => {
    const g = at(1);
    g.s.activeEffects.push({ uid: 99, source: { kind: 'card', cardId: 'EV05' }, effect: D.cards.EV05.effect, exempt: [], activator: 'p2' } as never);
    expect(garageOf(g.s, 'p1', g.d)!.oneDie).toBe(true);
    expect(() => g.do({ type: 'useSkill', player: 'p1', stage: 0 })).toThrow(RuleError);
  });

  it('a new round may bring a better one, and says so', () => {
    const g = G.create(['C35', null]);
    g.s.turn.round = stages[1].fromRound - 1;
    startTurn(g, 'p1');
    const up = g.events.filter((e) => e.type === 'vehicleUpgraded');
    expect(up).toMatchObject([{ player: 'p1', stage: 1 }]);
  });

  it('the reach adds up to one', () => {
    for (let stage = 0; stage < stages.length; stage++) {
      const sum = [...vehicleReach(at(stage).s, 'p1', stage, D).values()].reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1);
    }
  });
});

describe('bots with the new characters', () => {
  it('play whole games without a broken rule or a stuck decision', { timeout: 60_000 }, () => {
    const cast = ['C19', 'C31', 'C32', 'C33', 'C34', 'C35'];
    const used = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      // The last eight at a table of four, where Cưỡng chế opens lower and is used most.
      const small = seed > 12;
      const teams = !small && seed % 3 === 0;
      const players = cast.slice(0, small ? 4 : 6).map((_, i) => ({ id: `p${i}`, character: cast[(i + seed) % 6], ...(teams ? { team: i % 2 } : {}) }));
      const g = new G(createGame({ players, seed }).state, D);
      g.auto = false;
      let steps = 0;
      while (g.s.status === 'playing' && steps++ < 6000) {
        const a = botAction(g.s, g.d) ?? { type: 'timeout' as const };
        if (a.type === 'useSkill') used.add(g.s.players[g.s.turn.current].character!);
        const before = g.events.length;
        g.do(a);
        g.events.splice(0, before);
        for (const p of g.s.players) expect(Number.isInteger(p.cash), p.id).toBe(true);
      }
      expect(steps).toBeGreaterThan(50);
    }
    expect([...used].sort()).toEqual(cast);
  });

  it('one character may be made worthless for a board without breaking the trait lookup', () => {
    const d = withCharacter('C33', { passives: [] });
    expect(G.createWith(d, ['C33', null]).p('p1').stall).toBeUndefined();
  });
});
