/** Sốt đất on screen: the round, the factor now and the next one, the raised rents, the announcement. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createGame, dataFor, publicView, type GameEvent, type GameState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { TileDetail } from '../src/components/TileDetail';
import { formatEvent, money, t } from '../src/i18n/vi';
import { D } from '../src/lib/gameData';
import { nextTip, TIP_IDS } from '../src/lib/tutorial';
import { setViewMode } from '../src/lib/viewPref';
import type { RoomView } from '../src/net/protocol';
import { soundsFor } from '../src/sound/sound';
import { initialState, receiveGame, store } from '../src/store';

const sent: { type: string; payload?: unknown }[] = [];
vi.mock('../src/net/connection', async (original) => ({
  ...(await original<typeof import('../src/net/connection')>()),
  send: (type: string, payload?: unknown) => void sent.push({ type, payload }),
  act: () => undefined,
  reconnect: async () => false,
}));

const rule = D.economy.landRush!;
const room = (patch: Partial<RoomView> = {}): RoomView => ({
  code: 'ABC234', phase: 'playing', you: 'u1', spectators: 0, picking: null,
  settings: { board: 'auto', characters: false, scholarshipFund: true, buildingLimit: true, landRush: true, maxPlayers: 8, allowSpectators: true, teams: 0, draft: 'pick' },
  seats: [1, 2].map((i) => ({ id: `u${i}`, name: `Tên ${i}`, host: i === 1, ready: true, character: null, connected: true, control: 'human' as const, botReason: null, team: null })),
  ...patch,
});
const at = (round: number, landRush = true): GameState => {
  const { state } = createGame({ players: [{ id: 'u1' }, { id: 'u2' }], seed: 3, config: { characters: false, landRush } });
  state.turn.round = round;
  return state;
};
const show = (s: GameState, events: GameEvent[] = []) => {
  store.set({ room: room() });
  act(() => receiveGame({ state: publicView(s), events, clock: null }));
  render(<App />);
};

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  act(() => store.set(initialState));
  store.reset();
  localStorage.clear();
  sent.length = 0;
});

describe('middle of the board', () => {
  const line = () => document.querySelector('.land-rush-line')?.textContent ?? null;

  it('says the round, when it starts, then the factor and the next rise', () => {
    show(at(3));
    expect(document.querySelector('.center-turn')!.textContent).toContain(t.board.round(3));
    expect(line()).toContain(t.board.landRushSoon({ round: rule.fromRound, factor: 1 + rule.step }));
    act(() => receiveGame({ state: publicView(at(rule.fromRound)), events: [], clock: null }));
    expect(line()).toContain(t.board.landRush(1 + rule.step, { round: rule.fromRound + rule.everyRounds, factor: 1 + 2 * rule.step }));
  });

  it('says nothing in a game without it', () => {
    show(at(rule.fromRound, false));
    expect(line()).toBeNull();
  });

  it('announces a rise for a few seconds, with a drum and a line in the log', () => {
    vi.useFakeTimers();
    const e: GameEvent = { type: 'landRush', factor: 2, round: rule.fromRound };
    show(at(rule.fromRound - 1));
    expect(screen.queryByText(t.landRush.title(2))).toBeNull();
    act(() => receiveGame({ state: publicView(at(rule.fromRound)), events: [e], clock: null }));
    expect(screen.getByText(t.landRush.title(2))).toBeTruthy();
    act(() => void vi.advanceTimersByTime(6000));
    expect(screen.queryByText(t.landRush.title(2))).toBeNull();
    expect(soundsFor([e], 'u1')).toEqual(['drum']);
    expect(formatEvent(e, { name: String })).toContain('×2');
  });
});

describe('tile details', () => {
  it('list the rents as they are charged now', () => {
    const pos = D.board.findIndex((x) => x.ref === 'P01');
    const { base, hotel } = D.ownables.P01.rent!;
    const open = (s: GameState) => render(<TileDetail pos={pos} state={publicView(s)} room={room()} onClose={() => undefined} />);
    open(at(1));
    expect(screen.getByText(money(hotel))).toBeTruthy();
    cleanup();
    open(at(rule.fromRound));
    expect(screen.getByText(money(hotel * 2))).toBeTruthy();
    expect(screen.getByText(money(base))).toBeTruthy(); // alone it earns what it always did
    expect(screen.getByText(money(base * 2 * D.economy.monopolyBaseRentMultiplier))).toBeTruthy();
    expect(document.querySelector('.tile-rush')!.textContent).toContain(t.tile.landRush(2));
    // What does not change: the price.
    expect(screen.getByText(money(D.ownables.P01.price))).toBeTruthy();
  });
});

/** A full group and two lone tiles for u1. */
const hoard = (round: number) => {
  const s = at(round);
  for (const id of D.groups[D.ownables.P01.group!].properties) s.ownables[id] = { owner: 'u1', mortgaged: false, level: 0 };
  for (const id of ['P03', 'P22']) s.ownables[id] = { owner: 'u1', mortgaged: false, level: 0 };
  return s;
};

