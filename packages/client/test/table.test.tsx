/** What a player sees and hears at the table: cash, news and quick chat on a phone; being called back to the game. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createGame, publicView, type GameEvent, type GameState, type PublicState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { number, t, teamName } from '../src/i18n/vi';
import { alertsFor, roomAlertsFor } from '../src/lib/alerts';
import { setViewMode } from '../src/lib/viewPref';
import type { RoomView } from '../src/net/protocol';
import { setMuted } from '../src/sound/sound';
import { initialState, receiveChat, receiveGame, store } from '../src/store';

const sent: { type: string; payload?: unknown }[] = [];
vi.mock('../src/net/connection', async (original) => ({
  ...(await original<typeof import('../src/net/connection')>()),
  send: (type: string, payload?: unknown) => void sent.push({ type, payload }),
  act: (action: unknown) => void sent.push({ type: 'action', payload: action }),
  reconnect: async () => false,
}));

/** The server cuts an emote after this many characters. */
const EMOTE_MAX = 32;

const room = (n: number, patch: Partial<RoomView> = {}): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: { mode: 'classic', board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 8, allowSpectators: true, teams: 0, draft: 'pick' },
  you: 'u1',
  seats: Array.from({ length: n }, (_, i) => ({ id: `u${i + 1}`, name: `Tên ${i + 1}`, host: i === 0, ready: true, character: null, connected: true, control: 'human' as const, botReason: null, team: null })),
  spectators: 0,
  picking: null,
  ...patch,
});
const start = (n: number, mutate?: (s: GameState) => void, teams = false): GameState => {
  const chars = ['C08', 'C05', 'C03', 'C02', 'C04', 'C06', 'C07', 'C01'];
  const { state } = createGame({ players: chars.slice(0, n).map((character, i) => ({ id: `u${i + 1}`, character, ...(teams ? { team: i % 2 } : {}) })), seed: 3 });
  state.turn.current = 0;
  mutate?.(state);
  return state;
};
const receive = (s: GameState, events: GameEvent[] = []) => act(() => receiveGame({ state: publicView(s), events, clock: null }));
const ev = (type: string, extra: Record<string, unknown> = {}): GameEvent => ({ type, ...extra });

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setMuted(false);
  act(() => store.set(initialState));
  store.reset();
  localStorage.clear();
  sent.length = 0;
});

describe('when to call a player', () => {
  const view = (mutate?: (s: GameState) => void): PublicState => publicView(start(3, mutate));
  const theirTurn = view((s) => void (s.turn.current = 1));
  const auction = (eligible: string[], bidder: string | null = null) =>
    view((s) => {
      s.turn.current = 1;
      s.pending = { type: 'auction', propertyId: 'P01', highestBid: bidder ? 50 : 0, highestBidder: bidder, eligible, passed: [], floor: 30 } as never;
    });
  const trade = (id: string, from: string, to: string) => ({ id, from, to, offer: { cash: 10, properties: [], jailCards: 0 }, request: { cash: 0, properties: [], jailCards: 0 }, unmortgage: [] }) as never;

  it('their turn starts — nobody else’s', () => {
    expect(alertsFor(theirTurn, view(), [ev('turnStarted', { player: 'u1' })], 'u1')).toEqual(['turn']);
    expect(alertsFor(view(), theirTurn, [ev('turnStarted', { player: 'u2' })], 'u1')).toEqual([]);
    expect(alertsFor(view(), theirTurn, [ev('turnStarted', { player: 'u2' })], null)).toEqual([]);
  });

  it('they are asked something in another player’s turn, once', () => {
    expect(alertsFor(theirTurn, auction(['u1', 'u3']), [], 'u1')).toEqual(['ask']);
    expect(alertsFor(auction(['u1', 'u3']), auction(['u1', 'u3'], 'u3'), [], 'u1')).toEqual([]);
    expect(alertsFor(theirTurn, auction(['u3']), [], 'u1')).toEqual([]);
    const bill = view((s) => {
      s.turn.current = 1;
      s.pending = { type: 'liquidation', player: 'u1', amount: 500 } as never;
    });
    expect(alertsFor(theirTurn, bill, [], 'u1')).toEqual(['ask']);
    expect(alertsFor(theirTurn, bill, [], 'u3')).toEqual([]);
  });

  it('a decision in their own turn needs no call: they are playing', () => {
    const buying = view((s) => void (s.pending = { type: 'buy', player: 'u1', propertyId: 'P01' } as never));
    expect(alertsFor(view(), buying, [], 'u1')).toEqual([]);
  });

  it('a trade offer comes in: for them or a teammate, once', () => {
    const offered = (from: string, to: string) => view((s) => void (s.turn.current = 1, s.trades = [trade('t1', from, to)]));
    expect(alertsFor(theirTurn, offered('u2', 'u1'), [], 'u1')).toEqual(['trade']);
    expect(alertsFor(offered('u2', 'u1'), offered('u2', 'u1'), [], 'u1')).toEqual([]);
    expect(alertsFor(theirTurn, offered('u1', 'u2'), [], 'u1')).toEqual([]);
    expect(alertsFor(theirTurn, offered('u2', 'u3'), [], 'u1')).toEqual([]);
    const team = (mutate?: (s: GameState) => void) => publicView(start(4, (s) => void (s.turn.current = 1, mutate?.(s)), true));
    expect(alertsFor(team(), team((s) => void (s.trades = [trade('t1', 'u2', 'u3')])), [], 'u1')).toEqual(['trade']);
  });

  it('a page that was reloaded does not ring for what was there already', () => {
    const waiting = publicView(start(3, (s) => void (s.turn.current = 1, s.trades = [trade('t1', 'u2', 'u1')])));
    expect(alertsFor(null, waiting, [], 'u1')).toEqual([]);
  });

  it('before the game: the host starts, their turn to pick a character', () => {
    const lobby = room(3, { phase: 'lobby' });
    const picking = (current: string, draft: 'pick' | 'random' = 'pick') =>
      room(3, { phase: 'picking', settings: { ...lobby.settings, draft }, picking: { order: ['u2', 'u1', 'u3'], current, available: ['C01'], clock: null } });
    expect(roomAlertsFor(lobby, picking('u2'))).toEqual(['start']);
    expect(roomAlertsFor(picking('u2'), picking('u1'))).toEqual(['pick']);
    expect(roomAlertsFor(picking('u1'), picking('u1'))).toEqual([]);
    expect(roomAlertsFor(lobby, picking('u1'))).toEqual(['pick']);
    expect(roomAlertsFor(picking('u2', 'random'), picking('u1', 'random'))).toEqual([]);
    expect(roomAlertsFor(lobby, room(3))).toEqual(['start']);
    expect(roomAlertsFor(lobby, { ...room(3), you: 'spectator' })).toEqual([]);
    expect(roomAlertsFor(null, room(3))).toEqual([]);
  });
});

