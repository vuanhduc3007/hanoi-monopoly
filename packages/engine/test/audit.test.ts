/** Rule bugs found by reading the engine (December 2026): one test each, by the audit's name for it. */
import { describe, expect, it } from 'vitest';
import {
  botActionFor,
  concertSellsOn,
  createGame,
  rollOptionsOf,
  whyCantFreeBuild,
  whyCantMoveHouse,
  whyCantRaise,
  whyCantRewind,
} from '../src';
import { D, G, has, startTurn, testData, withCharacter } from './helpers';

const pos = (id: string) => D.ownables[id].position;
const tile = (ref: string) => D.board.findIndex((t) => t.ref === ref);
const JAIL = tile('JAIL');
const E = D.economy;

function table(players: { character: string | null; second?: string; team?: number }[], d = testData()): G {
  return new G(createGame({ players: players.map((p, i) => ({ id: `p${i + 1}`, ...p })), seed: 42 }, d).state, d);
}
/** Two teams: p1 + p3 against p2 + p4. */
const teams = (...chars: (string | null)[]) => table(chars.map((character, i) => ({ character, team: i % 2 })));
/** Leaves p1's turn at its start with this much cash, the snapshot included. */
function poor(g: G, cash: number): G {
  g.setCash('p1', cash);
  g.p('p1').turnStart!.cash = cash;
  return g;
}

describe('cards', () => {
  it('ENG-01: a ⏳ event whose drawer surrenders during Giải hạn still lasts one round, not for ever', () => {
    const g = table([{ character: null }, { character: 'C06' }, { character: null }]);
    g.draw('p1', 'EV15');
    expect(g.s.pending).toMatchObject({ type: 'eventCancel', player: 'p2' });
    g.do({ type: 'surrender', player: 'p1' });
    g.do({ type: 'declineSkill', player: 'p2' });
    const frozen = () => g.s.activeEffects.some((e) => e.effect.type === 'build_freeze');
    expect(g.s.players[g.s.turn.current].id).toBe('p2');
    expect(frozen()).toBe(true);
    startTurn(g, 'p3');
    expect(frozen()).toBe(true);
    g.s.turn.phase = 'end';
    g.do({ type: 'endTurn', player: 'p3' }); // p1 is out: p2 again
    expect(g.s.players[g.s.turn.current].id).toBe('p2');
    expect(frozen()).toBe(false);
  });

  it('ENG-01: the same when he leaves his team', () => {
    const g = teams(null, 'C06', null, null);
    g.draw('p1', 'EV15');
    g.do({ type: 'surrender', player: 'p1' });
    g.do({ type: 'declineSkill', player: 'p2' });
    expect(g.s.activeEffects).toMatchObject([{ activator: 'p2', turns: 1 }]);
  });

  it('ENG-05: Giải hạn is not offered for a card that pays a teammate', () => {
    for (const [card, id] of [['EV07', 'P21'], ['EV11', 'U01']]) {
      const g = teams(null, 'C06', null, null).give('p4', [id]);
      g.draw('p1', card);
      expect(g.s.pending?.type).not.toBe('eventCancel');
      const h = teams(null, 'C06', null, null).give('p3', [id]);
      h.draw('p1', card);
      expect(h.s.pending).toMatchObject({ type: 'eventCancel', player: 'p2' });
    }
  });

  it('EV19: Giải hạn is not offered to somebody already in jail', () => {
    const g = G.create([null, 'C06', null]);
    Object.assign(g.p('p2'), { position: JAIL, inJail: true });
    const ev = g.draw('p1', 'EV19', [2, 2]);
    expect(has(ev, 'decisionRequired', { decision: 'eventCancel' })).toBe(false);
    expect(g.s.pending).toBeNull();
    const h = G.create([null, 'C06', null]);
    h.draw('p1', 'EV19');
    expect(h.s.pending).toMatchObject({ type: 'eventCancel', player: 'p2' });
  });

  it('EV19: somebody already in jail does not roll, and his stay does not start again', () => {
    const g = G.create([null, 'C21', null]);
    Object.assign(g.p('p3'), { position: JAIL, inJail: true, jailTurns: 2 });
    const c3 = g.cash('p3');
    const ev = g.draw('p1', 'EV19', [2, 2]); // p1 and p2 only
    expect(has(ev, 'diceRolled', { player: 'p3' })).toBe(false);
    expect(g.p('p3')).toMatchObject({ inJail: true, jailTurns: 2, cash: c3 });
    // Whatever sends him there again does nothing.
    g.s.queue.push({ t: 'goToJail', player: 'p3' });
    g.setCurrent('p1').at('p1', JAIL - 3).roll('p1', 1, 2);
    expect(g.p('p3')).toMatchObject({ jailTurns: 2, cash: c3 });
  });
});

