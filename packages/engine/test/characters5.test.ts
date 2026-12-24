import { describe, expect, it } from 'vitest';
import {
  applyActionInPlace,
  botAction,
  botActionFor,
  characterFor,
  defaultData,
  concertTicketOf,
  createGame,
  forceBuyOffer,
  listedRentOf,
  powerPairOf,
  raisableCash,
  salaryOf,
  tourGuestsOf,
  whyCantBuild,
  whyCantRewind,
  whyCantSolar,
  worksOf,
  type Action,
  type Effect,
} from '../src';
import { D, G, has, startTurn, withCharacter } from './helpers';

// Numbers come from characters.json so balancing never breaks the tests.
const CH = D.characters;
const num = (v: unknown) => v as number;
const list = (v: unknown) => v as number[];
const passive = (id: string, type: string): Effect => CH[id].passives.find((t) => t.type === type)!;
const own = (id: string) => D.ownables[id];
const up = (x: number) => Math.ceil(x - 1e-9);
const teamGame = (chars: (string | null)[]) =>
  new G(createGame({ players: chars.map((character, i) => ({ id: `p${i + 1}`, character, team: i % 2 })), seed: 42 }, D).state, D);
const dualGame = (chars: [string, string][]) =>
  new G(createGame({ players: chars.map(([character, second], i) => ({ id: `p${i + 1}`, character, second })), seed: 42 }, D).state, D);
/** Past the buy / auction prompts a landing may open. */
function settle(g: G): G {
  for (let k = 0; k < 6 && g.s.pending; k++) {
    if (g.s.pending.type === 'buy') g.do({ type: 'declineBuy', player: g.s.pending.player });
    else if (g.s.pending.type === 'auction') g.do({ type: 'closeAuction' });
    else break;
  }
  return g;
}

describe('C20 Đại Ái Tiên Tôn: rewinding at a tax tile', () => {
  const atTax = (cash?: number) => {
    const g = G.create(['C20', null]);
    g.auto = false;
    g.at('p1', 1);
    startTurn(g, 'p1');
    if (cash !== undefined) {
      g.setCash('p1', cash);
      g.p('p1').turnStart = { position: 1, cash };
    }
    g.roll('p1', 1, 2); // TAX1
    return g;
  };

  it('is offered before the tax is paid: nothing is paid, he is back where he started and rolls again', () => {
    const g = atTax();
    const c0 = g.p('p1').turnStart!.cash;
    expect(g.s.pending).toMatchObject({ type: 'payTax', player: 'p1', rewind: true, task: { amount: D.economy.taxes.TAX1 } });
    expect(whyCantRewind(g.s, 'p1', g.d)).toBeNull();
    const ev = g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' });
    expect(has(ev, 'payment')).toBe(false);
    expect(g.s).toMatchObject({ pending: null, queue: [], fund: 0 });
    expect(g.p('p1')).toMatchObject({ position: 1, cash: c0, skillUsed: true });
    g.roll('p1', 1, 2); // the skill is used up: the tax is simply paid
    expect(g.s.pending).toBeNull();
    expect(g.cash('p1')).toBe(c0 - D.economy.taxes.TAX1);
  });

  it('he may pay instead — by choice, when time runs out, or after raising the cash', () => {
    for (const action of [{ type: 'payRent', player: 'p1' }, { type: 'timeout' }] as const) {
      const g = atTax();
      const c0 = g.cash('p1');
      g.do(action);
      expect(g.cash('p1')).toBe(c0 - D.economy.taxes.TAX1);
      expect(g.s.fund).toBe(D.economy.taxes.TAX1);
    }
    const poor = atTax(20);
    poor.give('p1', ['P22']);
    poor.do({ type: 'mortgage', player: 'p1', propertyId: 'P22' });
    poor.do({ type: 'payRent', player: 'p1' });
    expect(poor.cash('p1')).toBe(20 + own('P22').mortgage - D.economy.taxes.TAX1);
  });

  it('others pay at once, and a bot turns back at a tax that costs a lot', () => {
    const g = G.create(['C01', null]).setCurrent('p1').at('p1', 1);
    g.auto = false;
    g.roll('p1', 1, 2);
    expect(g.s.pending).toBeNull();
    const b = atTax();
    expect(botActionFor(b.s, 'p1', b.d)).toEqual({ type: 'useSkill', player: 'p1', skill: 'rewind' });
  });
});

describe('C12 Tổ trưởng dân phố, C16 Tín dụng đen, C18 Streamer reworked', () => {
  it('build_fee: an opponent who builds pays him, as far as they have it; he and his team build free of it', () => {
    const fee = num(passive('C12', 'build_fee').amount);
    const g = G.create(['C12', null]).give('p2', ['P01', 'P02']).give('p1', ['P21', 'P22']);
    const c1 = g.cash('p1');
    g.setCurrent('p2').do({ type: 'build', player: 'p2', propertyId: 'P01' });
    expect(g.cash('p2')).toBe(1500 - own('P01').buildCost! - fee);
    expect(g.cash('p1')).toBe(c1 + fee);
    g.setCash('p2', own('P02').buildCost! + 4);
    g.do({ type: 'build', player: 'p2', propertyId: 'P02' });
    expect(g.cash('p2')).toBe(0);
    expect(g.cash('p1')).toBe(c1 + fee + 4);
    g.setCurrent('p1').do({ type: 'build', player: 'p1', propertyId: 'P21' });
    expect(has(g.events, 'payment', { from: 'p1', reason: 'buildFee' })).toBe(false);
    const t = teamGame(['C12', null, null, null]).give('p3', ['P01', 'P02']);
    t.setCurrent('p3').do({ type: 'build', player: 'p3', propertyId: 'P01' });
    expect(has(t.events, 'payment', { reason: 'buildFee' })).toBe(false);
  });

  it('forced_loan goes to the opponent he picks; debtor_rent: while they owe him, his rent is higher for them', () => {
    const g = G.create(['C16', null, null]).give('p1', ['P03']);
    const base = own('P03').rent!.base;
    const sk = CH.C16.skill;
    g.setCurrent('p1');
    expect(() => g.do({ type: 'useSkill', player: 'p1', target: 'p1' })).toThrow(/opponent/);
    g.do({ type: 'useSkill', player: 'p1', target: 'p3' });
    const owed = up(num(sk.amount) * num(sk.repayRate));
    expect(g.p('p3').debts).toEqual([{ to: 'p1', amount: owed }]);
    const rentOf = (id: string) => {
      const c0 = g.cash(id);
      g.s.turn.phase = 'roll';
      g.setCurrent(id).at(id, 1).roll(id, 2, 3);
      return c0 - g.cash(id);
    };
    expect(rentOf('p2')).toBe(base);
    expect(rentOf('p3')).toBe(up(base * (1 + num(passive('C16', 'debtor_rent').rate))));
    // Past the start the loan is repaid and the rent is the ordinary one again.
    g.setCurrent('p3').at('p3', 39).roll('p3', 2, 5);
    expect(g.p('p3').debts).toBeUndefined();
    expect(rentOf('p3')).toBe(base);
  });

  it('stream_fundraiser: gifts as it opens, then the viewers add a share of every rent opponents pay', () => {
    const sk = CH.C18.skill;
    const g = G.create(['C18', null, null]).give('p3', ['P01', 'P02'], { level: 3 }).give('p1', ['P04']);
    const rent = own('P02').rent!.h3;
    startTurn(g, 'p1');
    let c1 = g.cash('p1');
    g.do({ type: 'useSkill', player: 'p1' });
    expect(g.cash('p1')).toBe(c1 + num(sk.opening));
    c1 = g.cash('p1');
    g.setCurrent('p2').at('p2', 0).roll('p2', 1, 2); // p2 pays p3
    expect(g.cash('p3')).toBe(1500 + rent);
    expect(g.cash('p1')).toBe(c1 + up(rent * num(sk.rentShare)));
    // His own rent payments earn nothing.
    c1 = g.cash('p1');
    g.setCurrent('p1').at('p1', 0).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(c1 - rent);
  });
});

