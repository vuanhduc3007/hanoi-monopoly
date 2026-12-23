/** Song nhân vật: everyone plays two characters at once — both sets of traits, both skills. */
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  botAction,
  characterFor,
  charactersOf,
  createGame,
  defaultData,
  mortgageOffer,
  RuleError,
  whyCantRewind,
  type GameConfig,
  type GameData,
  type GameState,
} from '../src';
import { eventPercent, ownAmount, purchasePrice, salaryFor, taxAmount, cardPayMultiplier } from '../src/characters';
import { isImmune } from '../src/effects';
import { quoteRent } from '../src/rent';
import { D, G, has, withCharacter } from './helpers';

const E = D.economy;
/** p1, p2… each with the two characters given. */
function dual(pairs: [string, string][], config: Partial<GameConfig> = {}, d: GameData = D): G {
  const players = pairs.map(([character, second], i) => ({ id: `p${i + 1}`, character, second }));
  return new G(createGame({ players, seed: 42, config }, d).state, d);
}
const ctx = (g: G) => ({ s: g.s, ev: [], d: g.d });
const value = (id: string, type: string) =>
  [...D.characters[id].passives, ...D.characters[id].drawbacks].find((x) => x.type === type)!;

describe('setting up', () => {
  it('each player gets two characters; both differences in starting money count', () => {
    const d = withCharacter('C08', { startingCash: 1300 }, withCharacter('C09', { startingCash: 1650 }));
    const g = dual([['C08', 'C09'], ['C01', 'C05']], {}, d);
    expect(charactersOf(g.p('p1'))).toEqual(['C08', 'C09']);
    expect(g.cash('p1')).toBe(E.startingCash - 200 + 150);
    expect(g.cash('p2')).toBe(E.startingCash);
  });

  it('nobody shares a character, and it is two for everybody or for nobody', () => {
    const make = (players: { id: string; character: string; second?: string }[]) => () => createGame({ players, seed: 1 });
    expect(make([{ id: 'a', character: 'C01', second: 'C02' }, { id: 'b', character: 'C03', second: 'C01' }])).toThrow(/unique/);
    expect(make([{ id: 'a', character: 'C01', second: 'C01' }, { id: 'b', character: 'C03', second: 'C04' }])).toThrow(/unique/);
    expect(make([{ id: 'a', character: 'C01', second: 'C02' }, { id: 'b', character: 'C03' }])).toThrow(/two characters/);
    expect(make([{ id: 'a', character: 'C01', second: 'C99' }, { id: 'b', character: 'C03', second: 'C04' }])).toThrow(/Unknown/);
  });

  it('characters switched off: no second one either', () => {
    const g = dual([['C08', 'C09'], ['C01', 'C05']], { characters: false });
    expect(g.p('p1').second).toBeUndefined();
    expect(charactersOf(g.p('p1'))).toEqual([]);
    expect(g.cash('p1')).toBe(E.startingCash);
  });

  it('numbers meant for Song nhân vật apply only there', () => {
    const d: GameData = {
      ...D,
      characters: { ...D.characters, C18: { ...D.characters.C18, byMode: [{ dual: true, skill: { cooldownRounds: 99 } }] } },
    };
    expect(characterFor(d, 'C18', 2, { dual: true }).skill.cooldownRounds).toBe(99);
    expect(characterFor(d, 'C18', 2, {}).skill.cooldownRounds).toBe(D.characters.C18.skill.cooldownRounds);
    const g = dual([['C18', 'C05'], ['C01', 'C02']], {}, d).setCurrent('p1');
    g.do({ type: 'useSkill', player: 'p1', skill: 'stream_fundraiser' });
    expect(g.p('p1').skillCooldown).toBe(99);
  });
});