describe('characters', () => {
  it('ENG-02: Cò đất earns nothing when a teammate buys land', () => {
    const g = teams('C05', null, null, null);
    for (const [id, paid] of [['p3', false], ['p2', true]] as const) {
      g.s.ownables.P02.owner = null;
      g.setCurrent(id).at(id, 0).roll(id, 1, 2);
      const ev = g.do({ type: 'buy', player: id });
      expect(has(ev, 'commission', { player: 'p1' })).toBe(paid);
      g.s.turn.phase = 'end';
    }
  });

  it('ENG-03: Tăng giá phòng is not spent on a hotel, by a bot neither', () => {
    const g = G.create(['C14', null]).give('p1', ['P21', 'P22'], { level: 5 }).give('p1', ['P06', 'P07', 'P08'], { level: 3 });
    startTurn(g, 'p1');
    expect(whyCantRaise(g.s, 'p1', 'P22', g.d)).toBe('hotel');
    expect(whyCantRaise(g.s, 'p1', 'P01', g.d)).toBe('notOwn');
    expect(whyCantRaise(g.s, 'p1', 'P06', g.d)).toBeNull();
    expect(() => g.do({ type: 'useSkill', player: 'p1', propertyId: 'P22' })).toThrow(/hotel/);
    const a = botActionFor(g.s, 'p1', g.d);
    expect(a).toMatchObject({ type: 'useSkill' });
    expect(['P06', 'P07', 'P08']).toContain((a as { propertyId: string }).propertyId);
    g.p('p1').rentBoosts = { P06: D.characters.C14.skill.maxPerTile as number };
    expect(whyCantRaise(g.s, 'p1', 'P06', g.d)).toBe('max');
  });

  it('ENG-04: ±1 is not offered on a roll that leaves him in jail; on a double or the last attempt it is', () => {
    const jailed = (jailTurns: number, a: number, b: number) => {
      const g = G.create(['C03', null]);
      Object.assign(g.setCurrent('p1').p('p1'), { position: JAIL, inJail: true, jailTurns });
      g.rig(a, b).do({ type: 'roll', player: 'p1' });
      return g;
    };
    const failed = jailed(0, 1, 2);
    expect(rollOptionsOf(failed.s, failed.d)).toMatchObject({ adjust: false, reroll: true, stays: true });
    expect(() => failed.do({ type: 'adjustStep', player: 'p1', delta: 1 })).toThrow();
    expect(failed.p('p1')).toMatchObject({ lapAdjustUsed: false, adjustUses: 0 });
    for (const g of [jailed(0, 2, 2), jailed(E.jailMaxTurns - 1, 1, 2)]) {
      expect(rollOptionsOf(g.s, g.d)).toMatchObject({ adjust: true, stays: false });
    }
  });

  it('ENG-06: one nhà chui for the whole side, teammates’ tiles counted', () => {
    const g = teams('C10', null, null, null).give('p3', ['P06', 'P09', 'P12']);
    startTurn(g, 'p1');
    g.do({ type: 'useSkill', player: 'p1', propertyId: 'P06' });
    expect(g.s.ownables.P06.level).toBe(1);
    expect(whyCantFreeBuild(g.s, 'p1', 'P09', g.d)).toBe('needFullGroup');
  });

  it('ENG-07: a bot uses Tự tay xây and Dời nhà on teammates’ tiles', () => {
    const g = teams('C10', null, null, null).give('p3', ['P01', 'P02']);
    startTurn(g, 'p1').s.turn.phase = 'end';
    expect(botActionFor(g.s, 'p1', g.d)).toMatchObject({ type: 'useSkill', skill: 'free_build' });
    const h = teams('C15', null, null, null).give('p3', ['P01', 'P02'], { level: 1 }).give('p3', ['P21', 'P22'], { level: 2 });
    startTurn(h, 'p1').s.turn.phase = 'end';
    expect(botActionFor(h.s, 'p1', h.d)).toMatchObject({ type: 'useSkill', skill: 'move_house' });
  });

  it('ENG-13: Tự tay xây and Dời nhà are for houses, not for works on a utility', () => {
    const g = table([{ character: 'C10', second: 'C25' }, { character: 'C01', second: 'C02' }]).give('p1', ['U01']);
    startTurn(g, 'p1');
    const c0 = g.cash('p1');
    expect(whyCantFreeBuild(g.s, 'p1', 'U01', g.d)).toBe('notBuildable');
    expect(() => g.do({ type: 'useSkill', player: 'p1', skill: 'free_build', propertyId: 'U01' })).toThrow(/notBuildable/);
    expect(g.cash('p1')).toBe(c0);
    const h = table([{ character: 'C15', second: 'C25' }, { character: 'C01', second: 'C02' }]).give('p1', ['U01']).give('p1', ['P01', 'P02'], { level: 1 });
    startTurn(h, 'p1');
    expect(whyCantMoveHouse(h.s, 'p1', 'P01', 'U01', h.d)).toBe('notBuildable');
  });

  it('C23: the free stop of Tăng ca charges no EV18 fee on unowned land', () => {
    const g = G.create(['C23', null]);
    startTurn(g, 'p1');
    const effect = D.cards.EV18.effect;
    const id = (effect.properties as string[])[0];
    g.s.activeEffects.push({ uid: 99, source: { kind: 'card', cardId: 'EV18' }, activator: 'p2', effect, exempt: [] });
    const c0 = g.cash('p1');
    g.at('p1', pos(id) - 3).rig(1, 2).do({ type: 'useSkill', player: 'p1' });
    expect(g.s.pending).toMatchObject({ type: 'buy', propertyId: id });
    expect(g.cash('p1')).toBe(c0);
  });

  it('C29: no tickets once the concert’s tile is mortgaged or somebody else’s', () => {
    const g = G.create(['C29', null, null]).give('p1', ['P10']);
    startTurn(g, 'p1');
    g.do({ type: 'useSkill', player: 'p1', propertyId: 'P10' });
    const sells = () => concertSellsOn(g.s, g.s.activeEffects[0], g.d);
    const visit = () => g.setCurrent('p2').at('p2', pos('P10') - 3).roll('p2', 1, 2);
    expect(sells()).toBe(true);
    expect(has(visit(), 'payment', { reason: 'concert' })).toBe(true);
    g.s.ownables.P10.mortgaged = true;
    expect(sells()).toBe(false);
    expect(has(visit(), 'payment', { reason: 'concert' })).toBe(false);
    g.s.ownables.P10 = { owner: 'p2', mortgaged: false, level: 0 };
    expect(sells()).toBe(false);
    expect(has(visit(), 'payment', { reason: 'concert' })).toBe(false);
  });
});

