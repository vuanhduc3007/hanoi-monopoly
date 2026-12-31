import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createGame, publicView, type GameEvent } from '@hanoi-monopoly/engine';
import { App } from '../src/App';
import { FIGURES } from '../src/art/figures';
import { bigMomentsFrom } from '../src/components/Celebration';
import { charName, money, t, tileName } from '../src/i18n/vi';
import { D } from '../src/lib/gameData';
import type { GameStats, RoomView } from '../src/net/protocol';
import { storyOf } from '../src/screens/GameOver';
import { soundsFor } from '../src/sound/sound';
import { receiveGame, store } from '../src/store';

const sent: { type: string; payload: unknown }[] = [];
let first = true;
vi.mock('../src/net/connection', () => ({
  send: (type: string, payload: unknown) => sent.push({ type, payload }),
  act: (action: unknown) => sent.push({ type: 'action', payload: { action } }),
  reconnect: async () => false,
  firstVisit: () => first,
  playFirstGame: async (name: string, character: string) => void sent.push({ type: 'first', payload: { name, character } }),
  takeSeat: (seat: string) => void sent.push({ type: 'takeSeat', payload: { seat } }),
  retryNow: () => undefined,
  wakeServer: () => undefined,
  invitedRoom: () => '',
  leftRoom: () => '',
  leaveRoom: async () => undefined,
  createRoom: async () => undefined,
  joinRoom: async () => undefined,
  savedName: () => '',
  setTutorial: () => undefined,
  copyText: async () => true,
  inviteLink: (code: string) => `https://test.example/?room=${code}`,
}));

afterEach(() => {
  cleanup();
  store.reset();
  sent.length = 0;
  first = true;
});

const room = (patch: Partial<RoomView> = {}): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  you: 'u1',
  seats: [
    { id: 'u1', name: 'Lan', bot: null, host: true, ready: true, character: null, connected: true, control: 'human', botReason: null, team: null },
    { id: 'u2', name: null, bot: 1, host: false, ready: true, character: null, connected: true, control: 'bot', botReason: null, team: null },
  ],
  spectators: 0,
  picking: null,
  ...patch,
});

describe('Ván đầu tiên', () => {
  it('a first visit asks "Bạn muốn làm ai?" on four hanging scrolls; Chơi ngay plays the one chosen', () => {
    render(<App />);
    expect(screen.getByText(t.first.who)).toBeTruthy();
    for (const id of D.config.firstGame!.starters) expect(screen.getByText(charName(id))).toBeTruthy();
    const scroll = (id: string) => screen.getByRole<HTMLInputElement>('radio', { name: new RegExp(charName(id)) });
    expect(scroll('C10').checked).toBe(true);
    fireEvent.click(screen.getByText(charName('C21')));
    expect(scroll('C21').checked).toBe(true);
    expect(scroll('C10').checked).toBe(false);
    // One tap to play: no name to think of.
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByText(t.first.play(charName('C21'))));
    expect(sent).toContainEqual({ type: 'first', payload: { name: '', character: 'C21' } });
  });

  it('every character offered has a figure on its scroll and a line about the skill', () => {
    for (const id of D.config.firstGame!.starters) {
      expect(FIGURES[id], id).toBeTruthy();
      expect(t.first.starters[id], id).toBeTruthy();
    }
  });

  it('a slow server shows the wait and a way out in place of the button; an error is said', () => {
    store.set({ conn: 'connecting' });
    render(<App />);
    expect(screen.getByText(t.home.giveUp)).toBeTruthy();
    expect(screen.queryByText(t.first.play(charName('C10')))).toBeNull();
    cleanup();
    store.reset();
    store.set({ error: 'CONNECT' });
    render(<App />);
    expect(screen.getByRole('alert').textContent).toBe(t.errors.CONNECT);
  });

  it('"Chơi với bạn bè" leads to the usual home page; next visits open there', () => {
    render(<App />);
    fireEvent.click(screen.getByText(t.first.friends));
    expect(screen.getByText(t.home.create)).toBeTruthy();
    cleanup();
    first = false;
    render(<App />);
    expect(screen.queryByText(t.first.who)).toBeNull();
  });
});

describe('big moments', () => {
  it('đủ bộ, a big rent, the first rent and a knock-out', () => {
    const start = D.economy.startingCash;
    const events: GameEvent[] = [
      { type: 'groupCompleted', player: 'u1', group: 'brown' },
      { type: 'payment', kind: 'rent', from: 'u2', to: { id: 'u1' }, amount: 10, reason: 'P01' },
      { type: 'payment', kind: 'rent', from: 'u2', to: { id: 'u1' }, amount: 10, reason: 'P01' },
      { type: 'payment', kind: 'rent', from: 'u1', to: { id: 'u2' }, amount: Math.ceil(start * 0.2), reason: 'P22' },
      { type: 'bankrupt', player: 'u2', creditor: 'u1', paid: 50, kind: 'rent', reason: 'P21' },
    ];
    const big = bigMomentsFrom(events, 'u1', false);
    expect(big.map((b) => b.kind)).toEqual(['set', 'rent', 'rent', 'ko']);
    expect(big[1]).toMatchObject({ toMe: true, group: 'first', amount: 10 });
    expect(big[2]).toMatchObject({ toMe: false, size: 'huge' });
    expect(big[3]).toMatchObject({ player: 'u2', other: 'u1', tile: 'P21' });
    // Others' small rents are nobody's moment.
    expect(bigMomentsFrom([{ type: 'payment', kind: 'rent', from: 'u2', to: { id: 'u3' }, amount: start, reason: 'P22' }], 'u1', true)).toEqual([]);
  });

  it('fireworks for the winner and the onlookers only', () => {
    const end: GameEvent = { type: 'gameOver', winner: 'u2' };
    expect(soundsFor([end], 'u1')).not.toContain('fireworks');
    expect(soundsFor([end], 'u2')).toContain('fireworks');
    expect(soundsFor([end], null)).toContain('fireworks');
  });
});