describe('C21 Cảnh sát', () => {
  const bounty = num(passive('C21', 'jail_bounty').amount);

  it('arrest: an opponent goes to jail at once and pays the bounty; not one already there, not himself', () => {
    const g = G.create(['C21', null, null]);
    const c1 = g.cash('p1');
    g.setCurrent('p1').at('p2', 23);
    expect(() => g.do({ type: 'useSkill', player: 'p1' })).toThrow(/opponent/);
    expect(() => g.do({ type: 'useSkill', player: 'p1', target: 'p1' })).toThrow(/opponent/);
    const ev = g.do({ type: 'useSkill', player: 'p1', target: 'p2' });
    expect(has(ev, 'jailed', { player: 'p2' })).toBe(true);
    expect(g.p('p2')).toMatchObject({ inJail: true, position: 10, cash: 1500 - bounty });
    expect(g.cash('p1')).toBe(c1 + bounty);
    expect(g.s.turn.phase).toBe('roll'); // he still rolls this turn
    g.p('p1').skillUsed = false;
    expect(() => g.do({ type: 'useSkill', player: 'p1', target: 'p2' })).toThrow(/Already in jail/);
  });

  it('jail_bounty: any opponent who goes to jail pays, a teammate and he himself do not', () => {
    const g = G.create(['C21', null]);
    const c1 = g.cash('p1');
    g.setCurrent('p2').at('p2', 27).roll('p2', 1, 2);
    expect(g.p('p2')).toMatchObject({ inJail: true, cash: 1500 - bounty });
    expect(g.cash('p1')).toBe(c1 + bounty);
    g.setCurrent('p1').at('p1', 27).roll('p1', 1, 2);
    g.do({ type: 'jailChoice', player: 'p1', go: true });
    expect(g.p('p1')).toMatchObject({ inJail: true, cash: c1 + bounty });
    const t = teamGame(['C21', null, null, null]);
    t.setCurrent('p3').at('p3', 27).roll('p3', 1, 2);
    expect(has(t.events, 'payment', { reason: 'jailBounty' })).toBe(false);
  });

  it('a bounty the arrested player cannot pay is a debt like any other', () => {
    const g = G.create(['C21', null, null]).setCash('p2', 10).give('p2', ['P22']);
    g.setCurrent('p1').do({ type: 'useSkill', player: 'p1', target: 'p2' });
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p2' });
    g.do({ type: 'mortgage', player: 'p2', propertyId: 'P22' });
    g.do({ type: 'payDebt', player: 'p2' });
    expect(g.cash('p2')).toBe(10 + own('P22').mortgage - bounty);
    expect(g.s.turn.phase).toBe('roll');
  });
});

describe('C21 Cảnh sát: in, or not at all (jail_choice)', () => {
  const asked = { type: 'jailChoice', player: 'p1' };
  const answer = (g: G, go: boolean) => g.do({ type: 'jailChoice', player: 'p1', go });

  it('the CSGT tile: he stays on it, free, as often as he likes', () => {
    const g = G.create(['C21', null]);
    for (let k = 0; k < 3; k++) {
      g.setCurrent('p1').at('p1', 27);
      const cash = g.cash('p1');
      g.roll('p1', 1, 2);
      expect(g.s.pending).toMatchObject(asked);
      expect(() => g.do({ type: 'jailChoice', player: 'p2', go: true })).toThrow();
      const ev = answer(g, false);
      expect(has(ev, 'goToJailIgnored', { player: 'p1' })).toBe(true);
      expect(g.p('p1')).toMatchObject({ inJail: false, position: 30, cash });
      expect(g.s.pending).toBeNull();
      expect(g.s.turn.phase).toBe('end');
    }
  });

  it('a double onto the CSGT tile: spared, he still has his extra roll; in, he has not', () => {
    for (const go of [false, true]) {
      const g = G.create(['C21', null]);
      g.setCurrent('p1').at('p1', 26).roll('p1', 2, 2);
      answer(g, go);
      expect(g.p('p1').inJail).toBe(go);
      expect(g.s.turn.phase).toBe(go ? 'end' : 'roll');
    }
  });

  it('three doubles: spared, he stays where he is and does not roll again', () => {
    const g = G.create(['C21', null]);
    g.setCurrent('p1').at('p1', 20);
    g.p('p1').doublesCount = 2;
    g.roll('p1', 3, 3);
    for (let k = 0; k < 20 && g.s.pending && g.s.pending.type !== 'jailChoice'; k++) g.do({ type: 'timeout' });
    expect(g.s.pending).toMatchObject(asked);
    const { position } = g.p('p1');
    answer(g, false);
    expect(g.p('p1')).toMatchObject({ inJail: false, position });
    expect(g.s.turn.phase).toBe('end');
  });

  it('a card, and being arrested by a rival: asked too; anybody else just goes', () => {
    const g = G.create(['C21', null]);
    g.setCurrent('p1');
    g.s.turn.phase = 'end';
    g.s.queue = [{ t: 'goToJail', player: 'p1' }, { t: 'goToJail', player: 'p2' }];
    g.do({ type: 'proposeTrade', player: 'p2', to: 'p1', offer: { cash: 1 }, request: { cash: 2 } });
    expect(g.s.pending).toMatchObject(asked);
    answer(g, true);
    expect([g.p('p1').inJail, g.p('p2').inJail]).toEqual([true, true]);
  });

  it('no answer in time: he stays out', () => {
    const g = G.create(['C21', null]);
    g.setCurrent('p1').at('p1', 27).roll('p1', 1, 2);
    g.do({ type: 'timeout' });
    expect(g.p('p1').inJail).toBe(false);
    expect(g.s.pending).toBeNull();
  });

  it('Song nhân vật with Tù nhân: Tự thú is his own wish, so nobody asks', () => {
    const g = dualGame([['C21', 'C24'], ['C01', 'C02']]);
    g.setCurrent('p1');
    g.do({ type: 'useSkill', player: 'p1', skill: 'self_jail' });
    expect(g.s.pending).toBeNull();
    expect(g.p('p1').inJail).toBe(true);
  });

  it('a computer stays out while there is land to buy and goes in once it is gone', () => {
    const g = G.create(['C21', null]);
    g.setCurrent('p1').at('p1', 27).roll('p1', 1, 2);
    expect(botAction(g.s, g.d)).toEqual({ type: 'jailChoice', player: 'p1', go: false });
    for (const id in g.s.ownables) g.s.ownables[id].owner = 'p2';
    expect(botAction(g.s, g.d)).toEqual({ type: 'jailChoice', player: 'p1', go: true });
  });
});