describe('traits of both characters', () => {
  it('money: salaries and taxes add their differences, card payments multiply, discounts all count', () => {
    const g = dual([['C01', 'C18'], ['C11', 'C04'], ['C14', 'C07']]);
    const p = (id: string) => g.p(id);
    const c = ctx(g);
    expect(salaryFor(c, p('p1'))).toBe(E.goSalary + (value('C01', 'go_salary').value - E.goSalary) + (value('C18', 'go_salary').value - E.goSalary));
    expect(cardPayMultiplier(c, p('p2'))).toBeCloseTo(value('C11', 'card_payment_multiplier').value * value('C04', 'card_payment_multiplier').value);
    const both = dual([['C01', 'C14'], ['C12', 'C05']]);
    const over = (id: string, tax: string) => D.characters[id].drawbacks.concat(D.characters[id].passives).find((x) => x.type === 'tax_override' && x.tax === tax)!.amount;
    expect(taxAmount(ctx(both), both.p('p1'), 'TAX1')).toBe(over('C01', 'TAX1') + over('C14', 'TAX1') - E.taxes.TAX1);
    expect(taxAmount(ctx(both), both.p('p2'), 'TAX2')).toBe(0);
    const pink = D.groups.pink.properties[0];
    expect(purchasePrice(c, p('p3'), pink)).toBe(Math.ceil(D.ownables[pink].price * (1 - value('C07', 'purchase_discount').rate) - 1e-9));
  });

  it('cards: immune when either is, and cards that name a character find the second one', () => {
    const g = dual([['C05', 'C02'], ['C10', 'C08'], ['C07', 'C01']]);
    const c = ctx(g);
    expect(isImmune(c, g.p('p1'), 'EV19', D.cards.EV19.effect)).toBe(true);
    expect(isImmune(c, g.p('p1'), 'EV05', D.cards.EV05.effect)).toBe(true);
    expect(isImmune(c, g.p('p2'), 'EV05', D.cards.EV05.effect)).toBe(false);
    expect(ownAmount(c, g.p('p2'), D.cards.EV32.effect)).toBe(D.cards.EV32.effect.overrides.C08);
    expect(eventPercent(c, g.p('p3'), 'EV10', D.cards.EV10.effect)).toBe(0.2);
    // EV40: the bank pays Nô lệ tư bản, whoever plays them.
    const before = g.cash('p2');
    g.draw('p1', 'EV40');
    expect(g.cash('p2')).toBe(before + D.cards.EV40.effect.amount);
  });

  it('the owner’s second character raises his rents (Tăng giá phòng)', () => {
    const g = dual([['C05', 'C14'], ['C01', 'C02']]).give('p1', ['P20']).setCurrent('p1');
    const rent = () => quoteRent(ctx(g), g.p('p2'), 'P20').raw;
    const before = rent();
    g.do({ type: 'useSkill', player: 'p1', skill: 'raise_rent', propertyId: 'P20' });
    expect(rent()).toBeCloseTo(before * (1 + D.characters.C14.skill.rate));
  });

  it('the second character’s rescue counts too (Thiếu gia Vin’s bailout)', () => {
    const g = dual([['C05', 'C01'], ['C02', 'C03']]).give('p2', ['P22'], { level: 1 }).setCurrent('p1');
    g.setCash('p1', D.ownables.P22.rent!.h1 - 100).at('p1', D.ownables.P22.position - 3).roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p1' });
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(has(g.events, 'bailout', { player: 'p1' })).toBe(true);
    expect(g.p('p1').bankrupt).toBe(false);
  });
});

describe('two skills', () => {
  const stream = { type: 'useSkill', player: 'p1', skill: 'stream_fundraiser' } as const;
  const block = { type: 'useSkill', player: 'p1', skill: 'block_rent', target: 'p2' } as const;

  it('each is used and recharges on its own', () => {
    const g = dual([['C18', 'C04'], ['C01', 'C02']]).setCurrent('p1');
    g.do(block);
    expect(g.p('p1').second).toMatchObject({ skillUsed: true, skillCooldown: D.characters.C04.skill.cooldownRounds });
    expect(g.p('p1').skillUsed).toBe(false);
    expect(() => g.do(block)).toThrow(RuleError);
    g.do(stream);
    expect(g.p('p1')).toMatchObject({ skillUsed: true, skillCooldown: D.characters.C18.skill.cooldownRounds });
    // Back after their own number of turns, each announced by its type.
    const ready: string[] = [];
    for (let i = 0; i < Math.max(D.characters.C04.skill.cooldownRounds, D.characters.C18.skill.cooldownRounds); i++) {
      for (const id of ['p1', 'p2']) {
        g.setCurrent(id);
        g.s.turn.phase = 'end';
        for (const e of g.do({ type: 'endTurn', player: id })) if (e.type === 'skillReady' && e.player === 'p1') ready.push(e.skill as string);
      }
    }
    expect(ready.sort()).toEqual(['block_rent', 'stream_fundraiser']);
    expect(g.p('p1').skillUsed || g.p('p1').second!.skillUsed).toBe(false);
  });

  it('the player says which one; nothing said means the first character’s; never somebody else’s', () => {
    const g = dual([['C18', 'C04'], ['C01', 'C02']]).setCurrent('p1');
    expect(() => g.do({ type: 'useSkill', player: 'p1', skill: 'buyout', propertyId: 'P01' })).toThrow(/No such skill/);
    g.do({ type: 'useSkill', player: 'p1', target: 'p2' });
    expect(has(g.events, 'skillUsed', { skill: 'stream_fundraiser' })).toBe(true);
    expect(() => G.create([null, null]).setCurrent('p1').do({ type: 'useSkill', player: 'p1' })).toThrow(/No such skill/);
  });

  it('an effect belongs to the character whose skill made it', () => {
    const g = dual([['C18', 'C04'], ['C01', 'C02']]).setCurrent('p1');
    g.do(block);
    expect(g.s.activeEffects.map((e) => e.source)).toEqual([{ kind: 'skill', character: 'C04' }]);
  });

  it('Ăn vạ is offered to whoever has it, as the first or the second character', () => {
    for (const pair of [['C02', 'C05'], ['C05', 'C02']] as [string, string][]) {
      const g = dual([pair, ['C01', 'C03']]).give('p2', ['P20'], { level: 2 }).setCurrent('p1');
      g.at('p1', D.ownables.P20.position - 3).roll('p1', 1, 2);
      expect(g.s.pending).toMatchObject({ type: 'payRent', discount: true });
      const before = g.cash('p1');
      g.do({ type: 'useSkill', player: 'p1', skill: 'rent_discount' });
      expect(before - g.cash('p1')).toBe(Math.ceil(D.ownables.P20.rent!.h2 * (1 - D.characters.C02.skill.rate)));
    }
  });

  it('Bắt đáy as the second skill has its own price', () => {
    const g = dual([['C05', 'C11'], ['C01', 'C02']]).give('p2', ['P20'], { mortgaged: true }).setCurrent('p1');
    const offer = mortgageOffer(g.s, 'p1', 'P20', true, g.d);
    expect(offer).toMatchObject({ block: null, price: Math.ceil(D.ownables.P20.price * D.characters.C11.skill.priceRate) });
    g.do({ type: 'useSkill', player: 'p1', skill: 'buy_mortgaged', propertyId: 'P20' });
    expect(g.owner('P20')).toBe('p1');
  });

  it('Nghịch chuyển quang âm undoes the turn of whoever has it second', () => {
    const g = dual([['C05', 'C20'], ['C01', 'C02']]).give('p2', ['P20'], { level: 2 });
    // His own turn has to begin before it can be turned back.
    g.setCurrent('p2');
    g.s.turn.phase = 'end';
    g.do({ type: 'endTurn', player: 'p2' });
    const start = { position: D.ownables.P20.position - 3, cash: g.cash('p1') };
    g.at('p1', start.position);
    g.p('p1').turnStart = { ...start };
    g.roll('p1', 1, 2);
    expect(g.cash('p1')).toBeLessThan(start.cash);
    g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' });
    expect(g.p('p1')).toMatchObject(start);
    expect(g.p('p1').second!.skillUsed).toBe(true);
  });
});