describe('Xuân Thu Thiền', () => {
  it('C20-revive-jail: arrested and unable to pay the bounty, he is back on his tile and out of jail', () => {
    const g = G.create(['C20', 'C21']).at('p1', 24);
    startTurn(g, 'p1');
    poor(g, 40);
    startTurn(g, 'p2');
    g.do({ type: 'useSkill', player: 'p2', target: 'p1' });
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p1' });
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(g.p('p1')).toMatchObject({ position: 24, inJail: false, jailTurns: 0, cash: 40, reviveUsed: true });
  });

  it('C20-revive-jail: the fine after the last attempt vanishes, but he stays in jail', () => {
    const g = G.create(['C20', null]);
    const jailTurns = E.jailMaxTurns - 1;
    Object.assign(g.p('p1'), { position: JAIL, inJail: true, jailTurns });
    startTurn(g, 'p1');
    poor(g, 10).roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p1' });
    const ev = g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(has(ev, 'leftJail')).toBe(false);
    expect(g.p('p1')).toMatchObject({ position: JAIL, inJail: true, jailTurns, cash: 10 });
    expect(g.s).toMatchObject({ pending: null, queue: [], turn: { phase: 'end' } });
  });

  it('C20-revive-midmove: he does not land on his start tile again; a second debt stays due', () => {
    const g = G.create(['C20', null, null]).give('p2', ['P22']).at('p1', pos('P22'));
    g.p('p1').debts = [{ to: 'p2', amount: 9000 }, { to: 'p3', amount: 100 }];
    startTurn(g, 'p1');
    const [c1, c3] = [g.cash('p1'), g.cash('p3')];
    g.roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'liquidation', task: { reason: 'loanRepay' } });
    const ev = g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(has(ev, 'landed')).toBe(false);
    expect(has(ev, 'rentDue')).toBe(false);
    expect(g.p('p1').position).toBe(pos('P22'));
    expect(g.cash('p3')).toBe(c3 + 100);
    expect(g.cash('p1')).toBe(c1 + E.goSalary - 100);
    expect(g.s).toMatchObject({ pending: null, queue: [], turn: { phase: 'end' } });
  });

  it('a loan that vanished is not owed again after a rewind in the same turn; one he paid is', () => {
    const g = G.create(['C20', null, null]).at('p1', 38);
    g.p('p1').debts = [{ to: 'p2', amount: 9000 }, { to: 'p3', amount: 100 }];
    startTurn(g, 'p1');
    const c3 = g.cash('p3');
    g.roll('p1', 1, 2);
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' });
    expect(g.p('p1').debts).toEqual([{ to: 'p3', amount: 100 }]);
    expect(g.cash('p3')).toBe(c3);
  });

  it('C20-revive-jail: in a game saved before `inJail` was kept, he does not walk out of jail', () => {
    const g = G.create(['C20', null]);
    const jailTurns = E.jailMaxTurns - 1;
    Object.assign(g.p('p1'), { position: JAIL, inJail: true, jailTurns });
    startTurn(g, 'p1');
    g.setCash('p1', 10).p('p1').turnStart = { position: JAIL, cash: 10 };
    g.roll('p1', 1, 2);
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(g.p('p1')).toMatchObject({ position: JAIL, inJail: true });
  });

  it('C20-revive-midmove: the other half of a swap still happens', () => {
    const g = G.create(['C20', null]).at('p1', 24);
    startTurn(g, 'p1');
    poor(g, 0);
    g.s.pending = { type: 'liquidation', player: 'p1', task: { t: 'pay', from: 'p1', to: { kind: 'bank' }, amount: 500, kind: 'fee', reason: 'x' } };
    g.s.queue = [{ t: 'land', player: 'p1' }, { t: 'land', player: 'p2' }];
    const ev = g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(has(ev, 'landed', { player: 'p1' })).toBe(false);
    expect(has(ev, 'landed', { player: 'p2' })).toBe(true);
  });
});

