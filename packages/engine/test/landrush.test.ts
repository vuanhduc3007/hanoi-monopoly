/** Sốt đất (GDD 4.4): rents rise from a certain round on, so that long games end. */
import { describe, expect, it } from 'vitest';
import { applyAction, createGame, dataFor, defaultConfig, defaultData, landRush, landRushOn, listedRentOf, publicView, speculationOf } from '../src/index';
import type { GameEvent, GameState } from '../src/index';
import { quoteRent } from '../src/rent';

const rule = defaultData.economy.landRush!;
const game = (n = 3, config: Record<string, unknown> = {}): GameState =>
  createGame({ players: Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}` })), seed: 5, config: { characters: false, landRush: true, ...config } }).state;
/** Ends the turn in hand without playing it. */
function endTurn(s: GameState): { state: GameState; events: GameEvent[] } {
  const free = JSON.parse(JSON.stringify(s)) as GameState;
  free.pending = null;
  free.queue = [];
  free.turn.phase = 'end';
  return applyAction(free, { type: 'endTurn', player: free.players[free.turn.current].id });
}
const at = (round: number, n = 3, config: Record<string, unknown> = {}) => {
  const s = game(n, config);
  s.turn.round = round;
  return s;
};
const own = (s: GameState, id: string, owner: string, level = 0) => void (s.ownables[id] = { owner, mortgaged: false, level });
const rent = (s: GameState, id: string, payer = 1, diceSum?: number) => quoteRent({ s, ev: [], d: defaultData }, s.players[payer], id, {}, diceSum).amount;

const ownGroup = (s: GameState, id: string, owner: string, level = 0) => {
  for (const x of defaultData.groups[defaultData.ownables[id].group!].properties) own(s, x, owner, x === id ? level : 0);
};
const held = defaultData.economy.landRushHeld!;
const lag = defaultData.economy.landRushLoneLag!;

describe('rounds', () => {
  it('one round is one turn for everybody still in the game', () => {
    let s = game(3);
    const rounds: number[] = [s.turn.round];
    for (let i = 0; i < 6; i++) {
      s = endTurn(s).state;
      rounds.push(s.turn.round);
    }
    expect(rounds).toEqual([1, 1, 1, 2, 2, 2, 3]);
    s.players[0].bankrupt = true;
    s.turn.current = 2;
    s = endTurn(s).state;
    expect([s.turn.current, s.turn.round]).toEqual([1, 4]);
    s = endTurn(s).state;
    expect([s.turn.current, s.turn.round]).toEqual([2, 4]);
    s = endTurn(s).state;
    expect([s.turn.current, s.turn.round]).toEqual([1, 5]);
  });
});

describe('Sốt đất', () => {
  it('raises the rents of full sets, of every kind: in the first round, and again every few rounds, without end', () => {
    const tile = defaultData.ownables.P01;
    for (const [round, factor] of [
      [rule.fromRound - 1, 1],
      [rule.fromRound, 1 + rule.step],
      [rule.fromRound + rule.everyRounds - 1, 1 + rule.step],
      [rule.fromRound + rule.everyRounds, 1 + 2 * rule.step],
      [rule.fromRound + 9 * rule.everyRounds, 1 + 10 * rule.step],
    ]) {
      const s = at(round);
      ownGroup(s, 'P01', 'p1', 1);
      for (const id of ['T01', 'T02', 'U01', 'U02']) own(s, id, 'p1');
      expect(rent(s, 'P01'), `round ${round}`).toBe(tile.rent!.h1 * factor);
      expect(rent(s, 'T01')).toBe(defaultData.economy.transportRent[1] * factor);
      expect(rent(s, 'U01', 1, 7)).toBe(defaultData.economy.utilityMultiplier['2'] * 7 * factor);
    }
  });

  it('goes before the ⏳ cards and is rounded once, at the end', () => {
    const s = at(rule.fromRound);
    ownGroup(s, 'P03', 'p1');
    s.activeEffects.push({ uid: 1, source: { kind: 'card', cardId: 'EV01' }, activator: 'p3', exempt: [], effect: { type: 'rent_multiplier', multiplier: 1.5, properties: ['P03'] } } as never);
    expect(rent(s, 'P03')).toBe(Math.ceil(defaultData.ownables.P03.rent!.base * defaultData.economy.monopolyBaseRentMultiplier * (1 + rule.step) * 1.5));
  });

  it('is announced when it starts and at every rise, not in between', () => {
    const rises: unknown[] = [];
    let s = at(rule.fromRound - 1, 2);
    for (let i = 0; i < 2 * (rule.everyRounds + 2); i++) {
      const r = endTurn(s);
      s = r.state;
      rises.push(...r.events.filter((e) => e.type === 'landRush'));
    }
    expect(rises).toEqual([
      { type: 'landRush', factor: 1 + rule.step, round: rule.fromRound },
      { type: 'landRush', factor: 1 + 2 * rule.step, round: rule.fromRound + rule.everyRounds },
    ]);
  });

  it('is off when the room plays without it', () => {
    const s = at(rule.fromRound + 50, 2, { landRush: false });
    own(s, 'P01', 'p1');
    expect(rent(s, 'P01')).toBe(defaultData.ownables.P01.rent!.base);
    expect(landRush(s)).toBeNull();
    s.turn.current = 1;
    expect(endTurn(s).events.some((e) => e.type === 'landRush')).toBe(false);
  });

  it('is on unless the room says otherwise', () => {
    expect(defaultConfig(defaultData).landRush).toBe(true);
  });

  it('starts at round 20 on the 48- and 56-tile boards, where everybody has more cash to burn; 25 on the 40-tile board', () => {
    expect(rule.fromRound).toBe(25);
    for (const board of ['extended', 'large'] as const) {
      const d = dataFor(board);
      const big = d.economy.landRush!;
      expect(big).toEqual({ ...rule, fromRound: 20 });
      const s = at(big.fromRound - 1, 3, { board });
      expect(s.config.board).toBe(board);
      for (const id of d.groups[d.ownables.P01.group!].properties) own(s, id, 'p1');
      const alone = d.ownables.P01.rent!.base * d.economy.monopolyBaseRentMultiplier;
      const quote = () => quoteRent({ s, ev: [], d }, s.players[1], 'P01', {}).amount;
      expect(quote(), board).toBe(alone);
      expect(landRush(publicView(s))).toEqual({ factor: 1, next: { round: big.fromRound, factor: 1 + big.step } });
      s.turn.round = big.fromRound;
      expect(quote(), board).toBe(alone * (1 + big.step));
      expect(landRush(publicView(s))?.next).toEqual({ round: big.fromRound + big.everyRounds, factor: 1 + 2 * big.step });
    }
  });

  it('tells clients the factor now and the next rise', () => {
    expect(landRush(publicView(at(1)))).toEqual({ factor: 1, next: { round: rule.fromRound, factor: 1 + rule.step } });
    expect(landRush(publicView(at(rule.fromRound + 1)))).toEqual({
      factor: 1 + rule.step,
      next: { round: rule.fromRound + rule.everyRounds, factor: 1 + 2 * rule.step },
    });
  });
});

describe('Sốt đất and lone land', () => {
  it('a tile without its group, a house put up early, a single station or utility keep their usual rent', () => {
    const s = at(rule.fromRound);
    own(s, 'P01', 'p1');
    own(s, 'P03', 'p1', 1);
    own(s, 'T01', 'p1');
    own(s, 'U01', 'p1');
    expect(rent(s, 'P01')).toBe(defaultData.ownables.P01.rent!.base);
    expect(rent(s, 'P03')).toBe(defaultData.ownables.P03.rent!.h1);
    expect(rent(s, 'T01')).toBe(defaultData.economy.transportRent[0]);
    expect(rent(s, 'U01', 1, 7)).toBe(defaultData.economy.utilityMultiplier['1'] * 7);
    expect(landRushOn(s, 'P01')).toBe(1);
    expect(landRushOn(s, 'P22')).toBe(1); // nobody's
    expect(held).toBe(2);
    own(s, 'T02', 'p1');
    expect(landRushOn(s, 'T01')).toBe(1 + rule.step);
  });

  it('it follows some rises later, so that a table where nobody trades ends too', () => {
    const s = at(rule.fromRound + lag * rule.everyRounds - 1);
    own(s, 'P01', 'p1');
    expect(landRushOn(s, 'P01')).toBe(1);
    s.turn.round += 1;
    expect(landRushOn(s, 'P01')).toBe(1 + rule.step);
    expect(rent(s, 'P01')).toBe(defaultData.ownables.P01.rent!.base * (1 + rule.step));
  });

  it('teams: a group teammates hold together is a full set', () => {
    const s = createGame({ players: [0, 1, 0, 1].map((team, i) => ({ id: `p${i + 1}`, team })), seed: 5, config: { characters: false, landRush: true } }).state;
    s.turn.round = rule.fromRound;
    ownGroup(s, 'P03', 'p1');
    own(s, 'P03', 'p3');
    expect(landRushOn(s, 'P03')).toBe(1 + rule.step);
  });
});

describe('Thuế đầu cơ', () => {
  const rate = defaultData.economy.speculationTax!;
  const due = (...ids: string[]) => ids.reduce((a, id) => a + Math.ceil(defaultData.ownables[id].price * rate - 1e-9), 0);
  /** p1 about to walk past the start, with a full group and what `more` adds. */
  const table = (round: number, config: Record<string, unknown> = {}) => {
    const s = at(round, 3, config);
    ownGroup(s, 'P01', 'p1');
    s.players[0].position = 38;
    return s;
  };
  /** The move itself, on a fixed roll. */
  const pass = (s: GameState) => {
    s.pending = null;
    s.queue = [{ t: 'move', player: 'p1', steps: 2 }];
    s.turn.phase = 'end';
    s.trades = [];
    return applyAction(s, { type: 'proposeTrade', player: 'p2', to: 'p3', offer: { cash: 1 }, request: { cash: 2 } });
  };
  const taxed = (events: GameEvent[]) => events.filter((e) => e.type === 'payment' && e.reason === 'speculation');

  it('full group + lone tiles of others: a share of their price into the Quỹ at every pass', () => {
    const s = table(rule.fromRound);
    own(s, 'P03', 'p1');
    own(s, 'P22', 'p1');
    s.ownables.P22.mortgaged = true; // mortgaged land counts too
    own(s, 'T01', 'p1'); // stations do not
    expect(speculationOf(s, 'p1')).toEqual({ tiles: ['P03', 'P22'], amount: due('P03', 'P22'), now: true });
    const r = pass(s);
    expect(taxed(r.events)).toMatchObject([{ from: 'p1', to: { kind: 'fund' }, amount: due('P03', 'P22') }]);
  });

  it('without the Quỹ it goes to the bank', () => {
    const s = table(rule.fromRound, { scholarshipFund: false });
    own(s, 'P03', 'p1');
    expect(taxed(pass(s).events)).toMatchObject([{ to: { kind: 'bank' }, amount: due('P03') }]);
  });

  it('not before the Sốt đất (only announced), nor in a game without it', () => {
    const s = table(rule.fromRound - 1);
    own(s, 'P03', 'p1');
    expect(speculationOf(s, 'p1')).toMatchObject({ amount: due('P03'), now: false });
    expect(taxed(pass(s).events)).toEqual([]);
    const off = table(rule.fromRound + 5, { landRush: false });
    own(off, 'P03', 'p1');
    expect(speculationOf(off, 'p1').amount).toBe(0);
    expect(taxed(pass(off).events)).toEqual([]);
  });

  it('nobody without a full group pays, nor anybody for a group already built on', () => {
    const s = table(rule.fromRound);
    own(s, 'P03', 'p2');
    expect(speculationOf(s, 'p2').amount).toBe(0);
    own(s, 'P03', 'p1', 1);
    expect(speculationOf(s, 'p1').amount).toBe(0);
  });

  it('teams: the full group of the team counts, each member pays for his own lone tiles', () => {
    const s = createGame({ players: [0, 1, 0, 1].map((team, i) => ({ id: `p${i + 1}`, team })), seed: 5, config: { characters: false, landRush: true } }).state;
    s.turn.round = rule.fromRound;
    ownGroup(s, 'P01', 'p1');
    own(s, 'P22', 'p3');
    expect(speculationOf(s, 'p3')).toMatchObject({ tiles: ['P22'], amount: due('P22') });
    expect(speculationOf(s, 'p1').amount).toBe(0);
    own(s, 'P22', 'p2');
    expect(speculationOf(s, 'p2').amount).toBe(0);
  });
});

describe('listed rent (what the buy prompt shows)', () => {
  it('follows the holdings in the state: group, houses, stations, utilities, the owner’s character, Sốt đất', () => {
    const s = game(2);
    expect(listedRentOf(s, 'P01')).toBe(0);
    own(s, 'P01', 'p1');
    const { base, h1 } = defaultData.ownables.P01.rent!;
    expect(listedRentOf(s, 'P01')).toBe(base);
    for (const id of defaultData.groups[defaultData.ownables.P01.group!].properties) own(s, id, 'p1');
    expect(listedRentOf(s, 'P01')).toBe(2 * base);
    own(s, 'P01', 'p1', 1);
    expect(listedRentOf(s, 'P01')).toBe(h1);
    s.turn.round = rule.fromRound;
    expect(listedRentOf(s, 'P01')).toBe(h1 * (1 + rule.step));
    s.turn.round = 1;
    own(s, 'T01', 'p1');
    own(s, 'T02', 'p1');
    expect(listedRentOf(s, 'T01')).toBe(defaultData.economy.transportRent[1]);
    own(s, 'U01', 'p1');
    expect(listedRentOf(s, 'U01')).toBe(defaultData.economy.utilityMultiplier['1']);
  });
});
