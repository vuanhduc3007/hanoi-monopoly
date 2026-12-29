/**
 * The real 3D scene without a GPU: when pieces arrive. Cash, the log, the prompts and the
 * computer players all wait for the moment the scene announces.
 */
import * as THREE from 'three';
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
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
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

describe('3D pieces stand on their own tile', () => {
  /**
   * The 40-tile board at 1050 px, as on a 1080p screen: corners 130 px, the left column
   * (11–19) wide and short, the bottom row (1–9) narrow and tall. `nameTop` is how far
   * below the tile's top its name starts: 8 for a three-line name (Metro Cát Linh – Hà
   * Đông), 30 for a one-line one.
   */
  const board = (nameAt: number): Anchor[] =>
    Array.from({ length: 40 }, (_, i) => {
      if (i >= 11 && i <= 19) {
        const top = 130 + (19 - i) * 87.8;
        return { x: 65, y: top + 43.9, w: 130, h: 87.8, nameTop: top + nameAt };
      }
      const left = i >= 1 && i <= 9 ? 130 + (9 - i) * 87.8 : 0;
      return { x: left + 43.9, y: 985, w: 87.8, h: 130, nameTop: 920 + 75 };
    });
  const W = 1050;
  const H = 1155;

  /** Where the piece's feet, the top of its head and the lower edge of its ring are on screen. */
  function standing(tile: number, anchors: Anchor[]) {
    scene.resize(W, H, anchors, { x: 525, y: 630 });
    scene.sync([piece(tile)], []);
    vi.advanceTimersByTime(3000);
    const inner = scene as unknown as { camera: THREE.Camera; pieces: Map<string, { obj: THREE.Group }> };
    const obj = inner.pieces.get('a')!.obj;
    obj.updateMatrixWorld(true);
    const y = (v: THREE.Vector3) => ((1 - v.project(inner.camera).y) / 2) * H;
    return {
      feet: y(obj.position.clone()),
      head: y(obj.localToWorld(new THREE.Vector3(0, 0.97, 0))),
      ring: y(obj.localToWorld(new THREE.Vector3(0, 0, 0.55))),
    };
  }

  it.each([8, 30])('a short side tile (name %i px below its top): on that tile, not on the one above — "ra Metro Cát Linh mà cứ như đứng ở Long Biên"', (nameAt) => {
    const anchors = board(nameAt);
    for (const tile of [11, 15, 19]) {
      const a = anchors[tile];
      const top = a.y - a.h / 2;
      const s = standing(tile, anchors);
      expect(s.feet).toBeGreaterThan(top + a.h * 0.4);
      expect(s.head).toBeGreaterThanOrEqual(top - 1);
      expect(s.ring).toBeLessThanOrEqual(top + a.h);
    }
  });

  it('a tall tile with room above its name: the ring still stops above the name', () => {
    const anchors = board(8);
    for (const tile of [1, 5, 9]) {
      const a = anchors[tile];
      const s = standing(tile, anchors);
      expect(s.ring).toBeLessThan(a.nameTop!);
      expect(s.head).toBeGreaterThanOrEqual(a.y - a.h / 2 - 1);
    }
  });

  it('buildings on a short side tile stay on it: a hotel on Cầu Giấy hid "Hà Đông" of Metro Cát Linh above', () => {
    const anchors = board(8);
    scene.resize(W, H, anchors, { x: 525, y: 630 });
    const built = (position: number, houses: number) => ({ id: `P${position}`, position, houses, hotel: houses === 5, color: '#3a5a8c' });
    scene.sync([piece(0)], [built(14, 5), built(19, 5), built(13, 4), built(18, 1), built(1, 4), built(3, 5)]);
    vi.advanceTimersByTime(3000);
    const inner = scene as unknown as { camera: THREE.Camera; buildings: Map<string, { obj: THREE.Group }> };
    /** Top and bottom of what is drawn (screen px): every vertex, through the real camera. */
    const drawn = (o: THREE.Object3D) => {
      o.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      let top = Infinity;
      let bottom = -Infinity;
      o.traverse((c) => {
        const pos = (c as THREE.Mesh).isMesh ? (c as THREE.Mesh).geometry.getAttribute('position') : undefined;
        for (let i = 0; pos && i < pos.count; i++) {
          const y = ((1 - v.fromBufferAttribute(pos, i).applyMatrix4(c.matrixWorld).project(inner.camera).y) / 2) * H;
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      });
      return { top, bottom, tall: bottom - top };
    };
    const group = (position: number) => inner.buildings.get(`P${position}`)!.obj;
    for (const position of [14, 19, 13, 18]) {
      const a = anchors[position];
      const d = drawn(group(position));
      expect(d.top).toBeGreaterThanOrEqual(a.y - a.h / 2 - 0.5);
      // Behind the pieces, which stand at the middle of these tiles.
      expect(d.bottom).toBeLessThan(a.y + a.h * 0.1);
    }
    // Still a hotel, clearly bigger than a house beside it; the tall tiles keep their full size.
    expect(drawn(group(14)).tall).toBeGreaterThan(drawn(group(13).children[0]).tall * 1.4);
    expect(drawn(group(3)).tall).toBeGreaterThan(drawn(group(1).children[0]).tall * 1.4);
    expect(drawn(group(3)).tall).toBeGreaterThan(anchors[3].w * 0.6);
  });

  it('works are the same size on every side of the board: Ga Hà Nội had big ones, Sân bay Nội Bài small ones', () => {
    const anchors = board(8);
    anchors[25] = { x: 480, y: 65, w: 87.8, h: 130, nameTop: 75 };
    anchors[35] = { x: 985, y: 500, w: 130, h: 87.8, nameTop: 496 };
    scene.resize(W, H, anchors, { x: 525, y: 630 });
    const works = (position: number, level: number) => ({ id: `T${position}`, position, houses: 0, hotel: false, works: { kind: 'station' as const, level }, color: '#b8312f' });
    const tiles = [5, 15, 25, 35];
    const inner = scene as unknown as { camera: THREE.Camera; buildings: Map<string, { obj: THREE.Group }> };
    const tall: number[][] = [];
    for (const level of [1, 2, 3]) {
      scene.sync([piece(0)], tiles.map((p) => works(p, level)));
      vi.advanceTimersByTime(3000);
      tall.push(
        tiles.map((p) => {
          const o = inner.buildings.get(`T${p}`)!.obj;
          o.updateMatrixWorld(true);
          const v = new THREE.Vector3();
          const a = anchors[p];
          let [top, bottom, right] = [Infinity, -Infinity, -Infinity];
          o.traverse((c) => {
            const pos = (c as THREE.Mesh).isMesh ? (c as THREE.Mesh).geometry.getAttribute('position') : undefined;
            for (let i = 0; pos && i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(c.matrixWorld).project(inner.camera);
              top = Math.min(top, ((1 - v.y) / 2) * H);
              bottom = Math.max(bottom, ((1 - v.y) / 2) * H);
              right = Math.max(right, ((v.x + 1) / 2) * W);
            }
          });
          // On its own tile, and left of the owner's flag.
          expect(top).toBeGreaterThanOrEqual(a.y - a.h / 2 - 1);
          expect(right).toBeLessThan(a.x + a.w * 0.25);
          return bottom - top;
        }),
      );
    }
    for (const row of tall) expect(Math.max(...row) / Math.min(...row)).toBeLessThan(1.1);
  });

  it('a device that cannot keep up draws fewer pixels, down to a limit; a fast one keeps them all', () => {
    const inner = scene as unknown as { keepUp: (now: number) => void; sharpness: number };
    let now = 0;
    const frames = (n: number, ms: number) => {
      for (let i = 0; i < n; i++) inner.keepUp((now += ms));
    };
    frames(400, 17);
    expect(inner.sharpness).toBe(1);
    frames(50, 400); // the page was in the background: a pause, not slowness
    expect(inner.sharpness).toBe(1);
    frames(90, 45);
    expect(inner.sharpness).toBeLessThan(1);
    frames(1000, 45);
    expect(inner.sharpness).toBe(0.6);
  });

  it('your BẠN tag stays on your tile: beside your head on a short side tile, where the next tile\'s name is', () => {
    // The tag is drawn on a canvas: any 2D context will do here.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(new Proxy({}, { get: () => () => undefined, set: () => true }) as never);
    const anchors = board(8);
    scene.resize(W, H, anchors, { x: 525, y: 630 });
    const inner = scene as unknown as { camera: THREE.Camera; pieces: Map<string, { obj: THREE.Group; marker: THREE.Group }> };
    for (const tile of [11, 15, 19, 5]) {
      scene.sync([{ ...piece(tile), isMe: true }], []);
      vi.advanceTimersByTime(3000);
      const p = inner.pieces.get('a')!;
      p.obj.updateMatrixWorld(true);
      const tag = p.marker.children[1];
      const half = tag.getWorldScale(new THREE.Vector3()).y / 2;
      const at = tag.getWorldPosition(new THREE.Vector3()).project(inner.camera);
      const x = ((at.x + 1) / 2) * W;
      const y = ((1 - at.y) / 2) * H;
      const a = anchors[tile];
      if (tile === 5) {
        // A tall tile has room: over the head, as before.
        expect(Math.abs(x - a.x)).toBeLessThan(1);
        continue;
      }
      expect(y - half).toBeGreaterThanOrEqual(a.y - a.h / 2);
      expect(y + half).toBeLessThanOrEqual(a.y + a.h / 2);
      // The left column: the board's centre is to the right.
      expect(x).toBeGreaterThan(a.x);
    }
  });

  it('two pieces on a short side tile stand side by side on it, not one on the tile above', () => {
    const anchors = board(8);
    scene.resize(W, H, anchors, { x: 525, y: 630 });
    scene.sync([piece(15), { ...piece(15), id: 'b' }], []);
    vi.advanceTimersByTime(3000);
    const inner = scene as unknown as { camera: THREE.Camera; pieces: Map<string, { obj: THREE.Group }> };
    const a = anchors[15];
    const spots = ['a', 'b'].map((id) => {
      const v = inner.pieces.get(id)!.obj.position.clone().project(inner.camera);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
    });
    for (const s of spots) expect(s.y).toBeGreaterThan(a.y - a.h / 2 + a.h * 0.4);
    expect(Math.abs(spots[0].x - spots[1].x)).toBeGreaterThan(a.w * 0.3);
  });
});

describe('3D that old laptops and phones keep up with', () => {
  const inner = () => scene as unknown as { scene: THREE.Scene; renderer: { render(): void }; dice: { obj: THREE.Group }[] };

  it('a built-up board is drawn in a few dozen meshes, not some 600', () => {
    const built = Array.from({ length: 30 }, (_, i) => ({ id: `P${i}`, position: i + 1, houses: i % 2 ? 4 : 0, hotel: i % 2 === 0, color: '#3a5a8c' }));
    const bare = count();
    scene.sync([piece(0)], built);
    expect(count() - bare).toBe(built.length * 2);

    function count() {
      let meshes = 0;
      inner().scene.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes++));
      return meshes;
    }
  });

  it('dice lying on the table are not redrawn; they leave it a while later', () => {
    scene.sync([piece(2)], [], planFromEvents([roll, moved(0, 2)], { a: 0 }, JAIL));
    vi.advanceTimersByTime(2500);
    expect(walking()).toBe(false);
    const draws = vi.spyOn(inner().renderer, 'render');
    vi.advanceTimersByTime(1000);
    expect(draws).not.toHaveBeenCalled();
    expect(inner().dice.map((d) => d.obj.visible)).toEqual([true, true]);
    vi.advanceTimersByTime(2000);
    expect(inner().dice.map((d) => d.obj.visible)).toEqual([false, false]);
    expect(draws.mock.calls.length).toBeLessThanOrEqual(2);
  });
});

