/** Home and lobby: getting a table together — friends, computer players, invitations. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { t } from '../src/i18n/vi';
import { D } from '../src/lib/gameData';
import { nameOf } from '../src/lib/selectors';
import type { RoomView, SeatView } from '../src/net/protocol';
import { store } from '../src/store';

const calls: unknown[][] = [];
let invite = '';
let left = '';
vi.mock('../src/net/connection', () => ({
  send: (type: string, payload?: unknown) => void calls.push(['send', type, payload]),
  act: () => undefined,
  reconnect: async () => false,
  retryNow: () => void calls.push(['retryNow']),
  wakeServer: () => void calls.push(['wakeServer']),
  serverPage: () => 'https://far.example',
  leaveRoom: async () => void calls.push(['leaveRoom']),
  createRoom: async (...a: unknown[]) => void calls.push(['createRoom', ...a]),
  joinRoom: async (...a: unknown[]) => void calls.push(['joinRoom', ...a]),
  savedName: () => 'Đức',
  invitedRoom: () => invite,
  leftRoom: () => left,
  setTutorial: () => undefined,
  copyText: async (text: string) => {
    calls.push(['copyText', text]);
    return true;
  },
  inviteLink: (code: string) => `https://play.example/?room=${code}`,
}));

beforeEach(() => {
  calls.length = 0;
  invite = '';
  left = '';
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  store.reset();
});

const seat = (id: string, patch: Partial<SeatView> = {}): SeatView => ({
  id, name: `Tên ${id}`, bot: null, host: id === 'u1', ready: id === 'u1', character: null, connected: true, control: 'human', botReason: null, team: null, ...patch,
});
const bot = (id: string, n: number, patch: Partial<SeatView> = {}) => seat(id, { name: null, bot: n, ready: true, control: 'bot', ...patch });
function lobby(seats: SeatView[], you = 'u1', settings: Partial<RoomView['settings']> = {}) {
  store.set({
    conn: 'connected',
    room: {
      code: 'ABC234',
      phase: 'lobby',
      settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick', ...settings },
      you,
      seats,
      spectators: 0,
      picking: null,
    },
  });
  render(<App />);
}
const startButton = () => screen.getByText(t.lobby.start) as HTMLButtonElement;
const rowButton = (name: string) => screen.getByText(name).closest('.player')!.querySelector<HTMLButtonElement>('.kick')!;

describe('home', () => {
  it('"Chơi với máy" opens a table with computer players; Enter in the name field creates a room', () => {
    render(<App />);
    fireEvent.click(screen.getByText(t.home.solo));
    expect(calls).toContainEqual(['createRoom', 'Đức', D.config.room.soloBots]);
    fireEvent.submit(screen.getByText(t.home.create).closest('form')!);
    expect(calls).toContainEqual(['createRoom', 'Đức', 0]);
  });

  it('the server is woken up while the player is still typing their name', () => {
    render(<App />);
    expect(calls).toContainEqual(['wakeServer']);
  });

  it('a sleeping server is announced at once, without pressing anything; then that it is ready', () => {
    render(<App />);
    expect(document.querySelector('.home-server')).toBeNull();
    act(() => store.set({ server: 'waking' }));
    expect(screen.getByText(t.home.serverWaking)).toBeTruthy();
    expect((screen.getByText(t.home.create) as HTMLButtonElement).disabled).toBe(false);
    act(() => store.set({ server: 'ready' }));
    expect(screen.getByText(t.home.serverReady)).toBeTruthy();
  });

  it('a server that will not wake by itself: a button opens its own page, also while waiting to get in', () => {
    render(<App />);
    for (const conn of ['idle', 'connecting'] as const) {
      act(() => store.set({ conn, server: 'stuck' }));
      const open = screen.getByText(t.home.openServer) as HTMLAnchorElement;
      expect([open.href, open.target]).toEqual(['https://far.example/', '_blank']);
      expect(document.querySelector('.home-server')).toBeNull();
    }
    act(() => store.set({ conn: 'idle', server: 'ready' }));
    expect(screen.queryByText(t.home.openServer)).toBeNull();
  });

  it('an invitation: joining comes first, the code is already there', () => {
    invite = 'ABC234';
    render(<App />);
    expect(screen.getByText('ABC234')).toBeTruthy();
    expect(document.querySelector('.code-input')).toBeNull();
    const join = screen.getByText(t.home.join);
    expect(join.className).toContain('primary');
    expect(screen.getByText(t.home.create).className).not.toContain('primary');
    fireEvent.submit(join.closest('form')!);
    expect(calls).toContainEqual(['joinRoom', 'ABC234', 'Đức', false]);
  });

  it('an invitation to a room that is gone, or was left, gives the normal home screen', () => {
    invite = 'ABC234';
    store.set({ conn: 'error', error: 'ROOM_NOT_FOUND' });
    render(<App />);
    expect(screen.getByRole('alert').textContent).toBe(t.errors.ROOM_NOT_FOUND);
    expect(screen.getByText(t.home.create).className).toContain('primary');
    cleanup();
    store.reset();
    left = 'ABC234';
    render(<App />);
    expect(screen.getByText(t.home.create).className).toContain('primary');
  });

  it('a sleeping server: after a few seconds the wait is explained, and can be given up', () => {
    vi.useFakeTimers();
    store.set({ conn: 'connecting' });
    render(<App />);
    expect(screen.getByText(t.home.connecting)).toBeTruthy();
    act(() => void vi.advanceTimersByTime(6_000));
    expect(screen.getByText(t.home.waking)).toBeTruthy();
    fireEvent.click(screen.getByText(t.home.giveUp));
    expect(calls).toContainEqual(['leaveRoom']);
  });

  it('every reason for not getting in has a text of its own', () => {
    const reasons = ['CONNECT', 'ROOM_NOT_FOUND', 'ROOM_GONE', 'REPLACED', 'KICKED', 'ROOM_FULL', 'GAME_STARTED', 'NO_SEAT'];
    for (const why of reasons) expect(t.errors[why], why).toBeTruthy();
    expect(new Set(reasons.map((why) => t.errors[why])).size).toBe(reasons.length);
  });

  it('a lost connection: the game stays on screen, with "Thử lại ngay" and the way home', () => {
    store.set({ conn: 'reconnecting' });
    render(<App />);
    fireEvent.click(screen.getByText(t.home.retryNow));
    expect(calls).toContainEqual(['retryNow']);
    fireEvent.click(screen.getByText(t.home.toHome));
    expect(calls).toContainEqual(['leaveRoom']);
  });
});

describe('computer players in the lobby', () => {
  it('the host adds and removes them with one click; they have names and a tag', () => {
    lobby([seat('u1'), bot('u2', 1), bot('u3', 2)]);
    expect(screen.getByText(t.botName(1))).toBeTruthy();
    expect(screen.getAllByText(t.computer)).toHaveLength(2);
    expect(startButton().disabled).toBe(false);
    fireEvent.click(screen.getByText(t.lobby.addBot));
    expect(calls).toContainEqual(['send', 'addBot', undefined]);
    fireEvent.click(rowButton(t.botName(2)));
    expect(calls).toContainEqual(['send', 'kick', { seat: 'u3' }]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('only the host sees the button, and only while a seat is free', () => {
    lobby([seat('u1'), seat('u2')], 'u2');
    expect(screen.queryByText(t.lobby.addBot)).toBeNull();
    cleanup();
    lobby([seat('u1'), bot('u2', 1)], 'u1', { maxPlayers: 2 });
    expect(screen.queryByText(t.lobby.addBot)).toBeNull();
  });

  it('every table size has enough different names', () => {
    const names = Array.from({ length: D.config.room.maxPlayers - 1 }, (_, i) => t.botName(i + 1));
    expect(new Set(names).size).toBe(names.length);
    expect(nameOf({ seats: [bot('u9', 3)] } as unknown as RoomView, 'u9')).toBe(t.botName(3));
  });

  it('alone at the table: says what to do', () => {
    lobby([seat('u1')]);
    expect(startButton().disabled).toBe(true);
    expect(screen.getByText(t.lobby.alone)).toBeTruthy();
  });
});

describe('somebody lost the connection in the lobby', () => {
  it('and never got ready: the others can start; their seat is freed without a ban', () => {
    lobby([seat('u1'), seat('u2', { ready: true }), seat('u3', { connected: false })]);
    expect(startButton().disabled).toBe(false);
    fireEvent.click(rowButton('Tên u3'));
    expect(screen.getByRole('dialog', { name: t.lobby.freeTitle('Tên u3') })).toBeTruthy();
    expect(screen.queryByText(t.lobby.kickBody)).toBeNull();
    fireEvent.click(screen.getByText(t.lobby.freeConfirm));
    expect(calls).toContainEqual(['send', 'kick', { seat: 'u3' }]);
  });

  it('but somebody who is here and not ready still holds the start; alone is not enough', () => {
    lobby([seat('u1'), seat('u2'), seat('u3', { connected: false, ready: true })]);
    expect(startButton().disabled).toBe(true);
    cleanup();
    lobby([seat('u1'), seat('u2', { connected: false })]);
    expect(startButton().disabled).toBe(true);
  });

  it('teams are counted over those who will play', () => {
    const seats = [seat('u1', { team: 0 }), seat('u2', { team: 1, ready: true }), seat('u3', { team: 1, connected: false }), seat('u4', { team: 1, connected: false })];
    lobby(seats, 'u1', { teams: 2 });
    expect(startButton().disabled).toBe(false);
  });
});

describe('invitations', () => {
  it('carry the link and the code: some browsers do not hand the code over from the link', async () => {
    lobby([seat('u1')]);
    fireEvent.click(screen.getByText(t.lobby.copyLink));
    const text = calls.find((c) => c[0] === 'copyText')![1] as string;
    expect(text).toContain('https://play.example/?room=ABC234');
    expect(text.replace(/https?:\S+/, '')).toContain('ABC234');
    expect(await screen.findByText(t.lobby.copied)).toBeTruthy();
  });

  it('go through the share sheet on phones', async () => {
    const share = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, share });
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener: () => undefined, removeEventListener: () => undefined }));
    lobby([seat('u1')]);
    fireEvent.click(screen.getByText(t.lobby.share));
    expect(share).toHaveBeenCalledWith({ text: expect.stringContaining('room=ABC234') });
    cleanup();
    vi.unstubAllGlobals();
    // A computer: the copy button only.
    lobby([seat('u1')]);
    expect(screen.queryByText(t.lobby.share)).toBeNull();
  });
});
