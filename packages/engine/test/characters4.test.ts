import { describe, expect, it } from 'vitest';
import { auditAmount, botActionFor, whyCantRewind } from '../src';
import { D, G, has } from './helpers';

/** Hands the turn to `id` the way the game does (his turn-start hooks run). */
function startTurn(g: G, id: string): G {
  const i = g.s.players.findIndex((p) => p.id === id);
  const prev = g.s.players[(i - 1 + g.s.players.length) % g.s.players.length].id;
  g.setCurrent(prev);
  g.s.turn.phase = 'end';
  g.s.turn.extraRoll = false;
  g.do({ type: 'endTurn', player: prev });
  return g;
}

const TAX1 = D.economy.taxes.TAX1;

describe('C18 Streamer Tộc trưởng', () => {
  it('opponent_go_donation: an opponent passing the start donates to him', () => {
    const g = G.create(['C18', null]);
    const [s0, o0] = [g.cash('p1'), g.cash('p2')];
    g.setCurrent('p2').at('p2', 38).roll('p2', 1, 2); // passes GO, lands on 1
    const amount = D.characters.C18.passives[0].amount as number;
    expect(g.cash('p1')).toBe(s0 + amount);
    expect(g.cash('p2')).toBe(o0 + D.economy.goSalary - amount);
    expect(has(g.events, 'payment', { from: 'p2', reason: 'donate' })).toBe(true);
  });

  it('his own salary is the lower go_salary, and he never donates to himself', () => {
    const g = G.create(['C18', null]);
    const c0 = g.cash('p1');
    g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(c0 + (D.characters.C18.drawbacks[0].value as number));
  });

  it('stream_fundraiser: until his next turn, an opponent’s tax goes to him instead of the Quỹ', () => {
    const g = G.create(['C18', null]);
    startTurn(g, 'p1');
    g.do({ type: 'useSkill', player: 'p1' });
    expect(g.s.activeEffects.some((e) => e.effect.type === 'stream_fundraiser' && e.activator === 'p1')).toBe(true);
    const [s0, fund0] = [g.cash('p1'), g.s.fund];
    g.setCurrent('p2').at('p2', 1).roll('p2', 1, 2); // TAX1
    expect(g.cash('p1')).toBe(s0 + TAX1);
    expect(g.s.fund).toBe(fund0);
    // Rent between players is untouched, and the stream ends when his next turn starts.
    startTurn(g, 'p1');
    expect(g.s.activeEffects.some((e) => e.effect.type === 'stream_fundraiser')).toBe(false);
  });
});

describe('C19 Cán bộ thuế', () => {
  it('tax_multiplier: he pays his own taxes ×1.5', () => {
    const g = G.create(['C19', null]);
    const c0 = g.cash('p1');
    g.setCurrent('p1').at('p1', 1).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(c0 - Math.ceil(TAX1 * 1.5));
  });

  it('tax_share: an opponent’s tax earns him a share from the bank', () => {
    const g = G.create(['C19', null]);
    const c0 = g.cash('p1');
    g.setCurrent('p2').at('p2', 1).roll('p2', 1, 2);
    expect(g.cash('p1')).toBe(c0 + Math.ceil(TAX1 * (D.characters.C19.passives[0].rate as number)));
    expect(has(g.events, 'gain', { player: 'p1', reason: 'taxShare' })).toBe(true);
  });

  it('tax_audit: an opponent pays him 10% of his cash, rounded down to tens, up to the cap; never himself', () => {
    const sk = D.characters.C19.skill;
    expect(auditAmount({ ...sk, maxAmount: undefined }, 1234)).toBe(120);
    expect(auditAmount(sk, 99_999)).toBe(sk.maxAmount);
    const g = G.create(['C19', null]);
    g.setCash('p2', 1234);
    startTurn(g, 'p1');
    expect(() => g.do({ type: 'useSkill', player: 'p1', target: 'p1' })).toThrow(/opponent/);
    const c0 = g.cash('p1');
    const due = auditAmount(sk, 1234);
    g.do({ type: 'useSkill', player: 'p1', target: 'p2' });
    expect(g.cash('p2')).toBe(1234 - due);
    expect(g.cash('p1')).toBe(c0 + due);
    expect(g.p('p1').skillUsed).toBe(true);
  });
});