describe('C22 Hướng dẫn viên du lịch', () => {
  it('salary_growth: every time past the start pays a little more than the last', () => {
    const step = num(passive('C22', 'salary_growth').step);
    const g = G.create(['C22', null]);
    const { goSalary } = D.economy;
    let cash = g.cash('p1');
    for (let pass = 1; pass <= 4; pass++) {
      expect(salaryOf(g.s, 'p1', g.d)).toBe(goSalary + (pass - 1) * step);
      g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2);
      settle(g);
      cash += goSalary + (pass - 1) * step;
      expect(g.cash('p1')).toBe(cash);
    }
  });

  it('salary_growth: 20 more each time past the start, at every table size and in every mode', () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8])
      for (const table of [{}, { teams: true }, { dual: true }]) {
        const t = [...characterFor(defaultData, 'C22', n, table).passives].find((x) => x.type === 'salary_growth');
        expect(t?.step, `${n} ${JSON.stringify(table)}`).toBe(20);
      }
  });

  it('tour: instead of rolling, straight to the start for the salary; opponents on the way buy a ticket', () => {
    const ticket = num(CH.C22.skill.ticket);
    const g = G.create(['C22', null, null, null]);
    const c1 = g.cash('p1');
    g.setCurrent('p1').at('p1', 12).at('p2', 20).at('p3', 5).at('p4', 10);
    g.p('p4').inJail = true;
    expect(tourGuestsOf(g.s, 'p1', g.d)).toEqual(['p2']); // p3 is behind him, p4 in jail
    const ev = g.do({ type: 'useSkill', player: 'p1' });
    expect(has(ev, 'moved', { player: 'p1', from: 12, to: 0 })).toBe(true);
    expect(g.p('p1')).toMatchObject({ position: 0, goPasses: 1, cash: c1 + D.economy.goSalary + ticket });
    expect([g.cash('p2'), g.cash('p3'), g.cash('p4')]).toEqual([1500 - ticket, 1500, 1500]);
    expect(g.s.turn.phase).toBe('end');
    const h = G.create(['C22', null]).setCurrent('p1');
    expect(() => h.do({ type: 'useSkill', player: 'p1' })).toThrow(/Already at the start/);
    h.at('p1', 10).p('p1').inJail = true;
    expect(() => h.do({ type: 'useSkill', player: 'p1' })).toThrow(/not from jail/);
  });
});

describe('C23 Kỹ thuật viên', () => {
  it('overtime: a first roll whose stop asks nothing, then the turn’s own roll', () => {
    const g = G.create(['C23', null]).give('p2', ['P01', 'P02'], { level: 4 });
    const c1 = g.cash('p1');
    g.setCurrent('p1').at('p1', 0).rig(1, 2); // P02 with 4 houses
    const ev = g.do({ type: 'useSkill', player: 'p1' });
    expect(has(ev, 'diceRolled', { purpose: 'overtime' })).toBe(true);
    expect(has(ev, 'freeStop', { player: 'p1', position: 3 })).toBe(true);
    expect(g.p('p1')).toMatchObject({ position: 3, cash: c1, skillUsed: true });
    expect(g.s.turn.phase).toBe('roll');
    g.roll('p1', 2, 3);
    expect(g.p('p1').position).toBe(8);
  });

  it('overtime: rests for several of his own turns at every table, never every other turn', () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8])
      for (const table of [{}, { teams: true }, { dual: true }]) {
        expect(num(characterFor(defaultData, 'C23', n, table).skill.cooldownRounds), `${n} ${JSON.stringify(table)}`).toBeGreaterThanOrEqual(5);
      }
    const g = G.createWith(withCharacter('C23', { byTableSize: defaultData.characters.C23.byTableSize }), ['C23', null]);
    g.setCurrent('p1').at('p1', 0).rig(1, 2).do({ type: 'useSkill', player: 'p1' });
    expect(g.p('p1').skillCooldown).toBe(num(characterFor(defaultData, 'C23', 2).skill.cooldownRounds));
  });

  it('overtime: no tax, card or jail at that stop; unowned land may be bought, Văn Miếu still pays', () => {
    for (const from of [1, 4, 27]) {
      // TAX1, a Cơ hội tile, CSGT thổi còi
      const g = G.create(['C23', null]);
      const c1 = g.cash('p1');
      g.setCurrent('p1').at('p1', from).rig(1, 2).do({ type: 'useSkill', player: 'p1' });
      expect(g.p('p1')).toMatchObject({ position: from + 3, cash: c1, inJail: false });
      expect(g.s.pending).toBeNull();
      expect(g.s.turn.phase).toBe('roll');
    }
    const b = G.create(['C23', null]).setCurrent('p1').at('p1', 0).rig(1, 2);
    b.do({ type: 'useSkill', player: 'p1' });
    expect(b.s.pending).toMatchObject({ type: 'buy', propertyId: 'P02' });
    b.do({ type: 'buy', player: 'p1' });
    expect(b.owner('P02')).toBe('p1');
    expect(b.s.turn.phase).toBe('roll');
    const park = G.create(['C23', null]).setCurrent('p1').at('p1', 17).rig(1, 2);
    park.s.fund = 90;
    const c0 = park.cash('p1');
    park.do({ type: 'useSkill', player: 'p1' });
    expect(park.cash('p1')).toBe(c0 + 90);
  });

  it('rent_discount_kinds: utilities cost him less, anything else the usual', () => {
    const { kinds, rate } = passive('C23', 'rent_discount_kinds');
    expect(kinds).toEqual(['utility']);
    const g = G.create(['C23', null, null]).give('p2', ['U01', 'T01']);
    const full = 7 * D.economy.utilityMultiplier['1'];
    const c1 = g.cash('p1');
    g.setCurrent('p1').at('p1', 5).roll('p1', 3, 4);
    expect(g.cash('p1')).toBe(c1 - up(full * (1 - num(rate))));
    g.setCurrent('p3').at('p3', 5).roll('p3', 3, 4);
    expect(g.cash('p3')).toBe(1500 - full);
    const c2 = g.cash('p1');
    g.setCurrent('p1').at('p1', 2).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(c2 - D.economy.transportRent[0]);
  });
});

