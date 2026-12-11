/**
 * The real 3D scene without a GPU: when pieces arrive. Cash, the log, the prompts and the
 * computer players all wait for the moment the scene announces.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Anchor, BoardScene as Scene, PieceView } from '../src/three/boardScene';
import { planFromEvents } from '../src/three/path';

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    setPixelRatio() {}
    setClearColor() {}
    setSize() {}
    render() {}
    dispose() {}
    forceContextLoss() {}
  },
}));

const { BoardScene } = await import('../src/three/boardScene');

const JAIL = 10;
const anchors: Anchor[] = Array.from({ length: 40 }, (_, i) => ({ x: 20 + (i % 10) * 40, y: 20 + Math.floor(i / 10) * 60, w: 40, h: 60 }));
const piece = (position: number): PieceView => ({ id: 'a', character: null, color: '#b8312f', position, inJail: false, isMe: false, isCurrent: true });
const roll = { type: 'diceRolled', player: 'a', dice: [6, 6], purpose: 'normal' };
const moved = (from: number, to: number) => ({ type: 'moved', player: 'a', from, to, steps: to - from });

let scene: Scene;
/** The private queue: empty once the piece stands where it belongs. */
const walking = () => (scene as unknown as { pieces: Map<string, { queue: unknown[] }> }).pieces.get('a')!.queue.length > 0;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  scene = new BoardScene(document.createElement('canvas'), 'BẠN');
  scene.resize(400, 400, anchors, { x: 200, y: 200 });
  scene.sync([piece(0)], []);
});
afterEach(() => {
  scene.dispose();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('3D pieces arrive when announced', () => {
  const play = (events: { type: string; [k: string]: unknown }[], to: number) =>
    scene.sync([piece(to)], [], planFromEvents(events, { a: 0 }, JAIL));

  it.each([2, 7, 8, 12])('%i tiles: not later (long walks slowed down towards the end), not sooner', (steps) => {
    const announced = play([roll, moved(0, steps)], steps);
    vi.advanceTimersByTime(announced - 60);
    expect(walking()).toBe(true);
    vi.advanceTimersByTime(120);
    expect(walking()).toBe(false);
  });

  it('caught by CSGT: the walk, the whistle and the trip to the parking lot', () => {
    const caught = vi.fn();
    scene.onArrest = caught;
    const announced = play([roll, moved(0, 12), { type: 'jailed', player: 'a' }], JAIL);
    vi.advanceTimersByTime(announced + 60);
    expect(walking()).toBe(false);
    expect(caught.mock.calls).toEqual([['a']]);
  });

  it('without animation frames (covered window, slow phone) they are on time too', () => {
    vi.stubGlobal('requestAnimationFrame', () => 0);
    const caught = vi.fn();
    scene.onArrest = caught;
    const announced = play([roll, moved(0, 12), { type: 'jailed', player: 'a' }], JAIL);
    // Only the watchdog moves them now, four times a second.
    vi.advanceTimersByTime(announced + 300);
    expect(walking()).toBe(false);
    expect(caught.mock.calls).toEqual([['a']]);
    vi.unstubAllGlobals();
  });
});