describe('turning time back with a second skill at hand', () => {
  it('not after the other skill was used this turn: a forced loan would be free money', () => {
    const g = dual([['C16', 'C20'], ['C01', 'C02']]);
    g.setCurrent('p2');
    g.s.turn.phase = 'end';
    g.do({ type: 'endTurn', player: 'p2' });
    g.at('p1', 17);
    g.do({ type: 'useSkill', player: 'p1', skill: 'forced_loan' });
    g.roll('p1', 1, 2); // → the park: nothing to pay or buy
    g.s.turn.phase = 'end';
    expect(whyCantRewind(g.s, 'p1', g.d)).toBe('changed');
    expect(() => g.do({ type: 'useSkill', player: 'p1', skill: 'rewind' })).toThrow(/Too much changed/);
    expect(g.p('p2').debts).toEqual([{ to: 'p1', amount: expect.any(Number) }]);
  });
});

describe('bots', () => {
  it('use either skill when it is worth it', () => {
    const g = dual([['C04', 'C07'], ['C01', 'C02']]).setCurrent('p1');
    expect(botAction(g.s, g.d)).toEqual({ type: 'useSkill', player: 'p1', skill: 'scholarship' });
    g.do({ type: 'useSkill', player: 'p1', skill: 'scholarship' });
    g.give('p2', D.groups.red.properties, { level: 3 });
    expect(botAction(g.s, g.d)).toEqual({ type: 'useSkill', player: 'p1', skill: 'block_rent', target: 'p2' });
  });

  it('play whole games with every pair of characters, both skills in use', { timeout: 60_000 }, () => {
    const ids = Object.keys(defaultData.characters);
    const used = new Set<string>();
    let finished = 0;
    for (let k = 0; k < 40; k++) {
      const n = 2 + (k % 2);
      const pick = (i: number) => ids[(k + i * (1 + (k % 9))) % ids.length];
      const chosen = [...new Set(Array.from({ length: 40 }, (_, i) => pick(i)).concat(ids))].slice(0, 2 * n);
      const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, character: chosen[2 * i], second: chosen[2 * i + 1] }));
      let s: GameState = createGame({ players, seed: 100 + k }).state;
      for (let i = 0; i < 6000 && s.status === 'playing'; i++) {
        const a = botAction(s)!;
        const r = applyAction(s, a);
        s = r.state;
        for (const e of r.events) {
          if (e.type !== 'skillUsed') continue;
          const who = players.find((p) => p.id === e.player)!;
          const owner = [who.character, who.second].find((id) => {
            const c = defaultData.characters[id];
            return c.skill.type === e.skill || c.extraSkill?.type === e.skill;
          });
          expect(owner, `${e.skill}`).toBeTruthy();
          used.add(e.skill as string);
        }
        for (const p of s.players) if (!p.bankrupt) expect(p.cash).toBeGreaterThanOrEqual(0);
      }
      if (s.status === 'over') finished++;
    }
    expect(finished).toBeGreaterThan(35);
    expect(used.size).toBeGreaterThanOrEqual(18);
  });
});