describe('C20 Đại Ái Tiên Tôn', () => {
  it('rewind: a turn that paid rent is undone — back to the start tile, rent returned, roll again', () => {
    const g = G.create(['C20', null]).give('p2', ['P01', 'P02'], { level: 3 });
    g.at('p1', 0);
    startTurn(g, 'p1');
    const [c1, c2] = [g.cash('p1'), g.cash('p2')];
    g.roll('p1', 1, 2); // P02 with 3 houses
    expect(g.cash('p1')).toBeLessThan(c1);
    g.s.turn.phase = 'end';
    expect(whyCantRewind(g.s, 'p1', g.d)).toBeNull();
    const ev = g.do({ type: 'useSkill', player: 'p1' });
    expect(has(ev, 'skillUsed', { skill: 'rewind' })).toBe(true);
    expect(g.p('p1').position).toBe(0);
    expect(g.cash('p1')).toBe(c1);
    expect(g.cash('p2')).toBe(c2);
    expect(g.s.turn.phase).toBe('roll');
    expect(g.p('p1').skillUsed).toBe(true);
  });

  it('rewind at the rent: offered as he lands, before paying — nothing is paid and he rolls again', () => {
    const g = G.create(['C20', null]).give('p2', ['P01', 'P02'], { level: 3 });
    g.auto = false;
    g.at('p1', 0);
    startTurn(g, 'p1');
    const [c1, c2] = [g.cash('p1'), g.cash('p2')];
    g.roll('p1', 1, 2); // P02 with 3 houses
    expect(g.s.pending).toMatchObject({ type: 'payRent', player: 'p1', rewind: true });
    expect(whyCantRewind(g.s, 'p1', g.d)).toBeNull();
    const ev = g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' });
    expect(has(ev, 'skillUsed', { skill: 'rewind' })).toBe(true);
    expect(has(ev, 'payment', { kind: 'rent' })).toBe(false);
    expect(g.s.pending).toBeNull();
    expect(g.s.queue).toEqual([]);
    expect(g.p('p1')).toMatchObject({ position: 0, cash: c1, skillUsed: true });
    expect(g.cash('p2')).toBe(c2);
    expect(g.s.turn.phase).toBe('roll');
    g.roll('p1', 2, 3);
    expect(g.p('p1').position).toBe(5);
  });

  it('rewind at the rent: offered even when he is short of cash; not once it is used up', () => {
    const g = G.create(['C20', null]).give('p2', ['P01', 'P02'], { level: 5 });
    g.auto = false;
    g.at('p1', 0);
    startTurn(g, 'p1');
    g.setCash('p1', 10);
    g.p('p1').turnStart = { position: 0, cash: 10 };
    g.roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'payRent', rewind: true });
    g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' });
    expect(g.p('p1')).toMatchObject({ position: 0, cash: 10, bankrupt: false });
    // Used up: the rent goes straight to raising cash, as for anybody.
    g.roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p1' });
  });

  it('a bot turns back at the rent when it costs a lot', () => {
    const g = G.create(['C20', null]).give('p2', ['P01', 'P02'], { level: 4 });
    g.auto = false;
    g.at('p1', 0);
    startTurn(g, 'p1');
    g.roll('p1', 1, 2);
    expect(botActionFor(g.s, 'p1', g.d)).toEqual({ type: 'useSkill', player: 'p1', skill: 'rewind' });
  });

  it('rewind: not after buying land, not before the turn is over', () => {
    const g = G.create(['C20', null]);
    g.at('p1', 0);
    startTurn(g, 'p1');
    expect(whyCantRewind(g.s, 'p1', g.d)).toBe('notEnd');
    g.roll('p1', 1, 2); // P02, nobody's
    if (g.s.pending?.type === 'buy') g.do({ type: 'buy', player: 'p1' });
    g.s.turn.phase = 'end';
    expect(whyCantRewind(g.s, 'p1', g.d)).toBe('changed');
    expect(() => g.do({ type: 'useSkill', player: 'p1' })).toThrow(/changed/);
  });

  it('revive (Xuân Thu Thiền): past saving, time turns back once — the debt is gone; the second time he goes bankrupt', () => {
    const g = G.create(['C20', null]).give('p2', ['P21', 'P22'], { level: 5 });
    const rentPos = D.ownables.P22.position;
    g.at('p1', rentPos - 3);
    startTurn(g, 'p1');
    const start = g.cash('p1');
    g.setCash('p1', 50);
    g.p('p1').turnStart = { position: rentPos - 3, cash: start };
    g.roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p1' });
    const ev = g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(has(ev, 'revived', { player: 'p1' })).toBe(true);
    expect(g.p('p1')).toMatchObject({ bankrupt: false, position: rentPos - 3, reviveUsed: true });
    expect(g.cash('p1')).toBe(start);
    expect(g.s.pending).toBeNull();
    // Once a game.
    g.setCash('p1', 50);
    g.s.turn.phase = 'roll';
    g.roll('p1', 1, 2);
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(g.p('p1').bankrupt).toBe(true);
  });

  it('a bot turns back a turn that cost a lot', () => {
    const g = G.create(['C20', null]).give('p2', ['P01', 'P02'], { level: 4 });
    g.at('p1', 0);
    startTurn(g, 'p1');
    g.roll('p1', 1, 2);
    g.s.turn.phase = 'end';
    expect(botActionFor(g.s, 'p1', g.d)).toEqual({ type: 'useSkill', player: 'p1', skill: 'rewind' });
  });
});
