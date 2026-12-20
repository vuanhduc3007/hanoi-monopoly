import { describe, expect, it } from 'vitest';
import { applyAction, createGame, publicView, salaryOnBoard, type GameState } from '@hanoi-monopoly/engine';
import { t } from '../src/i18n/vi';
import { D, setBoard } from '../src/lib/gameData';
import { nextTip, TIP_IDS, TIPS, type TipCtx, type TipScope } from '../src/lib/tutorial';

function game(mutate?: (s: GameState) => void) {
  const { state } = createGame({ players: [{ id: 'u1' }, { id: 'u2' }], seed: 3, config: { characters: false } });
  state.turn.current = 0;
  mutate?.(state);
  return state;
}

function ctx(s: GameState, you = 'u1'): TipCtx {
  const state = publicView(s);
  return {
    state,
    self: state.players.find((p) => p.id === you)!,
    myTurn: state.players[state.turn.current].id === you,
    events: [],
    name: (id) => (id ? `Người ${id}` : ''),
  };
}

const tip = (c: TipCtx, seen: string[] = [], scope: TipScope = 'game') => nextTip(c, scope, new Set(seen))?.tip.id ?? null;

describe('tutorial tips', () => {
  it('every tip has a Vietnamese text that renders with its parameters', () => {
    const c = ctx(game());
    for (const x of TIPS) {
      const text = t.tutorial.tips[x.id];
      expect(text, x.id).toBeTypeOf('function');
      // Fill every parameter a tip may use with something printable.
      const sample = { tile: 'P01', group: Object.keys(D.groups)[0], characters: 'C01,C04', owner: 'A', from: 'B', host: 'C' };
      const out = text({ fine: 50, turns: 3, round: 25, factor: 2, every: 10, rate: 50, interest: 10, hotelAt: 4, cash: 5, ...(x.when(c) ?? {}), ...sample, price: 60, amount: 10, cost: 50, count: 2 });
      expect(out.title.length, x.id).toBeGreaterThan(0);
      expect(out.body.join(' '), x.id).not.toMatch(/undefined|NaN/);
    }
    expect(new Set(TIP_IDS).size).toBe(TIPS.length);
  });

  it('starts with the welcome, then asks for the roll on your turn and explains waiting otherwise', () => {
    const s = game();
    expect(tip(ctx(s))).toBe('welcome');
    expect(tip(ctx(s), ['welcome'])).toBe('roll');
    expect(tip(ctx(s, 'u2'), ['welcome'])).toBe('waiting');
  });

  it('the welcome names the salary this player really gets: characters and bigger boards change it', () => {
    const welcome = (character: string | null, board: 'standard' | 'extended') => {
      const { state } = createGame({ players: [{ id: 'u1', character }, { id: 'u2' }], seed: 3, config: { board } });
      return nextTip(ctx(state), 'game', new Set())!.params as { salary: number };
    };
    const salary = salaryOnBoard(D, D.economy.goSalary); // 250 on 40 tiles
    expect(welcome(null, 'standard').salary).toBe(salary);
    expect(welcome('C01', 'standard').salary).toBeGreaterThan(salary);
    setBoard('extended'); // as the store does when the game arrives
    try {
      expect(welcome(null, 'extended').salary).toBeGreaterThan(salary);
    } finally {
      setBoard('standard');
    }
  });

  it('a buy decision comes before everything else and says whether you can afford it', () => {
    const s = game((g) => {
      g.riggedDice = [1, 2]; // GO → tile 3
    });
    let after = applyAction(s, { type: 'roll', player: 'u1' }).state;
    while (after.pending?.type === 'postRoll') after = applyAction(after, { type: 'confirmRoll', player: 'u1' }).state;
    if (after.pending?.type !== 'buy') return; // board layout without a purchase there: nothing to check
    const n = nextTip(ctx(after), 'game', new Set());
    expect(n?.tip.id).toBe('buy');
    expect(n?.params).toMatchObject({ afford: true });
  });

  it('a full colour group with no houses points at Tài sản; one tile short points at Giao dịch', () => {
    const [g, def] = Object.entries(D.groups).find(([, x]) => x.properties.length >= 2)!;
    const seen = ['welcome', 'roll', 'endTurn', 'tileInfo', 'skill'];
    const full = game((s) => {
      for (const id of def.properties) s.ownables[id].owner = 'u1';
      s.turn.phase = 'end';
    });
    const n = nextTip(ctx(full), 'game', new Set(seen));
    expect(n?.tip.id).toBe('fullGroup');
    expect(n?.params.group).toBe(g);
    expect(n?.tip.target).toBe('assets');
    const short = game((s) => {
      def.properties.forEach((id, i) => (s.ownables[id].owner = i === 0 ? 'u2' : 'u1'));
      s.turn.phase = 'end';
    });
    expect(nextTip(ctx(short), 'game', new Set(seen))?.tip.id).toBe('nearGroup');
  });

  it('two of three tiles: building a first house is pointed out; so is mortgaged land on sale', () => {
    const [g, def] = Object.entries(D.groups).find(([, x]) => x.properties.length === 3)!;
    const seen = ['welcome', 'roll', 'endTurn', 'tileInfo', 'skill'];
    const early = game((s) => {
      for (const id of def.properties.slice(0, 2)) s.ownables[id].owner = 'u1';
      s.turn.phase = 'end';
    });
    const n = nextTip(ctx(early), 'game', new Set(seen));
    expect(n?.tip.id).toBe('earlyBuild');
    expect(n?.params).toMatchObject({ group: g, held: 2, size: 3 });
    const sale = game((s) => {
      s.ownables[def.properties[0]] = { owner: 'u2', mortgaged: true, level: 0, redeem: { owner: 'u2', since: 1, turns: 1 } };
      s.turn.phase = 'end';
    });
    const m = nextTip(ctx(sale), 'game', new Set(seen));
    expect(m?.tip.id).toBe('mortgageSale');
    expect(m?.params).toMatchObject({ tile: def.properties[0], owner: 'Người u2' });
    // Still the owner's time to redeem: no tip.
    sale.ownables[def.properties[0]].redeem!.turns = 0;
    expect(nextTip(ctx(sale), 'game', new Set(seen))?.tip.id).not.toBe('mortgageSale');
  });

  it('an incoming trade offer is pointed out', () => {
    const s = game((g) => {
      const mineId = Object.keys(g.ownables)[0];
      g.ownables[mineId].owner = 'u2';
    });
    const id = Object.keys(s.ownables)[0];
    const r = applyAction(s, {
      type: 'proposeTrade',
      player: 'u2',
      to: 'u1',
      offer: { cash: 0, properties: [id], jailCards: [] },
      request: { cash: 10, properties: [], jailCards: [] },
    });
    expect(tip(ctx(r.state), ['welcome'])).toBe('incomingTrade');
  });

  it('panels have their own intro; nothing shows once seen, or for a bankrupt player', () => {
    const s = game();
    expect(tip(ctx(s), [], 'assets')).toBe('assetsIntro');
    expect(tip(ctx(s), [], 'trade')).toBe('tradeIntro');
    expect(tip(ctx(s), ['assetsIntro'], 'assets')).toBeNull();
    const out = game((g) => (g.players[0].bankrupt = true));
    expect(tip(ctx(out))).toBeNull();
  });
});