describe('C24 Tù nhân', () => {
  const wage = num(passive('C24', 'jail_wage').amount);

  it('self_jail: into jail instead of rolling; paid at the end of every turn he ends there', () => {
    const g = G.create(['C24', null]);
    const c1 = g.cash('p1');
    g.setCurrent('p1').at('p1', 22);
    g.do({ type: 'useSkill', player: 'p1' });
    expect(g.p('p1')).toMatchObject({ inJail: true, position: 10 });
    expect(g.s.turn.phase).toBe('end');
    const ev = g.do({ type: 'endTurn', player: 'p1' });
    expect(has(ev, 'gain', { player: 'p1', amount: wage, reason: 'jailWage' })).toBe(true);
    expect(g.cash('p1')).toBe(c1 + wage);
    // Another turn in there pays again; out with a double, it does not.
    startTurn(g, 'p1');
    g.roll('p1', 1, 2);
    g.do({ type: 'endTurn', player: 'p1' });
    expect(g.cash('p1')).toBe(c1 + 2 * wage);
    startTurn(g, 'p1');
    g.roll('p1', 5, 5); // Văn Miếu
    g.do({ type: 'endTurn', player: 'p1' });
    expect(g.p('p1').inJail).toBe(false);
    expect(g.cash('p1')).toBe(c1 + 2 * wage);
  });

  it('jail_rent_bonus: his tiles, stations too, ask more while he is inside', () => {
    const rate = num(passive('C24', 'jail_rent_bonus').rate);
    const g = G.create(['C24', null]).give('p1', ['P22', 'T01']);
    const ask = (id: string) => listedRentOf(g.s, id, g.d);
    expect(ask('P22')).toBe(own('P22').rent!.base);
    g.p('p1').inJail = true;
    expect(ask('P22')).toBe(up(own('P22').rent!.base * (1 + rate)));
    expect(ask('T01')).toBe(up(D.economy.transportRent[0] * (1 + rate)));
  });

  it('bots: in jail by choice once the land is gone, and no hurry to leave', () => {
    const g = G.create(['C24', null]);
    for (const id of Object.keys(g.s.ownables)) g.s.ownables[id].owner = Number(id.slice(1)) % 2 ? 'p1' : 'p2';
    g.setCurrent('p1');
    expect(botAction(g.s, g.d)).toEqual({ type: 'useSkill', player: 'p1', skill: 'self_jail' });
    Object.assign(g.p('p1'), { inJail: true, position: 10, jailCards: ['CH11'] });
    expect(botAction(g.s, g.d)).toEqual({ type: 'roll', player: 'p1' });
  });
});