describe('Nghịch chuyển quang âm', () => {
  const rewind = (g: G) => g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' });

  it('C20-rewind-wipes-loan: a loan repaid this turn is owed again', () => {
    const g = G.create(['C20', 'C16', null]).give('p3', ['P02']).at('p1', 38);
    g.auto = false;
    g.p('p1').debts = [{ to: 'p2', amount: 240 }];
    startTurn(g, 'p1');
    const [c1, c2] = [g.cash('p1'), g.cash('p2')];
    g.roll('p1', 2, 3);
    expect(g.cash('p2')).toBe(c2 + 240);
    rewind(g);
    expect(g.p('p1')).toMatchObject({ cash: c1, debts: [{ to: 'p2', amount: 240 }] });
    expect(g.cash('p2')).toBe(c2);
  });

  it('C20-rewind-wipes-loan: a vay nóng taken this turn is handed back', () => {
    const g = G.create(['C20', 'C16', null]).give('p3', ['P02'], { level: 1 }).at('p1', 0);
    const rent = D.ownables.P02.rent!.h1;
    startTurn(g, 'p1');
    poor(g, rent - 5);
    const [c2, c3] = [g.cash('p2'), g.cash('p3')];
    g.roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p1' });
    g.do({ type: 'borrow', player: 'p1' });
    expect(g.cash('p2')).toBe(c2 - 5);
    rewind(g);
    expect(g.p('p1').debts).toBeUndefined();
    expect([g.cash('p1'), g.cash('p2'), g.cash('p3')]).toEqual([rent - 5, c2, c3]);
  });

  it('C20-rewind-jail-fine: not in a turn that began in jail', () => {
    const g = G.create(['C20', null]).give('p2', ['P13']);
    Object.assign(g.p('p1'), { position: JAIL, inJail: true });
    g.auto = false;
    startTurn(g, 'p1');
    g.do({ type: 'payJailFine', player: 'p1' });
    g.at('p1', pos('P13') - 3).roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'payRent', player: 'p1' });
    expect(g.s.pending).not.toHaveProperty('rewind');
    expect(whyCantRewind(g.s, 'p1', g.d)).toBe('jail');
    expect(() => rewind(g)).toThrow(/jail/);
  });

  it('C20-rewind-fund-lost: the Quỹ he collected goes back into it', () => {
    const g = G.create(['C20', null]).at('p1', tile('PARK') - 3);
    startTurn(g, 'p1');
    g.s.fund = 300;
    const c1 = g.cash('p1');
    g.roll('p1', 1, 2);
    expect(g.s.fund).toBe(0);
    rewind(g);
    expect(g.s.fund).toBe(300);
    expect(g.cash('p1')).toBe(c1);
  });

  it('C20-rewind-fund-lost, C20-rewind-gopasses: past the start in Song nhân vật, gift and pass are undone', () => {
    // No shipped character has go_donation now; the trait is still in the engine.
    const d = withCharacter('C12', { passives: [{ type: 'go_donation', amount: 20 }] });
    const g = table([{ character: 'C20', second: 'C12' }, { character: 'C01', second: 'C02' }], d).give('p2', ['P02']).at('p1', 38);
    g.auto = false;
    startTurn(g, 'p1');
    const before = { cash: g.cash('p1'), goPasses: g.p('p1').goPasses, lapAdjustUsed: true };
    g.p('p1').turnStart!.lapAdjustUsed = true;
    const ev = g.roll('p1', 2, 3);
    expect(has(ev, 'payment', { reason: 'goDonation' })).toBe(true);
    expect(g.s.fund).toBeGreaterThan(0);
    rewind(g);
    expect(g.s.fund).toBe(0);
    expect(g.p('p1')).toMatchObject(before);
  });

  it('C27-promote-lost-on-rewind: the Nâng đỡ that pulled him waits again', () => {
    const g = G.create(['C20', 'C27', null]).give('p3', ['P22']).give('p2', ['P21']);
    startTurn(g, 'p2');
    g.do({ type: 'useSkill', player: 'p2' });
    g.auto = false;
    g.at('p1', pos('P22') - 3);
    startTurn(g, 'p1');
    expect(has(g.roll('p1', 1, 2), 'promoted', { player: 'p1' })).toBe(true);
    expect(g.s.activeEffects).toEqual([]);
    rewind(g);
    expect(g.s.activeEffects).toMatchObject([{ activator: 'p2', effect: { type: 'promote' }, untilUsed: true }]);
    expect(has(g.roll('p1', 1, 2), 'promoted', { player: 'p1' })).toBe(true);
  });

  it('C20-rewind-ready-by-card: readied by a card this turn, the reason is what changed, not the time', () => {
    const g = G.create(['C20', null]);
    Object.assign(g.p('p1'), { skillUsed: true, skillCooldown: 5 });
    startTurn(g, 'p1');
    g.at('p1', 4).top('CH32').roll('p1', 1, 2);
    expect(g.p('p1').skillUsed).toBe(false);
    expect(g.s.turn.phase).toBe('end');
    expect(whyCantRewind(g.s, 'p1', g.d)).toBe('changed');
  });
});