describe('how a player is called', () => {
  const setup = () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { ...navigator, vibrate });
    store.set({ conn: 'connected', room: room(2) });
    receive(start(2, (s) => void (s.turn.current = 1)));
    render(<App />);
    return vibrate;
  };
  const look = (hidden: boolean) => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const myTurn = () => receive(start(2), [ev('turnStarted', { player: 'u1' })]);

  it('the phone vibrates; a page out of sight says so in its title until it is looked at', () => {
    const vibrate = setup();
    document.title = 'Cờ';
    look(true);
    myTurn();
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(document.title).toContain(t.alerts.turn);
    look(false);
    expect(document.title).toBe('Cờ');
  });

  it('the title stays as it is while the player is looking', () => {
    setup();
    document.title = 'Cờ';
    myTurn();
    expect(document.title).toBe('Cờ');
  });

  it('muted: no vibration either', () => {
    const vibrate = setup();
    setMuted(true);
    myTurn();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('a message from somebody else, not their own', () => {
    const vibrate = setup();
    act(() => receiveChat({ from: 'u1', spectator: false, text: 'tôi', at: 1 }));
    expect(vibrate).not.toHaveBeenCalled();
    act(() => receiveChat({ from: 'u2', spectator: false, text: 'bạn', at: 2 }));
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});

describe('cash under the board (phones)', () => {
  const purses = () => [...document.querySelectorAll<HTMLElement>('.purse')].map((x) => [x.querySelector('.purse-name')!.textContent, x.querySelector('strong')!.textContent]);
  const show = (s: GameState, r = room(s.players.length)) => {
    store.set({ conn: 'connected', room: r });
    receive(s);
    render(<App />);
  };

  it('everybody’s, mine first, then in turn order; whose turn it is stands out', () => {
    const s = start(4, (x) => {
      x.players.forEach((p, i) => (p.cash = 100 * (i + 1)));
      x.players[3].bankrupt = true;
      x.turn.current = 2;
    });
    show(s, { ...room(4), you: 'u2' });
    expect(purses()).toEqual([[t.you, '200'], ['Tên 3', '300'], ['Tên 4', '—'], ['Tên 1', '100']]);
    expect(document.querySelector('.purse-mine')!.textContent).toContain(t.you);
    expect(document.querySelector('.purse-now')!.textContent).toContain('Tên 3');
  });

  it('five digits are set smaller: they ran out of the box when four people share the width', () => {
    show(start(4, (x) => x.players.forEach((p, i) => (p.cash = [9_990, 10_000, 28_880, 500][i]))));
    expect([...document.querySelectorAll('.purse strong')].map((x) => x.className)).toEqual(['', 'long', 'long', '']);
  });

  it('a team shares one wallet: one purse per team', () => {
    const s = start(4, (x) => x.players.forEach((p, i) => (p.cash = i % 2 ? 900 : 700)), true);
    show(s, { ...room(4), you: 'u2' });
    expect(purses()).toEqual([[teamName(1), '900'], [teamName(0), '700']]);
  });

  it('a spectator sees everybody in turn order', () => {
    show(start(2), { ...room(2), you: 'x' });
    expect(purses().map((x) => x[0])).toEqual(['Tên 1', 'Tên 2']);
  });

  it('changes when the piece arrives, not while the dice still roll; a later, shorter move never brings old cash back', () => {
    vi.useFakeTimers();
    const before = start(2, (x) => x.players.forEach((p) => (p.cash = 1000)));
    show(before);
    const after = (mine: number) => ({ ...before, players: before.players.map((p) => (p.id === 'u1' ? { ...p, cash: mine } : p)) });
    const mine = () => purses()[0][1];
    // The board announces its animation in an effect that runs before the strip's.
    const busy = (ms: number, s: GameState) =>
      act(() => {
        store.set({ animUntil: Date.now() + ms });
        receiveGame({ state: publicView(s), events: [], clock: null });
      });
    busy(3000, after(800));
    act(() => void vi.advanceTimersByTime(2900));
    expect(mine()).toBe(number(1000));
    act(() => void vi.advanceTimersByTime(200));
    expect(mine()).toBe(number(800));
    busy(3000, after(700));
    busy(1000, after(600));
    act(() => void vi.advanceTimersByTime(1100));
    expect(mine()).toBe(number(600));
    act(() => void vi.advanceTimersByTime(5000));
    expect(mine()).toBe(number(600));
  });
});

describe('news under the board (phones)', () => {
  it('the last three lines of the log; a tap opens the whole log', () => {
    store.set({ conn: 'connected', room: room(2) });
    receive(start(2), [1, 2, 3, 4].map((i) => ev('salary', { player: 'u2', amount: i * 100 })));
    render(<App />);
    const ticker = document.querySelector<HTMLElement>('.ticker')!;
    expect(ticker.children).toHaveLength(3);
    expect(ticker.lastChild!.textContent).toContain('400');
    expect(document.querySelector('.drawer')!.className).not.toContain('open');
    fireEvent.click(ticker);
    expect(document.querySelector('.drawer')!.className).toContain('open');
    expect(document.querySelector('.ticker')).toBeNull();
  });
});

describe('quick chat', () => {
  const table = () => {
    store.set({ conn: 'connected', room: room(2) });
    receive(start(2));
    render(<App />);
  };

  it('two taps send a ready-made line; a tap elsewhere closes the list', () => {
    table();
    fireEvent.click(screen.getByLabelText(t.emotes.button));
    fireEvent.click(screen.getByText(t.emotes.list[0]));
    expect(sent).toContainEqual({ type: 'emote', payload: { emote: t.emotes.list[0] } });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByLabelText(t.emotes.button));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('every line reaches the others whole', () => {
    for (const text of t.emotes.list) expect(text.length, text).toBeLessThanOrEqual(EMOTE_MAX);
    expect(new Set(t.emotes.list).size).toBe(t.emotes.list.length);
  });

  it('messages show over the board for a few seconds: on a phone the chat is in a closed drawer', () => {
    vi.useFakeTimers();
    table();
    act(() => receiveChat({ from: 'u2', spectator: false, emote: t.emotes.list[0], at: 1 }));
    const bubble = document.querySelector('.bubbles')!;
    expect(bubble.textContent).toContain('Tên 2');
    expect(bubble.textContent).toContain(t.emotes.list[0]);
    act(() => void vi.advanceTimersByTime(6000));
    expect(document.querySelector('.bubbles')).toBeNull();
    expect(document.querySelector('.chat')!.textContent).toContain(t.emotes.list[0]);
  });

  it('a line keeps its name after the writer has left the lobby — it used to become "u2"', () => {
    store.set({ conn: 'connected', room: room(3, { phase: 'lobby' }) });
    render(<App />);
    act(() => receiveChat({ from: 'u2', spectator: false, text: 'chờ tí', at: 1 }));
    act(() => store.set({ room: { ...room(3, { phase: 'lobby' }), seats: room(3).seats.filter((x) => x.id !== 'u2') } }));
    expect(document.querySelector('.chat-line')!.textContent).toBe('Tên 2: chờ tí');
  });
});