describe('C25 Phú thợ điện, C26 Thủy Tinh: works on Điện lực and Nước sạch', () => {
  const rule = passive('C25', 'tile_works');

  it('tile_works: each level costs its price and asks its own multiple of the dice', () => {
    const g = G.create(['C25', null, null]).give('p1', ['U01']).setCurrent('p1');
    const rentAt7 = () => {
      const c2 = g.cash('p2');
      const [cur, phase] = [g.s.turn.current, g.s.turn.phase];
      g.setCurrent('p2').at('p2', 5).roll('p2', 3, 4);
      g.s.turn.current = cur;
      g.s.turn.phase = phase;
      return c2 - g.cash('p2');
    };
    expect(rentAt7()).toBe(7 * D.economy.utilityMultiplier['1']);
    list(rule.costs).forEach((cost, i) => {
      expect(worksOf(g.s, 'p1', 'U01', g.d)).toMatchObject({ level: i, next: cost });
      const c1 = g.cash('p1');
      const ev = g.do({ type: 'build', player: 'p1', propertyId: 'U01' });
      expect(g.cash('p1')).toBe(c1 - cost);
      expect(has(ev, 'built', { propertyId: 'U01', level: i + 1, works: true })).toBe(true);
      expect(rentAt7()).toBe(7 * list(rule.multipliers)[i]);
    });
    expect(whyCantBuild(g.s, 'p1', 'U01', g.d)).toBe('maxLevel');
    // Not houses: the bank's stock and repair cards leave them alone.
    const c1 = g.cash('p1');
    g.draw('p1', 'CH15');
    expect(g.cash('p1')).toBe(c1);
  });

  it('nobody else builds there, nor he on the other utility; a frozen market stops him too', () => {
    const g = G.create(['C25', null]).give('p1', ['U01', 'U02']).give('p2', ['T01']).setCurrent('p1');
    expect(whyCantBuild(g.s, 'p1', 'U02', g.d)).toBe('notBuildable');
    expect(whyCantBuild(G.create([null, null]).give('p1', ['U01']).setCurrent('p1').s, 'p1', 'U01', g.d)).toBe('notBuildable');
    expect(whyCantBuild(G.create(['C25', null]).setCurrent('p1').s, 'p1', 'U01', g.d)).toBe('notOwner');
    g.setCurrent('p2').draw('p2', 'EV15');
    g.s.turn.phase = 'end';
    g.setCurrent('p1');
    expect(whyCantBuild(g.s, 'p1', 'U01', g.d)).toBe('frozen');
  });

  it('works are sold back at half price; until then the tile cannot be mortgaged or traded', () => {
    const g = G.create(['C25', null]).give('p1', ['U01']).setCurrent('p1');
    g.do({ type: 'build', player: 'p1', propertyId: 'U01' });
    g.do({ type: 'build', player: 'p1', propertyId: 'U01' });
    expect(() => g.do({ type: 'mortgage', player: 'p1', propertyId: 'U01' })).toThrow(/Sell all buildings/);
    const offer: Action = { type: 'proposeTrade', player: 'p1', to: 'p2', offer: { properties: ['U01'] }, request: { cash: 10 } };
    expect(() => g.do(offer)).toThrow(/has buildings/);
    const [a, b] = list(rule.costs);
    expect(raisableCash(g.s, 'p1', g.d)).toBe(g.cash('p1') + Math.floor((a + b) / 2) + own('U01').mortgage);
    const c1 = g.cash('p1');
    g.do({ type: 'sellBuilding', player: 'p1', propertyId: 'U01' });
    g.do({ type: 'sellBuilding', player: 'p1', propertyId: 'U01' });
    expect(g.cash('p1')).toBe(c1 + Math.floor((a + b) / 2));
    expect(g.s.ownables.U01.works).toBeUndefined();
    g.do({ type: 'mortgage', player: 'p1', propertyId: 'U01' });
    expect(whyCantBuild(g.s, 'p1', 'U01', g.d)).toBe('groupMortgaged');
  });

  it('a debt sells the works before mortgaging; bankruptcy hands the tile on without them', () => {
    const g = G.create(['C25', null]).give('p1', ['U01']).give('p2', ['P22'], { level: 5 }).setCurrent('p1');
    g.do({ type: 'build', player: 'p1', propertyId: 'U01' });
    const back = Math.floor(list(rule.costs)[0] / 2);
    g.setCash('p1', 0).at('p1', 36).roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p1' });
    const c2 = g.cash('p2');
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(g.s.ownables.U01.works).toBeUndefined();
    expect(g.cash('p2')).toBe(c2 + back + own('U01').mortgage);
  });

  it('team games: any member builds on the side’s Điện lực, whoever owns it', () => {
    const t = teamGame(['C25', null, null, null]).give('p3', ['U01']).give('p2', ['U02']);
    t.setCurrent('p3').do({ type: 'build', player: 'p3', propertyId: 'U01' });
    expect(t.s.ownables.U01.works).toBe(1);
    expect(whyCantBuild(t.s, 'p3', 'U02', t.d)).toBe('notBuildable');
    // Alone again without the electrician, the team sells what only he could run.
    const c3 = t.cash('p3');
    t.do({ type: 'surrender', player: 'p1' });
    expect(t.s.ownables.U01.works).toBeUndefined();
    expect(t.cash('p3')).toBe(c3 + Math.floor(list(rule.costs)[0] / 2));
  });

  it('purchase_discount and forced_purchase: cheaper from the bank, dearer from an opponent — who cannot refuse', () => {
    const discount = num(CH.C25.passives.find((t) => t.type === 'purchase_discount')!.rate);
    const premium = num(passive('C25', 'forced_purchase').premium);
    const g = G.create(['C25', null]).setCurrent('p1').at('p1', 5);
    g.roll('p1', 3, 4);
    expect(g.s.pending).toMatchObject({ type: 'buy', propertyId: 'U01', price: up(own('U01').price * (1 - discount)) });
    settle(g);
    expect(forceBuyOffer(g.s, 'p1', 'U01', g.d)?.block).toBe('notOpponent');
    expect(forceBuyOffer(g.s, 'p1', 'U02', g.d)).toBeNull();
    g.give('p2', ['U01']);
    const price = up(own('U01').price * premium);
    expect(forceBuyOffer(g.s, 'p1', 'U01', g.d)).toEqual({ block: null, price });
    const [c1, c2] = [g.cash('p1'), g.cash('p2')];
    expect(() => g.do({ type: 'forceBuy', player: 'p1', propertyId: 'P01' })).toThrow(/no claim/);
    g.do({ type: 'forceBuy', player: 'p1', propertyId: 'U01' });
    expect([g.owner('U01'), g.cash('p1'), g.cash('p2')]).toEqual(['p1', c1 - price, c2 + price]);
    expect(() => g.setCurrent('p2').do({ type: 'forceBuy', player: 'p1', propertyId: 'U01' })).toThrow(/Not your turn/);
  });

  it('forced_purchase of a mortgaged tile: the bank takes its loan back first', () => {
    const g = G.create(['C25', null]).setCurrent('p1').give('p2', ['U01'], { mortgaged: true });
    const price = up(own('U01').price * num(passive('C25', 'forced_purchase').premium));
    const loan = own('U01').mortgage + up(own('U01').mortgage * D.economy.unmortgageInterest);
    g.do({ type: 'forceBuy', player: 'p1', propertyId: 'U01' });
    expect(g.s.ownables.U01).toMatchObject({ owner: 'p1', mortgaged: false });
    expect(g.cash('p2')).toBe(1500 + price - loan);
  });

  it('solar_panel: from then on a share of every rent paid on that tile is his, until the end', () => {
    const rate = num(CH.C25.skill.rate);
    const g = G.create(['C25', null, null]).give('p2', ['P01', 'P02'], { level: 3 }).give('p1', ['P22']).setCurrent('p1');
    expect(whyCantSolar(g.s, 'P21', g.d)).toBe('unowned');
    expect(() => g.do({ type: 'useSkill', player: 'p1', propertyId: 'P21' })).toThrow(/unowned/);
    g.do({ type: 'useSkill', player: 'p1', propertyId: 'P02' });
    expect(g.s.ownables.P02.solar).toBe('p1');
    g.p('p1').skillUsed = false;
    expect(() => g.do({ type: 'useSkill', player: 'p1', propertyId: 'P02' })).toThrow(/taken/);
    const rent = own('P02').rent!.h3;
    const share = up(rent * rate);
    for (let k = 1; k <= 2; k++) {
      const [c1, c2, c3] = [g.cash('p1'), g.cash('p2'), g.cash('p3')];
      g.setCurrent('p3').at('p3', 0).roll('p3', 1, 2);
      expect([g.cash('p1') - c1, g.cash('p2') - c2, c3 - g.cash('p3')]).toEqual([share, rent - share, rent]);
    }
    // He pays rent there too, and gets his share back.
    const c1 = g.cash('p1');
    g.setCurrent('p1').at('p1', 0).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(c1 - rent + share);
    // Out of the game, his panels come down.
    g.do({ type: 'surrender', player: 'p1' });
    expect(g.s.ownables.P02.solar).toBeUndefined();
  });

  it('solar_panel on his own tile: the bank buys the power, on top of the rent', () => {
    const g = G.create(['C25', null]).give('p1', ['P01', 'P02'], { level: 3 }).setCurrent('p1');
    expect(whyCantSolar(g.s, 'P02', g.d)).toBeNull();
    g.do({ type: 'useSkill', player: 'p1', propertyId: 'P02' });
    const rent = own('P02').rent!.h3;
    const share = up(rent * num(CH.C25.skill.rate));
    const c1 = g.cash('p1');
    const ev = g.setCurrent('p2').at('p2', 0).roll('p2', 1, 2);
    expect([g.cash('p1') - c1, 1500 - g.cash('p2')]).toEqual([rent + share, rent]);
    expect(has(ev, 'gain', { player: 'p1', amount: share, reason: 'solar' })).toBe(true);
    // Sold to somebody else, the tile keeps its panel and the new owner pays the share.
    g.s.ownables.P02 = { ...g.s.ownables.P02, owner: 'p2' };
    const [before, theirs] = [g.cash('p1'), g.cash('p2')];
    g.setCurrent('p1').at('p1', 0).roll('p1', 1, 2);
    expect([g.cash('p1') - before, g.cash('p2') - theirs]).toEqual([share - rent, rent - share]);
  });

  it('a rewind takes the share back from whoever got it', () => {
    const g = G.create(['C20', null, 'C25']).give('p2', ['P01', 'P02'], { level: 3 });
    g.s.ownables.P02.solar = 'p3';
    g.at('p1', 0);
    startTurn(g, 'p1');
    const before = ['p1', 'p2', 'p3'].map((id) => g.cash(id));
    g.roll('p1', 1, 2);
    expect(g.cash('p3')).toBeGreaterThan(before[2]);
    g.s.turn.phase = 'end';
    g.do({ type: 'useSkill', player: 'p1' });
    expect(['p1', 'p2', 'p3'].map((id) => g.cash(id))).toEqual(before);
  });

  it('flood: for some of his turns rents on one side of the board drop, and rise on his own tiles there', () => {
    const { rate, turns, ownBonus } = CH.C26.skill as unknown as { rate: number; turns: number; ownBonus: number };
    const g = G.create(['C26', null, null]).give('p2', ['P01', 'P03', 'P06']).give('p1', ['P04']);
    startTurn(g, 'p1');
    expect(() => g.do({ type: 'useSkill', player: 'p1' })).toThrow(/side/);
    g.do({ type: 'useSkill', player: 'p1', side: 0 });
    const rent = (id: string, payer = 'p3') => {
      const c = g.cash(payer);
      const pos = own(id).position;
      g.setCurrent(payer).at(payer, (pos - 3 + 40) % 40).roll(payer, 1, 2);
      return c - g.cash(payer);
    };
    expect(rent('P03')).toBe(up(own('P03').rent!.base * (1 - rate)));
    expect(rent('P06')).toBe(own('P06').rent!.base); // another side
    expect(rent('P04')).toBe(up(own('P04').rent!.base * (1 + ownBonus))); // his own tile
    for (let k = 1; k < turns; k++) {
      startTurn(g, 'p1');
      expect(g.s.activeEffects.some((e) => e.effect.type === 'flood')).toBe(true);
    }
    startTurn(g, 'p1');
    expect(g.s.activeEffects).toEqual([]);
    expect([rent('P03'), rent('P04')]).toEqual([own('P03').rent!.base, own('P04').rent!.base]);
  });

  it('power_pair: with both on one side, Điện lực and Nước sạch ask double — in a team or as one player', () => {
    const { multiplier } = passive('C25', 'power_pair');
    expect(passive('C26', 'power_pair')).toMatchObject({ partner: 'C25', multiplier });
    const one = D.economy.utilityMultiplier['1'];
    const t = teamGame(['C25', null, 'C26', null]).give('p1', ['U01']).give('p3', ['U02']).give('p2', ['T01']);
    expect([listedRentOf(t.s, 'U01', t.d), listedRentOf(t.s, 'U02', t.d)]).toEqual([one * num(multiplier), one * num(multiplier)]);
    expect(listedRentOf(t.s, 'T01', t.d)).toBe(D.economy.transportRent[0]);
    const d = dualGame([['C25', 'C26'], ['C01', 'C02']]).give('p1', ['U01']);
    expect(listedRentOf(d.s, 'U01', d.d)).toBe(one * num(multiplier));
    const apart = teamGame(['C25', 'C26', null, null]).give('p1', ['U01']);
    expect(listedRentOf(apart.s, 'U01', apart.d)).toBe(one);
    // The page tells the whole table once it works, and stops when the partner is out.
    const both = { properties: ['U01', 'U02'], multiplier };
    expect(['p1', 'p2', 'p3', 'p4'].map((id) => powerPairOf(t.s, id, t.d))).toEqual([both, null, both, null]);
    expect([powerPairOf(d.s, 'p1', d.d), powerPairOf(d.s, 'p2', d.d)]).toEqual([both, null]);
    expect(powerPairOf(apart.s, 'p1', apart.d)).toBeNull();
  });
});

