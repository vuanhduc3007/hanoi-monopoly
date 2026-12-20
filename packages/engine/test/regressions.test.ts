/**
 * Rule bugs that reached players and that no single feature test covers: checked over
 * whole bot games with the shipped numbers. Other past bugs: docs/bug-tests.md.
 */
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  applyActionInPlace,
  botAction,
  characterFor,
  createGame,
  dataFor,
  defaultData,
  whyCantBuild,
  type GameConfig,
  type GameData,
  type GameState,
  type OwnableState,
} from '../src';

const CHARS = Object.keys(defaultData.characters);
const BOARD = (n: number) => (n <= 4 ? 'standard' : n <= 6 ? 'extended' : 'large') as GameConfig['board'];

interface Table {
  n: number;
  teams: number;
}
const TABLES: Table[] = [
  { n: 2, teams: 0 },
  { n: 4, teams: 0 },
  { n: 4, teams: 2 },
  { n: 6, teams: 0 },
  { n: 6, teams: 3 },
  { n: 8, teams: 4 },
  { n: 8, teams: 0 },
];
const label = (t: Table) => `${t.n} players${t.teams ? `, ${t.teams} teams` : ''}`;

/** A game of bots on the shipped data; `seed` also picks who plays what (next to each other in the list). */
function table(t: Table, seed: number, d?: GameData): GameState {
  const players = Array.from({ length: t.n }, (_, i) => ({
    id: `b${i}`,
    character: CHARS[(seed * 7 + i) % CHARS.length],
    ...(t.teams ? { team: i % t.teams } : {}),
  }));
  return createGame({ players, seed, config: { board: BOARD(t.n) } }, d).state;
}

const sameSide = (s: GameState, a: string, b: string) => {
  const team = (id: string) => s.players.find((p) => p.id === id)!.team;
  return a === b || (team(a) !== undefined && team(a) === team(b));
};

/** GDD 4.6 written out again, from the public state alone (money and freezes aside). */
function mayBuild(s: GameState, me: string, id: string, d: GameData): boolean {
  const def = d.ownables[id];
  if (def.kind !== 'property') return mayBuildWorks(s, me, id, d);
  const group = d.groups[def.group!].properties;
  const mine = (x: string) => s.ownables[x].owner !== null && sameSide(s, me, s.ownables[x].owner!);
  const held = group.filter(mine);
  if (!mine(id) || held.some((x) => s.ownables[x].mortgaged)) return false;
  const level = s.ownables[id].level;
  const houses = d.economy.housesForHotel;
  if (level > houses) return false;
  const rule = d.economy.earlyBuild!;
  if (held.length < group.length) {
    const early = group.length >= rule.minGroupSize && group.length - held.length <= rule.missing && level < rule.maxLevel;
    if (!early) return false;
  } else if (group.some((x) => s.ownables[x].level < level)) return false;
  const stock = d.economy.buildingLimit;
  const used = Object.values(s.ownables);
  if (level === houses) return used.filter((o) => o.level === houses + 1).length < stock.hotels;
  return used.reduce((a, o) => a + (o.level <= houses ? o.level : 0), 0) < stock.houses;
}

/** The same for works on a station or a utility: a side's own tile, one of its characters builds there. */
function mayBuildWorks(s: GameState, me: string, id: string, d: GameData): boolean {
  const own = s.ownables[id];
  if (!own.owner || !sameSide(s, me, own.owner) || own.mortgaged) return false;
  const side = s.players.filter((p) => !p.bankrupt && sameSide(s, me, p.id));
  const rules = side.flatMap((p) => d.characters[p.character ?? '']?.passives ?? []).filter((t) => t.type === 'tile_works');
  const rule = rules.find((t) => t.properties?.includes(id) || t.kinds?.includes(d.ownables[id].kind));
  return !!rule && (own.works ?? 0) < rule.costs.length;
}