describe('a built-up board is drawn as one town', () => {
  const inner = () => scene as unknown as { town: THREE.Group | null; scene: THREE.Scene; buildings: Map<string, { obj: THREE.Group; still: boolean }> };
  const built = (position: number, houses: number) => ({ id: `P${position}`, position, houses, hotel: houses === 5, color: ['#3a5a8c', '#b8312f', '#5f7f3a'][position % 3] });
  const list = [1, 3, 6, 8, 9, 11, 13, 14, 16, 18, 19].map((p, i) => built(p, 1 + (i % 5)));
  const corners = (o: THREE.Object3D) => {
    let n = 0;
    o.traverse((c) => (n += (c as THREE.Mesh).isMesh ? (c as THREE.Mesh).geometry.getAttribute('position').count : 0));
    return n;
  };
  const box = (o: THREE.Object3D) => {
    o.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(o);
  };

  it('once they have popped up: a mesh for each material, every wall where it was', () => {
    scene.sync([piece(0)], list);
    vi.advanceTimersByTime(200);
    // Still growing: each by itself.
    expect(inner().town).toBeNull();
    vi.advanceTimersByTime(3000);
    const { town, buildings } = inner();
    const each = [...buildings.values()].map((b) => b.obj);
    expect(town!.children.length).toBeLessThanOrEqual(3);
    expect(corners(town!)).toBe(each.reduce((n, o) => n + corners(o), 0));
    expect(each.every((o) => o.parent === null)).toBe(true);
    const all = each.reduce((b, o) => b.union(box(o)), new THREE.Box3());
    const merged = box(town!);
    for (const k of ['x', 'y', 'z'] as const) {
      expect(merged.min[k]).toBeCloseTo(all.min[k], 2);
      expect(merged.max[k]).toBeCloseTo(all.max[k], 2);
    }
  });

  it('a building sold leaves it, a new one joins it, and the last one takes it away', () => {
    scene.sync([piece(0)], list);
    vi.advanceTimersByTime(3000);
    const before = corners(inner().town!);
    scene.sync([piece(0)], list.slice(1));
    expect(corners(inner().town!)).toBeLessThan(before);
    scene.sync([piece(0)], list);
    vi.advanceTimersByTime(3000);
    expect(corners(inner().town!)).toBe(before);
    scene.sync([piece(0)], []);
    expect(inner().town).toBeNull();
  });
});

describe('a blow or a jump for joy', () => {
  it('moves the piece, then leaves it as it stood', () => {
    vi.advanceTimersByTime(1000);
    const figure = (scene as unknown as { pieces: Map<string, { figure: THREE.Object3D }> }).pieces.get('a')!.figure;
    scene.showMood('a', 'cheer');
    vi.advanceTimersByTime(150);
    expect(figure.position.y).toBeGreaterThan(0);
    vi.advanceTimersByTime(1500);
    expect(figure.position.y).toBe(0);
    expect(figure.rotation.y).toBe(0);
    scene.showMood('nobody', 'hurt');
  });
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