describe('C27 MC danh hài', () => {
  it('show_fee: the bank pays him for every card an opponent draws', () => {
    const fee = num(passive('C27', 'show_fee').amount);
    const g = G.create(['C27', null]);
    const c1 = g.cash('p1');
    g.draw('p2', 'CH13');
    expect(g.cash('p1')).toBe(c1 + fee);
    g.draw('p1', 'CH13');
    expect(has(g.events, 'gain', { player: 'p1', reason: 'showFee' })).toBe(true);
    expect(g.cash('p1')).toBe(c1 + fee + num(D.cards.CH13.effect.amount));
  });

  it('promote: waits for an opponent about to pay somebody else, who goes to his dearest cheaper tile and pays him', () => {
    const g = G.create(['C27', null, null]).give('p2', ['P22']).give('p1', ['P01', 'P04', 'P21']);
    startTurn(g, 'p1');
    g.do({ type: 'useSkill', player: 'p1' });
    expect(() => {
      g.p('p1').skillUsed = false;
      g.do({ type: 'useSkill', player: 'p1' });
    }).toThrow(/Already waiting/);
    startTurn(g, 'p1'); // a whole round later it is still waiting
    expect(g.s.activeEffects).toHaveLength(1);
    const rent = own('P21').rent!.base;
    expect(rent).toBeLessThan(own('P22').rent!.base);
    const c1 = g.cash('p1');
    const ev = g.setCurrent('p3').at('p3', 36).roll('p3', 1, 2);
    expect(has(ev, 'promoted', { player: 'p3', host: 'p1', from: 'P22', propertyId: 'P21', was: own('P22').rent!.base, amount: rent })).toBe(true);
    expect(g.p('p3')).toMatchObject({ position: own('P21').position, cash: 1500 - rent });
    expect([g.cash('p1'), g.cash('p2')]).toEqual([c1 + rent, 1500]);
    expect(g.s.activeEffects).toEqual([]);
  });

  it('promote: nobody is moved to a dearer tile, nor while nothing of his is cheaper', () => {
    const g = G.create(['C27', null, null]).give('p2', ['P01']).give('p1', ['P22']);
    startTurn(g, 'p1');
    g.do({ type: 'useSkill', player: 'p1' });
    g.setCurrent('p3').at('p3', 38).roll('p3', 1, 2);
    expect(g.p('p3').position).toBe(1);
    expect(g.s.activeEffects).toHaveLength(1);
  });

  it('promote with one opponent left: from one of his tiles to his next dearer one', () => {
    const g = G.create(['C27', null]).give('p1', ['P01', 'P03', 'P22']);
    startTurn(g, 'p1');
    g.do({ type: 'useSkill', player: 'p1' });
    g.setCurrent('p2').at('p2', 38).roll('p2', 1, 2); // P01 → P03
    expect(g.p('p2')).toMatchObject({ position: own('P03').position });
    expect(g.cash('p2')).toBe(1500 + D.economy.goSalary - own('P03').rent!.base);
    expect(g.s.activeEffects).toEqual([]);
    // With more opponents his own tiles stay as they are.
    const h = G.create(['C27', null, null]).give('p1', ['P01', 'P03']);
    startTurn(h, 'p1');
    h.do({ type: 'useSkill', player: 'p1' });
    h.setCurrent('p2').at('p2', 38).roll('p2', 1, 2);
    expect(h.p('p2').position).toBe(1);
  });
});

