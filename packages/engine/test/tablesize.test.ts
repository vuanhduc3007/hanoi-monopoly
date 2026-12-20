import { describe, expect, it } from 'vitest';
import {
  autoBoard,
  bailoutMax,
  cashOnBoard,
  characterFor,
  createGame,
  dataFor,
  defaultData,
  largeData as L,
  modeOverrides,
  salaryOf,
  type Effect,
  type GameData,
} from '../src';
import { baseCharacters, G, listedCash } from './helpers';

/** The traits without the starting cash, which has a field of its own in characters.json. */
const rules = (list: Effect[]) => list.filter((t) => t.type !== 'starting_cash');

describe('character numbers by table size (byTableSize)', () => {
  it('the first matching override replaces passives / drawbacks and merges into the skill', () => {
    const withOverride = Object.values(defaultData.characters).filter((c) => c.byTableSize?.length);
    expect(withOverride.length).toBeGreaterThan(0);
    // byTableSize on its own: what byMode adds on top has its own test below.
    const d: GameData = {
      ...defaultData,
      characters: Object.fromEntries(Object.entries(defaultData.characters).map(([id, c]) => [id, { ...c, byMode: undefined }])),
    };
    for (const ch of withOverride) {
      for (const o of ch.byTableSize!) {
        for (const n of o.players) {
          const at = characterFor(d, ch.id, n);
          const first = ch.byTableSize!.find((x) => x.players.includes(n))!;
          if (first.passives) expect(rules(at.passives)).toEqual(first.passives);
          if (first.drawbacks) expect(rules(at.drawbacks)).toEqual(first.drawbacks);
          if (first.startingCash) expect(listedCash(at)).toBe(first.startingCash);
          expect(at.skill).toMatchObject({ ...ch.skill, ...first.skill });
        }
      }
      // A table size no override lists plays the base character.
      const plain = [2, 3, 4, 5, 6, 7, 8].find((n) => !ch.byTableSize!.some((o) => o.players.includes(n)));
      if (plain !== undefined) {
        const at = characterFor(d, ch.id, plain);
        expect([rules(at.passives), rules(at.drawbacks), at.skill]).toEqual([ch.passives, ch.drawbacks, ch.skill]);
        expect(listedCash(at)).toBe(ch.startingCash ?? 1500);
      }
    }
  });

  it('the kind of table (byMode) goes on top of that: every entry that fits, the last one wins', () => {
    const tables = [{}, { teams: true }, { dual: true }];
    let checked = 0;
    for (const ch of Object.values(defaultData.characters)) {
      for (const table of tables) {
        for (const n of [2, 3, 4, 6, 8]) {
          const fits = modeOverrides(ch, n, table);
          const at = characterFor(defaultData, ch.id, n, table);
          const last = <K extends 'passives' | 'drawbacks'>(key: K) => fits.filter((m) => m[key]).at(-1)?.[key];
          if (last('passives')) expect(rules(at.passives), `${ch.id} ${n}`).toEqual(last('passives'));
          if (last('drawbacks')) expect(rules(at.drawbacks), `${ch.id} ${n}`).toEqual(last('drawbacks'));
          const cash = fits.filter((m) => m.startingCash).at(-1)?.startingCash;
          if (cash) expect(listedCash(at), `${ch.id} ${n}`).toBe(cash);
          const skill = Object.assign({}, ...fits.map((m) => m.skill ?? {}));
          expect(at.skill, `${ch.id} ${n}`).toMatchObject(skill);
          checked += fits.length;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('a real game uses the override for its own table size', () => {
    const cash = (n: number) =>
      createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, character: i === 0 ? 'C08' : null })), seed: 1 }).state.players[0].cash;
    const listed = (n: number) => listedCash(characterFor(defaultData, 'C08', n));
    expect(listed(2)).not.toBe(listed(4));
    for (const n of [2, 3, 4]) expect(cash(n), `${n} players`).toBe(cashOnBoard(defaultData, listed(n)));
  });
});