describe('what the page needs to tell a move', () => {
  it('FB9: the shuttle says whose it is', () => {
    const g = G.create(['C30', null]);
    const airport = D.characters.C30.passives.find((t) => t.type === 'airport_shuttle')!.property as string;
    g.give('p1', [airport]);
    const ev = g.setCurrent('p2').at('p2', pos(airport) - 4).roll('p2', 1, 2);
    expect(has(ev, 'shuttled', { player: 'p2', host: 'p1' })).toBe(true);
  });

  it('FB11: Chạy cuốc đêm after Bay nhanh carries the third die along', () => {
    const g = table([{ character: 'C03', second: 'C30' }, { character: 'C01', second: 'C02' }]);
    startTurn(g, 'p1');
    g.rig(1, 2).do({ type: 'roll', player: 'p1' });
    g.rig(6).do({ type: 'useSkill', player: 'p1', skill: 'third_die' });
    const ev = g.rig(6, 1).do({ type: 'useSkill', player: 'p1', skill: 'reroll' });
    expect(ev.find((e) => e.type === 'diceRolled')).toMatchObject({ purpose: 'reroll', dice: [6, 1], extra: 6 });
  });

  it('FB14: a tile bought in a Flash sale is marked', () => {
    const id = Object.entries(D.characters).find(([, ch]) => ch.skill.type === 'flash_sale')![0];
    const g = G.create([id, null]);
    startTurn(g, 'p1');
    const ev = g.do({ type: 'useSkill', player: 'p1', propertyId: 'P01' });
    expect(has(ev, 'purchased', { propertyId: 'P01', flash: true })).toBe(true);
  });
});