describe('C28 Thuyền trưởng', () => {
  it('tile_works on stations: each level adds to the rent', () => {
    const rule = passive('C28', 'tile_works');
    const g = G.create(['C28', null]).give('p1', ['T01', 'T02']).setCurrent('p1');
    const base = D.economy.transportRent[1];
    expect(listedRentOf(g.s, 'T01', g.d)).toBe(base);
    list(rule.bonus).forEach((bonus, i) => {
      g.setCash('p1', 1000).do({ type: 'build', player: 'p1', propertyId: 'T01' });
      expect(g.cash('p1')).toBe(1000 - list(rule.costs)[i]);
      expect(listedRentOf(g.s, 'T01', g.d)).toBe(base + bonus);
    });
    expect(listedRentOf(g.s, 'T02', g.d)).toBe(base);
    expect(whyCantBuild(g.s, 'p1', 'T01', g.d)).toBe('maxLevel');
    expect(worksOf(g.s, 'p1', 'T02', g.d)).toMatchObject({ level: 0, next: list(rule.costs)[0] });
    expect(worksOf(g.s, 'p2', 'T02', g.d)).toBeNull();
  });

  it('sail: to any station instead of rolling — and only to a station', () => {
    const g = G.create(['C28', null]).give('p2', ['T02']).setCurrent('p1').at('p1', 20);
    const c1 = g.cash('p1');
    expect(() => g.do({ type: 'useSkill', player: 'p1', position: 21 })).toThrow(/station/);
    g.do({ type: 'useSkill', player: 'p1', position: own('T02').position }); // past the start
    expect(g.p('p1')).toMatchObject({ position: own('T02').position, cash: c1 + D.economy.goSalary - D.economy.transportRent[0] });
    expect(g.s.turn.phase).toBe('end');
  });
});

describe('C29 J79', () => {
  it('doubles_royalty: the bank pays him whenever anyone rolls doubles, from jail too', () => {
    const fee = num(passive('C29', 'doubles_royalty').amount);
    const g = G.create(['C29', null]);
    let c1 = g.cash('p1');
    g.setCurrent('p2').at('p2', 8).roll('p2', 1, 1); // jail, just visiting
    expect(g.cash('p1')).toBe((c1 += fee));
    g.setCurrent('p2').at('p2', 8).roll('p2', 1, 2);
    settle(g);
    expect(g.cash('p1')).toBe(c1);
    Object.assign(g.p('p2'), { inJail: true, position: 10 });
    g.setCurrent('p2').roll('p2', 5, 5);
    expect(g.cash('p1')).toBe((c1 += fee));
    g.setCurrent('p1').at('p1', 8).roll('p1', 1, 1);
    expect(g.cash('p1')).toBe(c1 + fee);
  });

  it('concert: until his next turn opponents who pass or reach the tile buy a ticket', () => {
    const { rate, minTicket } = CH.C29.skill as unknown as { rate: number; minTicket: number };
    const g = G.create(['C29', null, null]).give('p1', ['P13'], { level: 3 }).give('p2', ['P01']);
    const pos = own('P13').position;
    startTurn(g, 'p1');
    expect(() => g.do({ type: 'useSkill', player: 'p1', propertyId: 'P01' })).toThrow(/your tiles/);
    const ticket = Math.max(minTicket, up((own('P13').rent!.h3 * rate) / 10) * 10);
    expect(concertTicketOf(g.s, 'p1', 'P13', g.d)).toBe(ticket);
    g.do({ type: 'useSkill', player: 'p1', propertyId: 'P13' });
    const c1 = g.cash('p1');
    g.setCurrent('p2').at('p2', pos - 2).roll('p2', 1, 2); // passes
    settle(g);
    expect([g.cash('p2'), g.cash('p1')]).toEqual([1500 - ticket, c1 + ticket]);
    g.setCurrent('p3').at('p3', pos - 3).roll('p3', 1, 2); // stops there: the ticket, then the rent
    expect(g.cash('p3')).toBe(1500 - ticket - own('P13').rent!.h3);
    g.setCurrent('p2').at('p2', pos).roll('p2', 1, 2); // leaving it costs nothing
    settle(g);
    expect(g.cash('p2')).toBe(1500 - ticket);
    startTurn(g, 'p1');
    expect(g.s.activeEffects).toEqual([]);
  });

  it('a cheap tile still sells tickets at the minimum price', () => {
    const g = G.create(['C29', null]).give('p1', ['P01']);
    expect(concertTicketOf(g.s, 'p1', 'P01', g.d)).toBe(num(CH.C29.skill.minTicket));
  });
});