describe('56-tile board for 7–8 players', () => {
  it('has 56 tiles, corners at 0 / 14 / 28 / 42, every ref once', () => {
    expect(L.id).toBe('large');
    expect(L.maxPlayers).toBe(8);
    expect(L.board).toHaveLength(56);
    expect([0, 14, 28, 42].map((i) => L.board[i].ref)).toEqual(['GO', 'JAIL', 'PARK', 'GOTOJAIL']);
    expect(L.board.filter((t) => t.type === 'corner')).toHaveLength(4);
    const owned = L.board.map((t) => t.ref).filter((r) => /^[PTU]\d/.test(r));
    expect(new Set(owned).size).toBe(owned.length);
    expect(owned.sort()).toEqual(Object.keys(L.ownables).sort());
    expect(owned).toHaveLength(41);
    for (const [id, o] of Object.entries(L.ownables)) expect(L.board[o.position].ref, id).toBe(id);
    for (const g of Object.values(L.groups)) for (const id of g.properties) expect(L.ownables[id].group).toBeDefined();
  });

  it('every card that moves to a tile finds it on every board', () => {
    for (const d of [defaultData, dataFor('extended'), L]) {
      for (const card of Object.values(d.cards)) {
        if (card.effect.type === 'move_to') expect(d.board.some((t) => t.ref === card.effect.tile), `${d.id} ${card.id}`).toBe(true);
      }
    }
  });

  it('seats 8; the 40- and 48-tile boards stop at 6', () => {
    const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));
    expect(createGame({ players: players(8), seed: 1, config: { board: 'large' } }).state.players).toHaveLength(8);
    expect(() => createGame({ players: players(7), seed: 1, config: { board: 'standard' } })).toThrow(/2-6/);
    expect(() => createGame({ players: players(7), seed: 1, config: { board: 'extended' } })).toThrow(/2-6/);
  });

  it("'auto' picks the board by table size", () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((n) => autoBoard(n))).toEqual([
      'standard', 'standard', 'standard', 'extended', 'extended', 'large', 'large',
    ]);
  });

  it('bigger boards start richer: starting cash × multiplier, rounded up to tens, character overrides too', () => {
    const cash = (board: 'standard' | 'extended' | 'large', n: number, character: string | null = null) =>
      createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, character: i === 0 ? character : null })), seed: 1, config: { board } }).state.players[0].cash;
    const s = defaultData.economy.moneyScale!.startingCash!;
    expect(cash('standard', 4)).toBe(cashOnBoard(defaultData, defaultData.economy.startingCash));
    for (const [board, n] of [['extended', 6], ['large', 8]] as const) {
      const m = dataFor(board).economy.startingCashMultiplier!;
      expect(m).toBeGreaterThan(1);
      expect(cash(board, n)).toBe(Math.ceil((1500 * s * m) / 10 - 1e-9) * 10);
      expect(cash(board, n)).toBeGreaterThan(cash('standard', 4));
      const c08 = listedCash(characterFor(defaultData, 'C08', n));
      expect(cash(board, n, 'C08')).toBe(Math.ceil((c08 * s * m) / 10 - 1e-9) * 10);
    }
  });

  it('a salary multiplier makes the longer lap pay more', () => {
    expect(L.economy.goSalaryMultiplier).toBeGreaterThan(1);
  });
});

