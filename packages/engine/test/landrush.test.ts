/** Sốt đất (GDD 4.4): rents rise from a certain round on, so that long games end. */
import { describe, expect, it } from 'vitest';
import { applyAction, createGame, dataFor, defaultConfig, defaultData, landRush, listedRentOf, publicView } from '../src/index';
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
  it('raises every kind of rent: in the first round, and again every few rounds, without end', () => {
    const tile = defaultData.ownables.P01;
    for (const [round, factor] of [
      [rule.fromRound - 1, 1],
      [rule.fromRound, 1 + rule.step],
      [rule.fromRound + rule.everyRounds - 1, 1 + rule.step],
      [rule.fromRound + rule.everyRounds, 1 + 2 * rule.step],
      [rule.fromRound + 9 * rule.everyRounds, 1 + 10 * rule.step],
    ]) {
      const s = at(round);
      own(s, 'P01', 'p1', 1);
      own(s, 'T01', 'p1');
      own(s, 'U01', 'p1');
      expect(rent(s, 'P01'), `round ${round}`).toBe(tile.rent!.h1 * factor);
      expect(rent(s, 'T01')).toBe(defaultData.economy.transportRent[0] * factor);
      expect(rent(s, 'U01', 1, 7)).toBe(defaultData.economy.utilityMultiplier['1'] * 7 * factor);
    }
  });

  it('goes before the ⏳ cards and is rounded once, at the end', () => {
    const s = at(rule.fromRound);
    own(s, 'P03', 'p1');
    s.activeEffects.push({ uid: 1, source: { kind: 'card', cardId: 'EV01' }, activator: 'p3', exempt: [], effect: { type: 'rent_multiplier', multiplier: 1.5, properties: ['P03'] } } as never);
    expect(rent(s, 'P03')).toBe(Math.ceil(defaultData.ownables.P03.rent!.base * (1 + rule.step) * 1.5));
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

  it('on in Truyền thống, off in Nhanh (which ends by the clock), unless the room says otherwise', () => {
    expect(defaultConfig(defaultData, 'classic').landRush).toBe(true);
    expect(defaultConfig(defaultData, 'quick').landRush).toBe(false);
  });

  it('starts at round 20 on the 48- and 56-tile boards, where everybody has more cash to burn; 25 on the 40-tile board', () => {
    expect(rule.fromRound).toBe(25);
    for (const board of ['extended', 'large'] as const) {
      const d = dataFor(board);
      const big = d.economy.landRush!;
      expect(big).toEqual({ ...rule, fromRound: 20 });
      const s = at(big.fromRound - 1, 3, { board });
      expect(s.config.board).toBe(board);
      own(s, 'P01', 'p1');
      const quote = () => quoteRent({ s, ev: [], d }, s.players[1], 'P01', {}).amount;
      expect(quote(), board).toBe(d.ownables.P01.rent!.base);
      expect(landRush(publicView(s))).toEqual({ factor: 1, next: { round: big.fromRound, factor: 1 + big.step } });
      s.turn.round = big.fromRound;
      expect(quote(), board).toBe(d.ownables.P01.rent!.base * (1 + big.step));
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
