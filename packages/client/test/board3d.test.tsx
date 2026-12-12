/**
 * The 3D board and the WebGL contexts (reported: "đang chơi tự nhảy từ 3D sang 2D",
 * "thỉnh thoảng màn hình trắng xóa"). three.js itself is replaced here: these tests are
 * about who opens, loses and releases a GPU context.
 */
import { act, cleanup, render } from '@testing-library/react';
import { createGame, publicView } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomView } from '../src/net/protocol';
import { receiveGame, store } from '../src/store';

interface FakeStage {
  canvas: HTMLCanvasElement;
  disposed: boolean;
  onContextLost?: () => void;
}
const scenes: FakeStage[] = [];
const showcases: FakeStage[] = [];
/** Makes the fake scene throw, like a bug in the real one. */
let broken = false;

vi.mock('../src/three/webgl', () => ({ hasWebGL: () => true }));
vi.mock('../src/three/boardScene', () => ({
  BoardScene: class {
    disposed = false;
    onContextLost?: () => void;
    constructor(public canvas: HTMLCanvasElement) {
      scenes.push(this);
    }
    resize() {}
    sync() {
      if (broken) throw new Error('scene bug');
      return 0;
    }
    start() {}
    stop() {}
    dispose() {
      this.disposed = true;
    }
  },
}));
vi.mock('../src/three/showcase', () => ({
  Showcase: class {
    disposed = false;
    constructor(public canvas: HTMLCanvasElement) {
      showcases.push(this);
    }
    setSize() {}
    start() {}
    show() {}
    dispose() {
      this.disposed = true;
    }
  },
}));

const { Board } = await import('../src/components/Board');
const { Model3D } = await import('../src/three/Model3D');
const { setViewMode } = await import('../src/lib/viewPref');

const room = {
  code: 'ABC234',
  phase: 'playing',
  settings: { mode: 'classic', board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  you: 'u1',
  seats: ['u1', 'u2'].map((id, i) => ({ id, name: `Người ${i + 1}`, host: i === 0, ready: true, character: null, connected: true, control: 'human', botReason: null, team: null })),
  spectators: 0,
  picking: null,
} as RoomView;

const alive = (list: FakeStage[]) => list.filter((s) => !s.disposed);
const is3d = () => document.querySelector('.board')!.classList.contains('board-3d-on');

async function mountBoard() {
  const { state } = createGame({ players: [{ id: 'u1' }, { id: 'u2' }], seed: 3 });
  store.set({ room, conn: 'connected' });
  receiveGame({ state: publicView(state), events: [], clock: null });
  const ui = render(<Board state={publicView(state)} room={room} onTile={() => undefined} />);
  await vi.waitFor(() => expect(is3d()).toBe(true));
  return ui;
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  });
  setViewMode('3d');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  store.reset();
  localStorage.clear();
  scenes.length = 0;
  showcases.length = 0;
});

describe('the 3D board stays 3D', () => {
  it('a lost GPU context gets a fresh canvas, never the 2D board', async () => {
    await mountBoard();
    vi.useFakeTimers();
    for (let i = 0; i < 4; i++) {
      const last = scenes.at(-1)!;
      act(() => last.onContextLost!());
      await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
      expect(scenes).toHaveLength(i + 2);
      expect(last.disposed).toBe(true);
      expect(is3d()).toBe(true);
      expect(document.querySelectorAll('.piece-2d')).toHaveLength(0);
      // The dead canvas is gone; exactly one live one is left.
      expect(document.querySelectorAll('canvas.board-3d')).toHaveLength(1);
      expect(document.querySelector('canvas.board-3d')).toBe(scenes.at(-1)!.canvas);
      expect(alive(scenes)).toHaveLength(1);
    }
  });

  it('leaving the board releases its context', async () => {
    const ui = await mountBoard();
    ui.unmount();
    expect(alive(scenes)).toHaveLength(0);
  });

  it('a 3D layer that breaks leaves the 2D board, not a blank game screen', async () => {
    broken = true;
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const { state } = createGame({ players: [{ id: 'u1' }, { id: 'u2' }], seed: 3 });
      store.set({ room, conn: 'connected' });
      receiveGame({ state: publicView(state), events: [], clock: null });
      render(<Board state={publicView(state)} room={room} onTile={() => undefined} />);
      await vi.waitFor(() => expect(document.querySelectorAll('.piece-2d')).toHaveLength(2));
      expect(document.querySelectorAll('.board .tile')).toHaveLength(40);
      expect(document.querySelector('canvas.board-3d')).toBeNull();
      expect(alive(scenes)).toHaveLength(0);
    } finally {
      broken = false;
      quiet.mockRestore();
    }
  });

  it('the player switching to 2D does switch, and releases the context', async () => {
    await mountBoard();
    act(() => setViewMode('2d'));
    expect(is3d()).toBe(false);
    expect(document.querySelectorAll('.piece-2d')).toHaveLength(2);
    expect(document.querySelector('canvas.board-3d')).toBeNull();
    expect(alive(scenes)).toHaveLength(0);
  });
});

describe('3D pop-ups', () => {
  it('30 pop-ups one after the other leave no GPU context open', async () => {
    for (let i = 0; i < 30; i++) {
      const ui = render(<Model3D id={`house-${i}`} make={() => ({}) as never} fallback={null} />);
      await vi.waitFor(() => expect(showcases).toHaveLength(i + 1));
      ui.unmount();
      expect(alive(showcases)).toHaveLength(0);
    }
    expect(document.querySelectorAll('canvas')).toHaveLength(0);
  });
});