describe('results', () => {
  const stats: GameStats = {
    rentPaid: {},
    rentEarned: {},
    rentByTile: {},
    knockouts: [{ player: 'u2', by: 'u1', tile: 'P21', amount: 600, round: 30 }, { player: 'u1', by: 'u3', tile: 'P22', amount: 90, round: 58 }],
    peak: { u1: { worth: 4200, round: 40 } },
    offered: { u1: { round: 12, by: 'u3' } },
    earnedByTile: { u1: { P21: 1300, P01: 20 } },
    rounds: 70,
  };
  it('tell the player their own story, each line true', () => {
    const state = { players: [], ownables: {} };
    const story = storyOf('u1', 2, 4, false, stats, room(), state);
    const lines = story.map((l) => l.text);
    expect(lines[0]).toBe(t.over.line(2, 4, 58, 1));
    expect(lines).toContain(t.over.knockout(tileName('P21'), t.over.you, money(600)));
    expect(lines).toContain(t.over.peak(money(4200), 40));
    expect(lines).toContain(t.over.bestMine(tileName('P21'), money(1300)));
    expect(story.map((l) => l.print)).toEqual([undefined, 'bang', 'crown', 'ingot', 'lantern']);
    expect(lines.join('')).not.toMatch(/\p{Extended_Pictographic}/u);
    // A winner gets no advice.
    expect(storyOf('u1', 1, 4, true, stats, room(), state).some((l) => l.print === 'lantern')).toBe(false);
  });

  it('Ván nữa starts the next game for the host; the own row is marked', () => {
    const { state } = createGame({ players: [{ id: 'u1' }, { id: 'u2' }], seed: 3 });
    const view = publicView({ ...state, status: 'over', winner: 'u2', ranking: [{ player: 'u2', score: 9 }, { player: 'u1', score: 3 }] });
    store.set({
      room: room({ phase: 'lobby' }),
      lastResult: { over: { winner: 'u2', ranking: view.ranking, seed: 3, stats }, state: view, room: room() },
    });
    render(<App />);
    expect(screen.getByText(t.over.second)).toBeTruthy();
    expect(document.querySelector('.fireworks')).toBeNull();
    expect(document.querySelector('tr.me')).toBeTruthy();
    fireEvent.click(screen.getByText(t.over.again));
    expect(sent).toContainEqual({ type: 'start', payload: undefined });
  });
});

describe('offers and seats', () => {
  it('an offer to me is a card on the game screen: Đồng ý / Trả giá / Từ chối', () => {
    first = false;
    const { state } = createGame({ players: [{ id: 'u1' }, { id: 'u2' }], seed: 3 });
    state.ownables.P01.owner = 'u2';
    state.ownables.P02.owner = 'u1';
    state.ownables.P03.owner = 'u1';
    state.trades = [{ id: 't1', from: 'u2', to: 'u1', offer: { cash: 0, properties: ['P01'], jailCards: [] }, request: { cash: 0, properties: ['P03'], jailCards: [] }, unmortgage: [] }];
    store.set({ room: room(), conn: 'connected' });
    receiveGame({ state: publicView(state), events: [], clock: null });
    render(<App />);
    expect(screen.getByText(t.trade.wants(t.botName(1)))).toBeTruthy();
    fireEvent.click(screen.getByText(t.trade.accept));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'respondTrade', tradeId: 't1', accept: true, unmortgage: [] } } });
  });

  it('a friend arriving during the game may sit down in a computer player’s seat', () => {
    first = false;
    const { state } = createGame({ players: [{ id: 'u1' }, { id: 'u2' }], seed: 3 });
    store.set({ room: room({ you: null }), conn: 'connected', role: 'spectator' });
    receiveGame({ state: publicView(state), events: [], clock: null });
    render(<App />);
    fireEvent.click(screen.getByText(t.late.take(t.botName(1), money(state.players[1].cash))));
    expect(sent).toContainEqual({ type: 'takeSeat', payload: { seat: 'u2' } });
  });

  it('back after a computer played for me: "Trong lúc bạn vắng"', () => {
    first = false;
    const { state } = createGame({ players: [{ id: 'u1' }, { id: 'u2' }], seed: 3 });
    store.set({ room: room(), conn: 'connected', away: { rounds: 3, cashBefore: 1500, cash: 1320, gained: ['P01'], lost: [] } });
    receiveGame({ state: publicView(state), events: [], clock: null });
    render(<App />);
    expect(screen.getByText(t.away.rounds(3))).toBeTruthy();
    expect(screen.getByText(t.away.cash(money(1500), money(1320)))).toBeTruthy();
  });
});