describe('building: "thi thoảng xây nhà nhưng không xây được"', () => {
  it('over whole games, a build is refused only for a reason in the rules, and one that is offered works', { timeout: 120_000 }, () => {
    let allowed = 0;
    const wrong: string[] = [];
    for (const t of TABLES) {
      for (let seed = 1; seed <= 6; seed++) {
        // Every other game with a bank that runs out of houses, then of hotels.
        const full = dataFor(BOARD(t.n));
        const short = { ...full, economy: { ...full.economy, buildingLimit: { houses: 9, hotels: 2 } } };
        const d = seed % 2 ? full : short;
        const s = table(t, seed, d);
        for (let k = 0; k < 1500 && s.status === 'playing'; k++) {
          applyActionInPlace(s, botAction(s, d)!, d);
          if (k % 5 || s.status !== 'playing' || s.pending) continue;
          const me = s.players[s.turn.current].id;
          for (const id of Object.keys(s.ownables)) {
            const why = whyCantBuild(s, me, id, d);
            if (why === 'noCash' || why === 'frozen') continue; // money and cards: own tests
            // A character who may not build hotels stops one level earlier.
            if (why === 'maxLevel' && s.players[s.turn.current].character === 'C05') continue;
            if ((why === null) !== mayBuild(s, me, id, d)) wrong.push(`${label(t)}, seed ${seed}, step ${k}: ${id} → ${why}`);
            if (why !== null) continue;
            allowed++;
            if (allowed % 20 === 0) {
              const after = applyAction(s, { type: 'build', player: me, propertyId: id }, d).state;
              const up = (o: OwnableState) => o.level + (o.works ?? 0);
              expect(up(after.ownables[id])).toBe(up(s.ownables[id]) + 1);
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(allowed).toBeGreaterThan(200);
  });
});

describe('bots: "bot đứng hình", "bot gửi đi gửi lại một đề nghị"', () => {
  it('every character, on every kind of table: only legal moves, and turns keep passing', { timeout: 120_000 }, () => {
    const played = new Set<string>();
    for (const t of TABLES) {
      for (let seed = 11; seed <= 16; seed++) {
        const s = table(t, seed);
        s.players.forEach((p) => played.add(p.character!));
        let turn = s.turn.number;
        let inTurn = 0;
        for (let k = 0; k < 3000 && s.status === 'playing'; k++) {
          const a = botAction(s);
          const at = `${label(t)}, seed ${seed}: ${JSON.stringify(a)}`;
          if (!a) expect.fail(`${at} (nothing to do)`);
          try {
            applyActionInPlace(s, a);
          } catch (e) {
            expect.fail(`${at} → ${(e as Error).message}`);
          }
          inTurn = s.turn.number === turn ? inTurn + 1 : 0;
          turn = s.turn.number;
          if (inTurn >= 400) expect.fail(`${at} (the turn never ends)`);
        }
      }
    }
    expect([...played].sort()).toEqual([...CHARS].sort());
  });
});

describe('characters at every table', () => {
  const kinds = [2, 3, 4, 5, 6, 7, 8].flatMap((n) => [false, true].map((teams) => ({ n, teams })));

  it('everyone has an active skill — "còn nhân vật nào ko có skill chủ động"', () => {
    for (const id of CHARS) {
      for (const k of kinds) expect(characterFor(defaultData, id, k.n, k).skill?.type, `${id} ${JSON.stringify(k)}`).toBeTruthy();
    }
  });

  it('Thợ xây builds his free house on a lone tile at every classic table — "không dùng được skill"', () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8]) {
      const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, character: i === 0 ? 'C10' : null }));
      const s = createGame({ players, seed: 5, config: { board: BOARD(n) } }).state;
      s.ownables.P03.owner = 'p0';
      s.turn.current = 0;
      const after = applyAction(s, { type: 'useSkill', player: 'p0', propertyId: 'P03' }).state;
      expect(after.ownables.P03.level, `${n} players`).toBe(1);
      expect(after.players[0].cash).toBe(s.players[0].cash);
    }
  });

  it('the bank holds more houses on bigger boards — "giới hạn số nhà ở các bản đồ khác nhau"', () => {
    const stock = (['standard', 'extended', 'large'] as const).map((b) => dataFor(b).economy.buildingLimit);
    expect(stock[1].houses).toBeGreaterThan(stock[0].houses);
    expect(stock[2].houses).toBeGreaterThan(stock[1].houses);
    expect(stock[1].hotels).toBeGreaterThan(stock[0].hotels);
    expect(stock[2].hotels).toBeGreaterThan(stock[1].hotels);
  });
});
