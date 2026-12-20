import {
  applyAction,
  createGame,
  dataFor,
  defaultData,
  type CharacterDef,
  type GameData,
  type Action,
  type GameConfig,
  type GameEvent,
  type GameState,
  type PlayerState,
} from '../src';

/**
 * Board data with the characters' table-size and mode overrides (`byTableSize`, `byMode`)
 * removed, so the trait tests check the base numbers whatever the test table size or
 * kind. The overrides have their own tests (test/tablesize.test.ts).
 */
export function baseCharacters(d: GameData): GameData {
  const characters = Object.fromEntries(
    Object.entries(d.characters).map(([id, ch]) => [id, { ...ch, byTableSize: undefined, byMode: undefined }]),
  );
  return { ...d, characters };
}

/**
 * Board data without economy.json's `moneyScale`, so the rule tests read with the base money
 * (1.500 start and 200 salary on the 40-tile board; bigger boards keep their own multipliers)
 * and stay put whenever the money is retuned. The real money of every board has its own tests
 * (test/tablesize.test.ts › "money on every board").
 */
export function baseMoney(d: GameData): GameData {
  const economy = { ...d.economy };
  delete economy.moneyScale;
  return { ...d, economy };
}

/**
 * Board data where every character starts with the usual cash. Starting cash is the knob that keeps
 * characters even (nearly everybody has a figure of his own), so a rule test that counted it would
 * change with every rebalancing. The trait itself: test/characters.test.ts › "starting cash".
 */
export function evenCash(d: GameData): GameData {
  const characters = Object.fromEntries(Object.entries(d.characters).map(([id, ch]) => [id, { ...ch, startingCash: undefined }]));
  return { ...d, characters };
}

/** The starting cash on a character's sheet: no line means the usual sum. */
export function listedCash(ch: Pick<CharacterDef, 'passives' | 'drawbacks'>): number {
  const line = [...ch.passives, ...ch.drawbacks].find((t) => t.type === 'starting_cash');
  return (line?.value as number | undefined) ?? defaultData.economy.startingCash;
}

/** Test data for a board: the characters' base numbers, the base money, the usual cash for everybody. */
export function testData(board?: Parameters<typeof dataFor>[0]): GameData {
  return evenCash(baseMoney(baseCharacters(dataFor(board))));
}

export const D = testData();

/** `D` with one character's fields replaced. */
export function withCharacter(id: string, fields: Partial<GameData['characters'][string]>, base: GameData = D): GameData {
  return { ...base, characters: { ...base.characters, [id]: { ...base.characters[id], ...fields } } };
}

const CARD_TILE: Record<string, number> = { chance: 7, community: 33, event: 17 };

/** Small mutable wrapper around the pure engine for readable tests. */
export class G {
  s: GameState;
  events: GameEvent[] = [];
  /** Flip drawn cards and pay plain rents automatically (Ăn vạ prompts still stop). */
  auto = true;

  d: GameData;

  constructor(s: GameState, d: GameData = testData(s.config.board)) {
    this.s = s;
    this.d = d;
  }

  /** A game on custom data (e.g. a character given a trait no shipped character has). */
  static createWith(d: GameData, chars: (string | null)[], config: Partial<GameConfig> = {}, seed = 42): G {
    const players = chars.map((character, i) => ({ id: `p${i + 1}`, character }));
    return new G(createGame({ players, seed, config }, d).state, d);
  }

  static create(chars: (string | null)[], config: Partial<GameConfig> = {}, seed = 42): G {
    const players = chars.map((character, i) => ({ id: `p${i + 1}`, character }));
    const d = testData(config.board);
    return new G(createGame({ players, seed, config }, d).state, d);
  }