describe('which tiles rise, and thuế đầu cơ', () => {
  const detail = (s: GameState, ref: string) =>
    render(<TileDetail pos={D.board.findIndex((x) => x.ref === ref)} state={publicView(s)} room={room()} onClose={() => undefined} />);

  it('the flame stands on the full set only; a lone tile says why not, and what its owner pays for keeping it', () => {
    show(hoard(rule.fromRound));
    const fire = [...document.querySelectorAll('.tile')].filter((x) => [...x.querySelectorAll('.tile-signs [title]')].some((s) => s.querySelector('.print') && s.getAttribute('title') === t.tile.landRushOn(1 + rule.step)));
    expect(fire.length).toBe(D.groups[D.ownables.P01.group!].properties.length);
    cleanup();
    detail(hoard(rule.fromRound), 'P01');
    expect(document.querySelector('.modal')!.textContent).toContain(t.tile.landRushOn(1 + rule.step));
    cleanup();
    detail(hoard(rule.fromRound), 'P22');
    expect(document.querySelector('.modal')!.textContent).toContain(t.tile.landRushLone);
    expect(document.querySelector('.modal')!.textContent).toContain(t.tile.speculation(money(Math.ceil(D.ownables.P22.price * D.economy.speculationTax!))));
  });

  it('the player list tells the whole table, shortly before it starts and while it lasts', () => {
    const sum = money(['P03', 'P22'].reduce((a, id) => a + Math.ceil(D.ownables[id].price * D.economy.speculationTax!), 0));
    show(hoard(rule.fromRound));
    expect(screen.getAllByText(t.board.speculation(sum, 2))).toHaveLength(1);
    act(() => receiveGame({ state: publicView(hoard(rule.fromRound - 2)), events: [], clock: null }));
    expect(screen.getByText(t.board.speculationSoon(sum, 2, rule.fromRound))).toBeTruthy();
    act(() => receiveGame({ state: publicView(hoard(2)), events: [], clock: null }));
    expect(document.querySelector('.player-extra')).toBeNull();
  });

  it('the hint names when lone land follows, and the tax', () => {
    const hint = t.lobby.landRushHint(rule);
    expect(hint).toContain(String(rule.fromRound + D.economy.landRushLoneLag! * rule.everyRounds));
    expect(hint).toContain(`${D.economy.speculationTax! * 100}%`);
  });
});

describe('lobby setting', () => {
  it('the host turns it on or off and reads what it does', () => {
    store.set({ room: room({ phase: 'lobby' }) });
    render(<App />);
    expect(screen.getByText(t.lobby.landRushHint(rule))).toBeTruthy();
    fireEvent.click(screen.getByLabelText(t.lobby.landRush));
    expect(sent).toContainEqual({ type: 'setConfig', payload: { landRush: false } });
  });

  it('reads the board the room will play on: it starts earlier on the bigger boards', () => {
    const big = dataFor('large').economy.landRush!;
    expect(big.fromRound).not.toBe(rule.fromRound);
    store.set({ room: room({ phase: 'lobby', settings: { ...room().settings, board: 'large' } }) });
    render(<App />);
    expect(screen.getByText(t.lobby.landRushHint(big))).toBeTruthy();
    cleanup();
    // 'auto' goes by the number of seats, as the server does when the game starts.
    const seven = Array.from({ length: 7 }, (_, i) => ({ ...room().seats[0], id: `u${i + 1}`, host: i === 0 }));
    store.set({ room: room({ phase: 'lobby', seats: seven }) });
    render(<App />);
    expect(screen.getByText(t.lobby.landRushHint(big))).toBeTruthy();
  });
});

describe('tutorial', () => {
  it('is explained shortly before it starts, not at the beginning', () => {
    const seen = new Set(TIP_IDS.filter((id) => id !== 'landRush'));
    const tip = (s: GameState) => {
      const state = publicView(s);
      return nextTip({ state, self: state.players[0], myTurn: true, events: [], name: String }, 'game', seen);
    };
    expect(tip(at(1))).toBeNull();
    expect(tip(at(rule.fromRound, false))).toBeNull();
    expect(tip(at(rule.fromRound - 2))?.params).toMatchObject({ started: false, round: rule.fromRound, factor: 2 });
    expect(tip(at(rule.fromRound + 1))?.params).toMatchObject({ started: true, factor: 2 });
  });
});