describe('C30 Tiếp viên hàng không', () => {
  const T04 = D.ownables.T04.position;
  const bonus = num(passive('C30', 'rent_bonus_properties').rate);
  const fare = up(D.economy.transportRent[0] * (1 + bonus));

  it('airport_shuttle: an opponent who stops next to Nội Bài is flown there and pays it instead', () => {
    const g = G.create(['C30', null, null]).give('p1', ['T04']).give('p3', ['P20']);
    const c1 = g.cash('p1');
    expect(own('P20').position).toBe(T04 - 1);
    const ev = g.setCurrent('p2').at('p2', T04 - 4).roll('p2', 1, 2); // Hồ Tây
    expect(has(ev, 'shuttled', { player: 'p2', from: T04 - 1, to: T04 })).toBe(true);
    expect(g.p('p2')).toMatchObject({ position: T04, cash: 1500 - fare });
    expect([g.cash('p1'), g.cash('p3')]).toEqual([c1 + fare, 1500]);
    const past = g.setCurrent('p2').at('p2', T04 - 2).roll('p2', 1, 2); // the Hanoi Event tile beyond
    expect(has(past, 'cardDrawing')).toBe(false);
    expect(g.p('p2').position).toBe(T04);
  });

  it('no shuttle for herself, two tiles away, from a tile with houses, or while the airport is not hers or mortgaged', () => {
    const flown = (setup: (g: G) => void, who = 'p2', from = T04 - 4) => {
      const g = G.create(['C30', null]);
      setup(g);
      return has(g.setCurrent(who).at(who, from).roll(who, 1, 2), 'shuttled');
    };
    expect(flown((g) => g.give('p1', ['T04']))).toBe(true);
    expect(flown((g) => g.give('p1', ['T04']), 'p1')).toBe(false);
    expect(flown((g) => g.give('p1', ['T04']), 'p2', T04 - 5)).toBe(false);
    expect(flown((g) => g.give('p1', ['T04', 'P20'], { level: 1 }))).toBe(false);
    expect(flown((g) => g.give('p2', ['T04']))).toBe(false);
    expect(flown((g) => g.give('p1', ['T04'], { mortgaged: true }))).toBe(false);
    expect(flown(() => undefined)).toBe(false);
  });

  it('a claim on Nội Bài: cheaper from the bank, and an opponent has to sell it', () => {
    const g = G.create(['C30', null]).give('p2', ['T04']).setCurrent('p1');
    const price = up(own('T04').price * num(passive('C30', 'forced_purchase').premium));
    g.do({ type: 'forceBuy', player: 'p1', propertyId: 'T04' });
    expect([g.owner('T04'), g.cash('p2')]).toEqual(['p1', 1500 + price]);
    expect(listedRentOf(g.s, 'T04', g.d)).toBe(fare);
  });

  it('third_die: after seeing the roll, one more die on top; doubles are the first two', () => {
    const g = G.create(['C30', null]).setCurrent('p1').at('p1', 0).rig(3, 3);
    g.do({ type: 'roll', player: 'p1' });
    expect(g.s.pending).toMatchObject({ type: 'postRoll', dice: [3, 3] });
    const ev = g.rig(4).do({ type: 'useSkill', player: 'p1', skill: 'third_die' });
    expect(has(ev, 'diceRolled', { purpose: 'thirdDie' })).toBe(true);
    expect(g.p('p1').position).toBe(10);
    expect(g.s.turn).toMatchObject({ phase: 'roll', dice: [3, 3, 4] }); // doubles: again
    const h = G.create(['C30', null]).setCurrent('p1').at('p1', 0).rig(2, 3);
    h.do({ type: 'roll', player: 'p1' });
    h.rig(3).do({ type: 'useSkill', player: 'p1', skill: 'third_die' }); // 2 + 3 + 3: no doubles
    expect(h.p('p1')).toMatchObject({ position: 8, doublesCount: 0 });
    // Keeping the roll as it is uses nothing up; not offered from jail.
    const k = G.create(['C30', null]).setCurrent('p1').at('p1', 0);
    k.roll('p1', 1, 2);
    expect(k.p('p1')).toMatchObject({ position: 3, skillUsed: false });
    const j = G.create(['C30', null]).setCurrent('p1').at('p1', 10).rig(1, 2);
    j.p('p1').inJail = true;
    j.do({ type: 'roll', player: 'p1' });
    expect(j.s.pending).toBeNull();
  });

  it('third_die counts towards a utility’s rent', () => {
    const g = G.create(['C30', null]).give('p2', ['U01']).setCurrent('p1').at('p1', 0).rig(3, 4);
    const c1 = g.cash('p1');
    g.do({ type: 'roll', player: 'p1' });
    g.rig(5).do({ type: 'useSkill', player: 'p1', skill: 'third_die' });
    expect(g.cash('p1')).toBe(c1 - 12 * D.economy.utilityMultiplier['1']);
  });
});

describe('bots with the new characters', () => {
  it('play whole games on every board and use every new skill, works and claims', { timeout: 60_000 }, () => {
    const used = new Set<string>();
    const chars = Array.from({ length: 10 }, (_, i) => `C${21 + i}`);
    for (const [board, n] of [['standard', 4], ['extended', 6], ['large', 8]] as const) {
      for (let seed = 1; seed <= 12; seed++) {
        const players = Array.from({ length: n }, (_, i) => ({ id: `b${i}`, character: chars[(seed * 3 + i) % chars.length] }));
        const s = createGame({ players, seed, config: { board } }).state;
        for (let k = 0; k < 30_000 && s.status === 'playing'; k++) {
          const a = botAction(s)!;
          for (const e of applyActionInPlace(s, a).events) {
            if (e.type === 'skillUsed') used.add(e.skill as string);
            if (e.type === 'built' && e.works) used.add('works');
            if (['forceBought', 'promoted', 'shuttled'].includes(e.type)) used.add(e.type);
          }
        }
        expect(s.status, `${board} ${seed}`).toBe('over');
      }
    }
    for (const id of chars) expect([...used], id).toContain(CH[id].skill.type);
    for (const what of ['works', 'forceBought', 'promoted', 'shuttled']) expect([...used]).toContain(what);
  });

  it('a lender picks who has the longest way to the start', () => {
    const g = G.create(['C16', null, null]).at('p2', 30).at('p3', 4).setCurrent('p1');
    expect(botAction(g.s, g.d)).toEqual({ type: 'useSkill', player: 'p1', skill: 'forced_loan', target: 'p3' });
  });

  it('a tile the character lives off is worth a smaller reserve and a higher bid', () => {
    const d = withCharacter('C28', {});
    const g = G.createWith(d, ['C28', null]);
    g.s.pending = { type: 'buy', player: 'p1', propertyId: 'T01', price: 200 };
    g.setCash('p1', 260);
    expect(botActionFor(g.s, 'p1', g.d)).toEqual({ type: 'buy', player: 'p1' });
    g.s.pending = { type: 'auction', propertyId: 'T01', highBid: 200, highBidder: 'p2', eligible: ['p1', 'p2'] };
    g.setCash('p1', 900);
    expect(botActionFor(g.s, 'p1', g.d)).toMatchObject({ type: 'bid', player: 'p1' });
    g.s.pending = { type: 'auction', propertyId: 'P14', highBid: own('P14').price, highBidder: 'p2', eligible: ['p1', 'p2'] };
    expect(botActionFor(g.s, 'p1', g.d)).toBeNull();
  });
});