  do(a: Action): GameEvent[] {
    const r = applyAction(this.s, a, this.d);
    this.s = r.state;
    this.events.push(...r.events);
    const out = [...r.events];
    for (let guard = 0; this.auto && guard < 20; guard++) {
      const p = this.s.pending;
      let next: Action | null = null;
      if (p?.type === 'revealCard') next = { type: 'revealCard', player: p.player };
      else if ((p?.type === 'payRent' && !p.discount) || p?.type === 'payTax') next = { type: 'payRent', player: p.player };
      if (!next) break;
      const r2 = applyAction(this.s, next, this.d);
      this.s = r2.state;
      this.events.push(...r2.events);
      out.push(...r2.events);
    }
    return out;
  }

  p(id: string): PlayerState {
    return this.s.players.find((x) => x.id === id)!;
  }

  cash(id: string): number {
    return this.p(id).cash;
  }

  rig(...dice: number[]): this {
    this.s.riggedDice.push(...dice);
    return this;
  }

  setCurrent(id: string): this {
    this.s.turn.current = this.s.players.findIndex((x) => x.id === id);
    this.s.turn.phase = 'roll';
    return this;
  }

  at(id: string, pos: number): this {
    this.p(id).position = pos;
    return this;
  }

  give(id: string, props: string[], opts: { level?: number; mortgaged?: boolean } = {}): this {
    for (const pr of props) {
      this.s.ownables[pr] = { owner: id, mortgaged: opts.mortgaged ?? false, level: opts.level ?? 0 };
    }
    return this;
  }

  /** Team games: sets the team's shared wallet (every member's copy). */
  setCash(id: string, cash: number): this {
    const p = this.p(id);
    if (this.s.teamCash && p.team !== undefined) {
      for (const q of this.s.players) if (q.team === p.team && !q.bankrupt) q.cash = cash;
      this.s.teamCash[p.team] = cash;
    } else p.cash = cash;
    return this;
  }

  /** Put a card on top of its deck. */
  top(cardId: string, second?: string): this {
    for (const id of [second, cardId]) {
      if (!id) continue;
      const deck = this.s.decks[D.cards[id].deck];
      const i = deck.indexOf(id);
      if (i >= 0) deck.splice(i, 1);
      deck.unshift(id);
    }
    return this;
  }

  /** Current player rolls the given dice (auto-confirms Grab's post-roll prompt). */
  roll(id: string, d1: number, d2?: number): GameEvent[] {
    this.rig(d1);
    if (d2 !== undefined) this.rig(d2);
    const ev = this.do({ type: 'roll', player: id });
    if (this.s.pending?.type === 'postRoll') ev.push(...this.do({ type: 'confirmRoll', player: id }));
    return ev;
  }

  /**
   * Make `id` draw `cardId` by rolling 1+2 onto the matching card tile.
   * Tarot's two-card choice is answered with `cardId`.
   */
  draw(id: string, cardId: string, extraDice: number[] = []): GameEvent[] {
    const deck = D.cards[cardId].deck;
    this.setCurrent(id).at(id, CARD_TILE[deck] - 3).top(cardId);
    this.rig(1, 2, ...extraDice);
    const ev = this.do({ type: 'roll', player: id });
    if (this.s.pending?.type === 'postRoll') ev.push(...this.do({ type: 'confirmRoll', player: id }));
    if (this.s.pending?.type === 'chooseCard') ev.push(...this.do({ type: 'chooseCard', player: id, cardId }));
    return ev;
  }

  owner(prop: string): string | null {
    return this.s.ownables[prop].owner;
  }
}

/** Hands the turn to `id` the way the game does (his turn-start hooks run). */
export function startTurn(g: G, id: string): G {
  const i = g.s.players.findIndex((p) => p.id === id);
  const prev = g.s.players[(i - 1 + g.s.players.length) % g.s.players.length].id;
  g.setCurrent(prev);
  g.s.turn.phase = 'end';
  g.s.turn.extraRoll = false;
  g.do({ type: 'endTurn', player: prev });
  return g;
}

export function has(events: GameEvent[], type: string, match: Record<string, unknown> = {}): boolean {
  return events.some((e) => e.type === type && Object.entries(match).every(([k, v]) => e[k] === v));
}