describe('byMode: own numbers for team games and Song nhân vật', () => {
  it('matching entries apply after byTableSize, in order; others are ignored', async () => {
    const { characterFor, defaultData } = await import('../src');
    const base = defaultData.characters.C02;
    const d = {
      ...defaultData,
      characters: {
        ...defaultData.characters,
        C02: {
          ...base,
          byTableSize: [{ players: [4], skill: { rate: 0.4 } }],
          byMode: [
            { dual: true, skill: { cooldownRounds: 9 } },
            { teams: true, players: [4], skill: { rate: 0.3 } },
            { dual: false, teams: false, drawbacks: [] },
          ],
        },
      },
    };
    expect(characterFor(d, 'C02', 4).skill).toMatchObject({ rate: 0.4, cooldownRounds: base.skill.cooldownRounds });
    expect(rules(characterFor(d, 'C02', 4).drawbacks)).toEqual([]);
    expect(characterFor(d, 'C02', 4, { dual: true }).skill).toMatchObject({ rate: 0.4, cooldownRounds: 9 });
    expect(characterFor(d, 'C02', 4, { dual: true, teams: true }).skill).toMatchObject({ rate: 0.3, cooldownRounds: 9 });
    expect(characterFor(d, 'C02', 6, { teams: true }).skill).toMatchObject({ rate: base.skill.rate });
    expect(rules(characterFor(d, 'C02', 4, { teams: true }).drawbacks)).toEqual(base.drawbacks);
  });

  it('a game applies the overrides of its own kind (starting cash included)', async () => {
    const { cashOnBoard, characterFor, createGame, defaultData } = await import('../src');
    const base = defaultData.characters.C07;
    const d = {
      ...defaultData,
      characters: {
        ...defaultData.characters,
        C07: { ...base, byMode: [{ teams: true, startingCash: 1234 }] },
      },
    };
    const players = [{ id: 'a', character: 'C07' }, { id: 'b', character: null }];
    const wallet = cashOnBoard(d, 1234) + cashOnBoard(d, 1500); // a team shares its money
    const teams = [...players, { id: 'c', character: null }, { id: 'd', character: null }].map((p, i) => ({ ...p, team: i % 2 }));
    expect(createGame({ players: teams, seed: 1 }, d).state.players[0].cash).toBe(wallet);
    expect(createGame({ players, seed: 1 }, d).state.players[0].cash).toBe(cashOnBoard(d, listedCash(characterFor(d, 'C07', 2))));
  });
});

describe('money on every board (economy.json moneyScale × the board’s own multiplier)', () => {
  /** A real game: the shipped money, the characters' base numbers. */
  const real = (board: 'standard' | 'extended' | 'large', n: number, character: string | null = null) => {
    const d = baseCharacters(dataFor(board));
    const players = Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, character: i === 0 ? character : null }));
    return new G(createGame({ players, seed: 1, config: { board } }, d).state, d);
  };

  it('2.000 start and 250 salary on 40 tiles; the bigger boards keep starting richer and paying more', () => {
    for (const [board, n, start, salary] of [
      ['standard', 4, 2000, 250],
      ['extended', 6, 2300, 300],
      ['large', 8, 2600, 300],
    ] as const) {
      const g = real(board, n);
      expect(g.cash('p1'), board).toBe(start);
      g.setCurrent('p1').at('p1', g.d.board.length - 2).roll('p1', 1, 2); // past GO onto tile 1
      expect(g.cash('p1') - start, board).toBe(salary);
    }
  });

  it("characters' own figures grow the same way, so their perks keep their size", () => {
    // Thiếu gia Vin: characters.json lists 280 against the base 200 (+40%)
    expect(real('standard', 4).d.characters.C01.passives[0]).toMatchObject({ type: 'go_salary', value: 280 });
    for (const [board, n, salary] of [['standard', 4, 350], ['extended', 6, 420], ['large', 8, 420]] as const) {
      const g = real(board, n, 'C01');
      expect(salaryOf(g.s, 'p1', g.d), board).toBe(salary);
    }
    // a lower starting cash keeps its share of the normal one
    const g = real('standard', 4, 'C08');
    const listed = listedCash(characterFor(g.d, 'C08', 4));
    expect(listed).toBeLessThan(1500);
    expect(g.cash('p1')).toBe(cashOnBoard(g.d, listed));
    expect(g.cash('p1') / 2000).toBeCloseTo(listed / 1500, 2);
    // the bailout grows with starting cash (scaleWithBoard): 500 → 670 / 770 / 870
    const bail = g.d.characters.C01.passives.find((t) => t.type === 'bailout')!;
    expect(bail.maxAmount).toBe(500);
    expect((['standard', 'extended', 'large'] as const).map((b) => bailoutMax(dataFor(b), bail))).toEqual([670, 770, 870]);
  });
});
