/**
 * What each skill of each character looks like on the board: a little scene of its own, played
 * with woodcut pictures (art/prints.ts). A scene is a function that says which pictures fly where
 * and when; lib/fxPlayer.ts draws them. Pure, apart from a little chance in where things scatter.
 *
 * A new skill is one entry in SCENES (a test keeps it complete, and keeps scenes from sharing
 * their leading picture).
 */
import type { GameEvent, PublicState } from '@hanoi-monopoly/engine';
import type { PrintName } from '../art/prints';
import { D } from './gameData';

export interface Point {
  x: number;
  y: number;
}
/**
 * A moment of a flight: where, how big (1: the short side of a tile), how far turned (degrees),
 * how solid, how wide (−1: seen from behind, 0: edge on). `at`: share of its time.
 */
export interface Key extends Point {
  at: number;
  size?: number;
  turn?: number;
  alpha?: number;
  wide?: number;
}
export type Ease = (t: number) => number;
export interface Actor {
  print: PrintName;
  keys: Key[];
  ms: number;
  delay?: number;
  ease?: Ease;
}
/** The board as a scene sees it. */
export interface Scenery {
  /** The short side of a tile, px. */
  u: number;
  w: number;
  h: number;
  /** The middle of a tile. */
  tile: (position: number) => Point;
  /** Fewer of them on a device that cannot keep up. */
  many: (n: number) => number;
}
type Scene = (x: Stage, e: GameEvent) => Actor[];

export const steady: Ease = (t) => t;
export const settling: Ease = (t) => 1 - (1 - t) ** 2;
export const flying: Ease = (t) => t * t * (3 - 2 * t);

const between = (a: number, b: number): number => a + Math.random() * (b - a);
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const add = (p: Point, x: number, y: number): Point => ({ x: p.x + x, y: p.y + y });
const mix = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const TURN = Math.PI * 2;

/** The set, with what every scene needs to put pictures on it. */
class Stage {
  readonly u: number;
  constructor(
    readonly set: Scenery,
    private state: PublicState,
  ) {
    this.u = set.u;
  }

  /** Whole pictures stay on the board: nobody sees half a cage. */
  inside(p: Point, r = 1): Point {
    const far = Math.min(r * this.u, this.set.w / 2, this.set.h / 2);
    return { x: Math.min(this.set.w - far, Math.max(far, p.x)), y: Math.min(this.set.h - far, Math.max(far, p.y)) };
  }
  tile(position: unknown): Point {
    return this.set.tile(Number(position) || 0);
  }
  land(id: unknown): Point {
    return this.tile(D.ownables[String(id)]?.position);
  }
  posOf(player: unknown): number {
    return this.state.players.find((p) => p.id === player)?.position ?? 0;
  }
  piece(player: unknown): Point {
    return this.tile(this.posOf(player));
  }
  /** Below the banner, in the middle. */
  get middle(): Point {
    return { x: this.set.w / 2, y: this.set.h * 0.62 };
  }
  get others(): (id: unknown) => string[] {
    return (id) => this.state.players.filter((p) => p.id !== id && !p.bankrupt).map((p) => p.id);
  }
  landOf(player: unknown): number[] {
    return Object.keys(this.state.ownables)
      .filter((id) => this.state.ownables[id].owner === player)
      .map((id) => D.ownables[id].position);
  }

  // -------------------------------------------------------------- moves

  /** Slammed down from above, stays a while, goes. */
  slam(print: PrintName, p: Point, size: number, delay = 0, ms = 1500, turn = 0): Actor {
    return {
      print, ms, delay,
      keys: [
        { at: 0, ...p, size: size * 2.1, turn: turn - 18, alpha: 0 },
        { at: 0.12, ...p, size: size * 0.86, turn: turn + 4 },
        { at: 0.19, ...p, size: size * 1.07, turn },
        { at: 0.26, ...p, size, turn },
        { at: 0.84, ...p, size, turn },
        { at: 1, ...add(p, 0, -this.u * 0.25), size: size * 0.8, turn, alpha: 0 },
      ],
    };
  }
  /** Grows out of nothing, stays, shrinks. */
  bloom(print: PrintName, p: Point, size: number, delay = 0, ms = 1500, spin = 0): Actor {
    return {
      print, ms, delay,
      keys: [
        { at: 0, ...p, size: size * 0.1, turn: -spin * 0.25, alpha: 0 },
        { at: 0.22, ...p, size: size * 1.08, turn: spin * 0.1 },
        { at: 0.3, ...p, size, turn: spin * 0.2 },
        { at: 0.82, ...p, size, turn: spin * 0.85 },
        { at: 1, ...p, size: size * 0.2, turn: spin, alpha: 0 },
      ],
    };
  }
  /** Thrown over the top from one place to another. */
  toss(print: PrintName, a: Point, b: Point, high: number, size: number, delay = 0, ms = 700, spin = 0): Actor {
    return {
      print, ms, delay, ease: flying,
      keys: range(9).map((i): Key => {
        const at = i / 8;
        const up = Math.sin(at * Math.PI);
        return { at, ...add(mix(a, b, at), 0, -up * high * this.u), size: size * (0.75 + up * 0.35), turn: at * spin, alpha: i === 0 ? 0 : i === 8 ? 0.3 : 1 };
      }),
    };
  }
  /** Scattered around a point, and falling. */
  spray(prints: PrintName[], p: Point, n: number, far: number, size = 0.6, delay = 0): Actor[] {
    const from = Math.random() * TURN;
    const count = this.set.many(n);
    return range(count).map((i) => {
      const a = from + (i / count) * TURN;
      const r = far * this.u * between(0.7, 1.15);
      const q = add(p, Math.cos(a) * r, Math.sin(a) * r);
      return {
        print: prints[i % prints.length], ms: between(700, 950), delay, ease: settling,
        keys: [
          { at: 0, ...p, size: size * 0.2, alpha: 0.4 },
          { at: 0.5, ...mix(p, q, 0.85), size, turn: between(-70, 70) },
          { at: 1, ...add(q, 0, this.u * 0.5), size: size * 0.6, turn: between(-150, 150), alpha: 0 },
        ],
      };
    });
  }
  /** Up (−1) or down (1) in a swaying column. */
  drift(prints: PrintName[], p: Point, n: number, way: 1 | -1, size = 0.6, delay = 0, wide = 0.8, far = 1.9): Actor[] {
    return range(this.set.many(n)).map((i) => {
      const a = add(p, between(-wide, wide) * this.u, way > 0 ? -this.u : 0);
      const sway = between(-0.35, 0.35) * this.u;
      const go = way * this.u * far * between(0.75, 1.1);
      return {
        print: prints[i % prints.length], ms: between(1000, 1350), delay: delay + i * 70, ease: settling,
        keys: [
          { at: 0, ...a, size: size * 0.4, alpha: 0 },
          { at: 0.35, ...add(a, sway, go * 0.45), size },
          { at: 1, ...add(a, -sway, go), size: size * 0.8, alpha: 0 },
        ],
      };
    });
  }
  /** Along a path, hopping a little at every step. */
  walk(print: PrintName, path: Point[], size: number, ms: number, delay = 0, hop = 0.12): Actor {
    const last = Math.max(1, path.length - 1);
    const steps = path.flatMap((p, i) => (i < path.length - 1 ? [p, add(mix(p, path[i + 1], 0.5), 0, -hop * this.u)] : [p]));
    const back = path[last].x < path[0].x ? -1 : 1;
    return {
      print, ms, delay,
      keys: steps.map((p, i): Key => ({ at: i / Math.max(1, steps.length - 1), ...p, size, wide: back, alpha: i === 0 || i === steps.length - 1 ? 0 : 1 })),
    };
  }
  /** Comes up on a tile and goes. */
  pop(print: PrintName, p: Point, size: number, delay = 0, ms = 1100): Actor {
    return {
      print, ms, delay,
      keys: [
        { at: 0, ...add(p, 0, this.u * 0.35), size: size * 0.2, alpha: 0 },
        { at: 0.2, ...p, size: size * 1.15 },
        { at: 0.3, ...p, size },
        { at: 0.75, ...p, size },
        { at: 1, ...add(p, 0, -this.u * 0.3), size: size * 0.8, alpha: 0 },
      ],
    };
  }
  /** Swings to and fro about a point. */
  swing(print: PrintName, p: Point, size: number, angle: number, times: number, delay = 0, ms = 1500): Actor {
    const n = times * 2;
    return {
      print, ms, delay,
      keys: range(n + 1).map((i): Key => ({ at: i / n, ...p, size, turn: i === 0 || i === n ? 0 : i % 2 ? angle : -angle, alpha: i === 0 || i === n ? 0 : 1 })),
    };
  }
}

const dust = (x: Stage, p: Point, delay: number, n = 4): Actor[] => x.spray(['puff'], add(p, 0, x.u * 0.4), n, 1, 0.6, delay);
const VEHICLES: PrintName[] = ['wheelchair', 'scooter', 'car', 'racecar'];

export const SCENES: Record<string, Scene> = {
  /** C01 Thiếu gia Vin: gold is stacked on the land, the deed goes home with him, sealed. */
  buyout: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 1.5);
    const heap = [[-0.62, 0.45], [0, 0.45], [0.62, 0.45], [-0.31, 0.05], [0.31, 0.05], [0, -0.35]];
    const home = x.inside(x.piece(e.player), 1.2);
    return [
      ...heap.map(([a, b], i) => x.slam('ingot', add(p, a * x.u, b * x.u), 0.8, i * 90, 1500 - i * 90)),
      x.toss('deed', p, home, 1.6, 1.2, 850, 800),
      x.slam('crown', home, 1.5, 1500, 1100),
    ];
  },
  /** C02 Ninja Lead: rides in, topples over by itself, the helmet rolls away, tears pour. */
  rent_discount: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.7);
    const u = x.u;
    return [
      {
        print: 'scooter', ms: 2000,
        keys: [
          { at: 0, ...add(p, -3.2 * u, 0), size: 1.6, alpha: 0 },
          { at: 0.08, ...add(p, -2.6 * u, 0), size: 1.6 },
          { at: 0.28, ...p, size: 1.6 },
          { at: 0.38, ...add(p, 0.1 * u, 0.3 * u), size: 1.6, turn: 96 },
          { at: 0.43, ...add(p, 0.12 * u, 0.15 * u), size: 1.6, turn: 78 },
          { at: 0.49, ...add(p, 0.12 * u, 0.3 * u), size: 1.6, turn: 90 },
          { at: 0.88, ...add(p, 0.12 * u, 0.3 * u), size: 1.6, turn: 90 },
          { at: 1, ...add(p, 0.12 * u, 0.3 * u), size: 1.4, turn: 90, alpha: 0 },
        ],
      },
      {
        print: 'helmet', ms: 1200, delay: 700, ease: settling,
        keys: [{ at: 0, ...add(p, 0.4 * u, 0), size: 0.8 }, { at: 0.8, ...add(p, 2 * u, 0.6 * u), size: 0.8, turn: 540 }, { at: 1, ...add(p, 2.1 * u, 0.6 * u), size: 0.8, turn: 560, alpha: 0 }],
      },
      ...dust(x, p, 720),
      ...range(x.set.many(10)).map((i) => x.toss('drop', add(p, 0, -0.3 * u), add(p, (i % 2 ? 1 : -1) * u * between(0.8, 1.7), 0.8 * u), 1.1, 0.5, 850 + i * 70, 620)),
    ];
  },
  /** C03 Tài xế Grab: the moon is up, he crosses the whole board, the dice bounce behind him. */
  reroll: (x) => {
    const m = x.middle;
    const far = Math.min(x.set.w * 0.32, 5 * x.u);
    const road = range(7).map((i) => add(m, -far + (i / 6) * 2 * far, 0.6 * x.u));
    return [
      { print: 'moon', ms: 1700, keys: [{ at: 0, ...add(m, far * 0.6, 0), size: 1.4, alpha: 0 }, { at: 0.35, ...add(m, far * 0.45, -1.9 * x.u), size: 1.7 }, { at: 0.85, ...add(m, far * 0.35, -2.1 * x.u), size: 1.7 }, { at: 1, ...add(m, far * 0.3, -2.1 * x.u), size: 1.4, alpha: 0 }] },
      x.walk('rider', road, 1.9, 1500, 0, 0.08),
      ...road.slice(1, 5).map((p, i) => x.bloom('puff', add(p, -x.u, 0.3 * x.u), 0.6, 250 + i * 220, 600)),
      ...[0, 1].map((i) => x.toss('die', add(m, -x.u, 0), add(m, (1.4 + i) * x.u, 0.7 * x.u), 1.5, 0.8, 500 + i * 140, 850, 540)),
    ];
  },
  /** C04 Idol TikTok: the mask of the one she exposes comes off, under flashlights; his land is taped shut. */
  block_rent: (x, e) => {
    const p = x.inside(x.piece(e.target), 1.6);
    const u = x.u;
    return [
      {
        print: 'mask', ms: 1900,
        keys: [
          { at: 0, ...p, size: 0.5, alpha: 0 }, { at: 0.12, ...p, size: 1.9 }, { at: 0.4, ...p, size: 1.8 },
          { at: 0.46, ...add(p, 0.1 * u, 0), size: 1.8, turn: 8 }, { at: 0.52, ...add(p, -0.1 * u, 0), size: 1.8, turn: -8 },
          { at: 0.85, ...add(p, 0.9 * u, 1.3 * u), size: 1.5, turn: 125 }, { at: 1, ...add(p, 1 * u, 1.6 * u), size: 1.2, turn: 150, alpha: 0 },
        ],
      },
      ...[[-1.3, -0.7], [1.2, -0.9], [0.9, 0.8]].map(([a, b], i) => x.bloom('flash', add(p, a * u, b * u), 1, 180 + i * 200, 380)),
      x.swing('phone', x.inside(x.piece(e.player), 1.2), 1.5, 9, 4, 0, 1600),
      ...x.landOf(e.target).slice(0, 14).map((pos, i) => x.pop('banned', x.tile(pos), 0.95, 700 + i * 60, 1300)),
    ];
  },
  /** C05 Cò đất: a stork (cò) flies over the group and drops a planning map on every tile. */
  rent_multiplier: (x, e) => {
    const stops = (D.groups[String(e.group)]?.properties ?? []).map((id) => x.land(id));
    if (!stops.length) return [];
    const from = x.piece(e.player);
    const path = [from, ...stops.map((p) => add(p, 0, -0.9 * x.u)), add(stops[stops.length - 1], (stops[0].x < x.set.w / 2 ? 3 : -3) * x.u, -2.5 * x.u)];
    const step = 420;
    return [
      x.walk('stork', path, 2.1, step * (path.length - 1), 0, 0.35),
      ...stops.flatMap((p, i) => [x.toss('map', add(p, 0, -0.9 * x.u), p, 0, 0.9, step * (i + 1), 420, 200), x.slam('signUp', p, 1.25, step * (i + 1) + 380, 1100)]),
    ];
  },
  /** C06 Nghiện Tarot: five cards open like a fan, close again, and the bad luck burns with the charm. */
  cancel_event_for_self: (x, e) => {
    const p = x.inside(x.piece(e.player), 2);
    const u = x.u;
    return [
      ...range(5).map((i): Actor => {
        const a = (i - 2) * 26;
        const r = (a * Math.PI) / 180;
        const open = add(p, Math.sin(r) * 1.6 * u, (0.5 - Math.cos(r) * 1.5) * u);
        return {
          print: 'tarot', ms: 1700,
          keys: [
            { at: 0, ...p, size: 0.8, alpha: 0 }, { at: 0.25, ...open, size: 1.15, turn: a }, { at: 0.4, ...open, size: 1.15, turn: a, wide: 0.05 },
            { at: 0.52, ...open, size: 1.2, turn: a, wide: 1 }, { at: 0.75, ...open, size: 1.15, turn: a }, { at: 1, ...p, size: 0.6, turn: a + 180, alpha: 0 },
          ],
        };
      }),
      x.pop('charm', p, 1.3, 1100, 900),
      x.pop('flame', add(p, 0, 0.3 * u), 1.3, 1350, 850),
      ...x.drift(['smoke'], p, 4, -1, 0.8, 1500, 0.5),
    ];
  },
  /** C07 SVBK: books pile up under the piece, a parasol opens over it as for a new doctor, caps fly. */
  scholarship: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.9);
    const u = x.u;
    return [
      ...range(3).map((i) => x.slam('book', add(p, (i % 2 ? 0.12 : -0.08) * u, (0.95 - i * 0.32) * u), 1.1, i * 150, 1800 - i * 150)),
      {
        print: 'parasol', ms: 1600, delay: 350,
        keys: [
          { at: 0, ...add(p, 0, -0.5 * u), size: 2.1, wide: 0.08, alpha: 0 }, { at: 0.12, ...add(p, 0, -0.6 * u), size: 2.1, wide: 0.1 },
          { at: 0.3, ...add(p, 0, -0.7 * u), size: 2.1, wide: 1.1 }, { at: 0.38, ...add(p, 0, -0.7 * u), size: 2.1 },
          { at: 0.85, ...add(p, 0, -0.7 * u), size: 2.1 }, { at: 1, ...add(p, 0, -0.9 * u), size: 1.7, alpha: 0 },
        ],
      },
      ...range(x.set.many(5)).map((i) => x.toss('gradcap', p, add(p, (i - 2) * 0.8 * u, 0.6 * u), 2.4, 0.8, 600 + i * 90, 1000, i % 2 ? 360 : -360)),
      ...x.drift(['apricot'], add(p, 0, -0.7 * u), 6, 1, 0.45, 700, 1.4),
    ];
  },
  /** C08 Nô lệ tư bản: the suitcase bounces in, postcards spread, one photograph. */
  travel: (x, e) => {
    const p = x.inside(x.tile(e.position), 1.8);
    const u = x.u;
    const hops = [[-3.4, 0.4], [-2.6, -1], [-1.8, 0.4], [-1.1, -0.5], [-0.5, 0.4], [-0.2, 0.1], [0, 0.4]];
    return [
      {
        print: 'suitcase', ms: 1900,
        keys: [...hops.map(([a, b], i): Key => ({ at: i * 0.08, ...add(p, a * u, b * u), size: 1.5, turn: i % 2 ? 14 : -6, alpha: i ? 1 : 0 })), { at: 0.55, ...add(p, 0, 0.4 * u), size: 1.5 }, { at: 0.88, ...add(p, 0, 0.4 * u), size: 1.5 }, { at: 1, ...add(p, 0, 0.4 * u), size: 1.2, alpha: 0 }],
      },
      ...[-1, 0, 1].map((k) => ({
        print: 'postcard' as const, ms: 1150, delay: 850,
        keys: [{ at: 0, ...add(p, 0, 0.2 * u), size: 0.3, alpha: 0 }, { at: 0.3, ...add(p, k * 1.05 * u, (-1 + Math.abs(k) * 0.3) * u), size: 1.05, turn: k * 20 }, { at: 0.8, ...add(p, k * 1.05 * u, (-1 + Math.abs(k) * 0.3) * u), size: 1.05, turn: k * 22 }, { at: 1, ...add(p, k * 1.2 * u, -1.4 * u), size: 0.8, turn: k * 30, alpha: 0 }],
      })),
      x.bloom('flash', p, 2, 1250, 330),
    ];
  },
  /** C09 Con bạc: the bowl is shaken on its plate, lifted, and the dice jump out. */
  host_sicbo: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.7);
    const u = x.u;
    const lid = add(p, 0, -0.15 * u);
    return [
      x.bloom('plate', add(p, 0, 0.5 * u), 2.2, 0, 2100),
      {
        print: 'bowl', ms: 1900, delay: 60,
        keys: [
          { at: 0, ...add(lid, 0, -1.5 * u), size: 1.8, alpha: 0 }, { at: 0.12, ...lid, size: 1.8 },
          ...range(7).map((i): Key => ({ at: 0.18 + i * 0.05, ...add(lid, (i % 2 ? 0.28 : -0.28) * u, (i % 3 ? 0 : -0.08) * u), size: 1.8, turn: i % 2 ? 9 : -9 })),
          { at: 0.55, ...lid, size: 1.8 }, { at: 0.7, ...add(lid, 0.9 * u, -1.3 * u), size: 1.7, turn: 40 }, { at: 0.9, ...add(lid, 1 * u, -1.4 * u), size: 1.7, turn: 44 }, { at: 1, ...add(lid, 1.1 * u, -1.6 * u), size: 1.4, turn: 50, alpha: 0 },
        ],
      },
      ...[-1, 0, 1].map((k, i) => x.toss('die', add(p, 0, 0.3 * u), add(p, k * 1.1 * u, 0.75 * u), 1.5, 0.75, 1150 + i * 60, 900, k * 360 || 360)),
      ...x.spray(['coin'], p, 7, 1.7, 0.5, 1250),
    ];
  },
  /** C10 Thợ xây: bricks are laid course by course, smoothed with the trowel, a house stands there. */
  free_build: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 1.4);
    const u = x.u;
    const laid = [[-0.55, 0.6], [0, 0.6], [0.55, 0.6], [-0.28, 0.28], [0.28, 0.28], [-0.55, -0.04], [0, -0.04], [0.55, -0.04]];
    return [
      ...laid.map(([a, b], i): Actor => ({
        print: 'brick', ms: 1300 - i * 60, delay: i * 80,
        keys: [{ at: 0, ...add(p, a * u, b * u - 1.6 * u), size: 0.66, turn: 25, alpha: 0 }, { at: 0.2, ...add(p, a * u, b * u), size: 0.66 }, { at: 0.86, ...add(p, a * u, b * u), size: 0.66 }, { at: 1, ...add(p, a * u, b * u), size: 0.6, alpha: 0 }],
      })),
      {
        print: 'trowel', ms: 1200, delay: 150,
        keys: range(7).map((i): Key => ({ at: i / 6, ...add(p, (i % 2 ? 0.9 : -0.9) * u, (0.5 - i * 0.16) * u), size: 1, turn: i % 2 ? 20 : -15, alpha: i === 0 || i === 6 ? 0 : 1 })),
      },
      ...dust(x, p, 1150, 6),
      x.slam('house', p, 1.8, 1150, 1100),
      x.toss('hardhat', add(p, 0, -0.4 * u), add(p, 0.2 * u, -1.1 * u), 1, 0.9, 1400, 800, 360),
    ];
  },
  /** C11 F0 chứng khoán: the chart falls and falls, and he is under it with a net. */
  buy_mortgaged: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 1.6);
    const u = x.u;
    return [
      { print: 'chartDown', ms: 1000, keys: [{ at: 0, ...add(p, -0.3 * u, -2.2 * u), size: 1.2, turn: -10, alpha: 0 }, { at: 0.2, ...add(p, 0.3 * u, -1.5 * u), size: 1.3, turn: 12 }, { at: 0.5, ...add(p, -0.2 * u, -0.7 * u), size: 1.3, turn: -14 }, { at: 0.9, ...p, size: 0.8, turn: 20 }, { at: 1, ...p, size: 0.5, turn: 25, alpha: 0 }] },
      { print: 'net', ms: 1500, delay: 450, keys: [{ at: 0, ...add(p, 1.4 * u, 1.2 * u), size: 1.7, turn: 50, alpha: 0 }, { at: 0.3, ...add(p, 0.35 * u, 0.4 * u), size: 1.8, turn: -8 }, { at: 0.42, ...add(p, 0.35 * u, 0.25 * u), size: 1.9 }, { at: 0.85, ...add(p, 0.35 * u, 0.1 * u), size: 1.9, turn: 5 }, { at: 1, ...add(p, 0.35 * u, -0.3 * u), size: 1.5, alpha: 0 }] },
      x.pop('chartUp', add(p, 0, -0.7 * u), 1.3, 1050, 1000),
      ...x.spray(['note'], p, 7, 1.7, 0.65, 1050),
    ];
  },
  /** C12 Tổ trưởng dân phố: the ward's loudspeaker calls three times, envelopes come from every house. */
  collect_contribution: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.6);
    const u = x.u;
    const box = add(p, 0, 0.7 * u);
    return [
      x.swing('loudspeaker', add(p, 0, -0.45 * u), 1.6, 10, 5, 0, 1700),
      ...range(3).flatMap((i) => [1, -1].map((way): Actor => ({
        print: 'sound', ms: 650, delay: 120 + i * 330, ease: settling,
        keys: [{ at: 0, ...add(p, way * 0.7 * u, -0.6 * u), size: 0.5, wide: way }, { at: 1, ...add(p, way * 2 * u, -0.9 * u), size: 1.5, wide: way, alpha: 0 }],
      }))),
      x.pop('drawer', box, 1.2, 300, 1900),
      ...x.others(e.player).flatMap((id, i) => [0, 1].map((k) => x.toss('envelope', x.piece(id), box, 1.5, 0.75, 500 + i * 110 + k * 160, 800, 200))),
    ];
  },
  /** C12, his second: the report is written, stamped, and the tile fenced off on both sides. */
  close_tile: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 1.4);
    const u = x.u;
    return [
      { print: 'clipboard', ms: 1500, keys: [{ at: 0, ...add(p, 0, -1.5 * u), size: 1.6, alpha: 0 }, { at: 0.15, ...add(p, 0, -0.3 * u), size: 1.6, turn: -5 }, { at: 0.85, ...add(p, 0, -0.3 * u), size: 1.6, turn: -5 }, { at: 1, ...add(p, 0, -0.6 * u), size: 1.3, alpha: 0 }] },
      x.slam('seal', add(p, 0.45 * u, 0.05 * u), 0.75, 420, 1080, 12),
      ...[-1, 1].map((k) => ({
        print: 'barrier' as const, ms: 1700, delay: 650,
        keys: [{ at: 0, ...add(p, k * 2.6 * u, 0.75 * u), size: 1.1, alpha: 0 }, { at: 0.2, ...add(p, k * 0.5 * u, 0.75 * u), size: 1.1, turn: -k * 7 }, { at: 0.26, ...add(p, k * 0.58 * u, 0.75 * u), size: 1.1 }, { at: 0.85, ...add(p, k * 0.58 * u, 0.75 * u), size: 1.1 }, { at: 1, ...add(p, k * 0.58 * u, 0.75 * u), size: 1, alpha: 0 }],
      })),
    ];
  },
  /** C13 Thánh săn sale: scissors snip the price tag in two, both halves drop, the bag carries it home. */
  flash_sale: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 1.5);
    const u = x.u;
    return [
      ...[-1, 1].map((k) => ({
        print: 'tag' as const, ms: 1350,
        keys: [{ at: 0, ...p, size: 0.4, alpha: 0 }, { at: 0.12, ...p, size: 1.7, wide: 1 }, { at: 0.45, ...p, size: 1.7 }, { at: 0.75, ...add(p, k * 0.9 * u, 0.1 * u), size: 1.2, turn: k * 40 }, { at: 1, ...add(p, k * 1.3 * u, 1.2 * u), size: 0.9, turn: k * 95, alpha: 0 }],
      })),
      { print: 'scissors', ms: 950, keys: [{ at: 0, ...add(p, 0, 2 * u), size: 1.4, alpha: 0 }, { at: 0.3, ...add(p, 0, 0.9 * u), size: 1.4, wide: 1.25 }, { at: 0.42, ...add(p, 0, 0.7 * u), size: 1.4, wide: 0.6 }, { at: 0.54, ...add(p, 0, 0.6 * u), size: 1.4, wide: 1.25 }, { at: 0.66, ...add(p, 0, 0.4 * u), size: 1.4, wide: 0.5 }, { at: 1, ...add(p, 0, 1.4 * u), size: 1.2, alpha: 0 }] },
      x.bloom('bolt', add(p, 0, -0.4 * u), 1.7, 600, 420),
      x.toss('bag', p, x.inside(x.piece(e.player)), 1.7, 1.3, 1000, 850, -20),
    ];
  },
  /** C14 Chủ trọ: the key turns, the door swings open, a higher price hangs behind it. */
  raise_rent: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 1.5);
    const u = x.u;
    return [
      x.pop('signUp', add(p, 0, -0.1 * u), 1.6, 750, 1300),
      { print: 'door', ms: 1300, keys: [{ at: 0, ...p, size: 0.5, alpha: 0 }, { at: 0.12, ...p, size: 1.9 }, { at: 0.5, ...p, size: 1.9 }, { at: 0.8, ...add(p, -0.75 * u, 0), size: 1.9, wide: 0.12 }, { at: 0.92, ...add(p, -0.75 * u, 0), size: 1.9, wide: 0.12 }, { at: 1, ...add(p, -0.75 * u, 0), size: 1.9, wide: 0.1, alpha: 0 }] },
      { print: 'key', ms: 850, keys: [{ at: 0, ...add(p, 1.8 * u, 0.6 * u), size: 1, turn: -45, alpha: 0 }, { at: 0.35, ...add(p, 0.35 * u, 0.1 * u), size: 1, turn: -45 }, { at: 0.5, ...add(p, 0.35 * u, 0.1 * u), size: 1, turn: 45 }, { at: 0.62, ...add(p, 0.35 * u, 0.1 * u), size: 1, turn: 135 }, { at: 1, ...add(p, 0.6 * u, 0.8 * u), size: 0.9, turn: 160, alpha: 0 }] },
      ...x.drift(['coin'], p, 6, -1, 0.5, 950, 1),
    ];
  },
  /** C15 Thầy phong thủy: the compass turns under the house, a cloud lifts it, sets it down elsewhere. */
  move_house: (x, e) => {
    const [a, b] = [x.inside(x.land(e.from), 1.3), x.inside(x.land(e.propertyId), 1.3)];
    const u = x.u;
    const trip = (print: PrintName, size: number, down: number): Actor => ({
      print, ms: 1900, delay: 250,
      keys: [
        { at: 0, ...add(a, 0, down * u), size: size * 0.5, alpha: 0 }, { at: 0.15, ...add(a, 0, down * u), size }, { at: 0.28, ...add(a, 0, (down - 0.7) * u), size },
        ...[0.25, 0.5, 0.75].map((k): Key => ({ at: 0.28 + k * 0.5, ...add(mix(a, b, k), 0, (down - 0.9 - Math.sin(k * Math.PI)) * u), size: size * 1.1, turn: (k === 0.5 ? 1 : -1) * 4 })),
        { at: 0.78, ...add(b, 0, (down - 0.5) * u), size }, { at: 0.86, ...add(b, 0, down * u), size }, { at: 1, ...add(b, 0, down * u), size, alpha: 0 },
      ],
    });
    return [x.bloom('bagua', a, 2.3, 0, 1100, -270), x.bloom('bagua', b, 2.3, 1000, 1400, 270), trip('cloud', 1.9, 0.55), trip('house', 1.4, 0), ...dust(x, b, 1850, 6)];
  },
  /** C16 Tín dụng đen: a fin circles the victim, leaflets are pasted all around, the case lands. */
  forced_loan: (x, e) => {
    const p = x.inside(x.piece(e.target), 1.9);
    const u = x.u;
    const N = 16;
    return [
      {
        print: 'fin', ms: 1700,
        keys: range(N + 1).map((i): Key => {
          const a = (i / N) * TURN * 1.75;
          const r = 1.75 - (i / N) * 0.8;
          return { at: i / N, ...add(p, Math.cos(a) * r * u, Math.sin(a) * r * 0.75 * u), size: 0.95, wide: Math.sin(a) > 0 ? -1 : 1, alpha: i === 0 || i === N ? 0 : 1 };
        }),
      },
      ...[[-1.1, -0.8, -14], [1, -0.9, 11], [1.2, 0.5, -9], [-1.2, 0.55, 16], [0, -1.35, 4]].map(([a, b, t], i) => x.slam('leaflet', add(p, a * u, b * u), 0.85, 500 + i * 130, 1300, t)),
      x.toss('briefcase', x.piece(e.player), p, 1.6, 1.4, 300, 900, 360),
      x.slam('briefcase', p, 1.5, 1180, 900),
    ];
  },
  /** C17 Bác sĩ lạ: a ring of sparks opens on both pieces, an eye watches. */
  portal: (x, e) => {
    const gates = [x.inside(x.piece(e.player), 1.7), x.inside(x.piece(e.target), 1.7)];
    const u = x.u;
    return [
      ...gates.map((p, i): Actor => ({
        print: 'portal', ms: 1900, delay: i * 120,
        keys: [{ at: 0, ...p, size: 0.1, alpha: 0 }, { at: 0.3, ...p, size: 2.7, turn: 400, wide: 0.75 }, { at: 0.75, ...p, size: 2.7, turn: 900 }, { at: 1, ...p, size: 0.1, turn: 1300, alpha: 0 }],
      })),
      ...gates.flatMap((p) => range(x.set.many(9)).map((i): Actor => {
        // Off the rim, along it: like a grinding wheel.
        const a = (i / 9) * TURN;
        const rim = add(p, Math.cos(a) * 1.15 * u, Math.sin(a) * 1.15 * u);
        return { print: 'star', ms: 520, delay: 300 + i * 90, ease: settling, keys: [{ at: 0, ...rim, size: 0.42 }, { at: 1, ...add(rim, -Math.sin(a) * 1.1 * u, Math.cos(a) * 1.1 * u + 0.3 * u), size: 0.12, turn: 200, alpha: 0 }] };
      })),
      x.bloom('amulet', gates[0], 1.2, 550, 1100),
    ];
  },
  /** C18 Streamer Tộc trưởng: on air under the feather crown; hearts, thumbs and gifts stream up. */
  stream_fundraiser: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.7);
    const u = x.u;
    return [
      x.swing('headdress', add(p, 0, -1 * u), 1.6, 7, 4, 150, 1900),
      x.pop('phone', add(p, 0, 0.25 * u), 1.6, 0, 2000),
      ...range(x.set.many(15)).map((i): Actor => {
        const side = i % 2 ? 1 : -1;
        const a = add(p, side * between(0.8, 1.3) * u, 1 * u);
        return { print: (['heart', 'thumb', 'heart', 'gift'] as const)[i % 4], ms: 1200, delay: 200 + i * 75, ease: settling, keys: [{ at: 0, ...a, size: 0.2, alpha: 0 }, { at: 0.25, ...add(a, -side * 0.3 * u, -0.7 * u), size: 0.65, turn: -10 }, { at: 0.6, ...add(a, side * 0.25 * u, -1.7 * u), size: 0.65, turn: 10 }, { at: 1, ...add(a, -side * 0.2 * u, -2.7 * u), size: 0.5, alpha: 0 }] };
      }),
    ];
  },
  /** C18, his second: a cockfight, as on the old prints. One bird from each side, three clashes. */
  pk_live: (x, e) => {
    const [a, b] = [x.piece(e.player), x.piece(e.target)];
    const m = x.middle;
    const u = x.u;
    const bird = (from: Point, way: 1 | -1): Actor => ({
      print: 'rooster', ms: 2100,
      keys: [
        { at: 0, ...from, size: 1.1, wide: way, alpha: 0 }, { at: 0.07, ...mix(from, m, 0.1), size: 1.2, wide: way }, { at: 0.26, ...add(m, -way * 1.7 * u, 0), size: 2.2, wide: way },
        ...range(3).flatMap((i): Key[] => [
          { at: 0.34 + i * 0.17, ...add(m, -way * 0.75 * u, (i % 2 === (way > 0 ? 0 : 1) ? -0.7 : 0) * u), size: 2.2, wide: way, turn: way * 16 },
          { at: 0.42 + i * 0.17, ...add(m, -way * 1.6 * u, 0), size: 2.2, wide: way, turn: -way * 7 },
        ]),
        { at: 0.9, ...add(m, -way * 1.6 * u, 0), size: 2.2, wide: way }, { at: 1, ...add(m, -way * 1.9 * u, 0), size: 1.8, wide: way, alpha: 0 },
      ],
    });
    return [bird(a, 1), bird(b, -1), ...range(3).flatMap((i) => [x.bloom('bang', add(m, 0, (i - 1) * 0.35 * u), 1.4, 650 + i * 357, 340), ...x.spray(['feather'], m, 4, 1.8, 0.6, 680 + i * 357)])];
  },
  /** C19 Cán bộ thuế: the gavel comes down three times, the tile is taped over, the deed is torn off. */
  foreclose: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 1.6);
    const u = x.u;
    const head = add(p, 0.75 * u, -0.75 * u);
    return [
      x.pop('abacus', add(p, -0.95 * u, -1.05 * u), 1.1, 0, 1500),
      {
        print: 'gavel', ms: 1500,
        keys: [{ at: 0, ...head, size: 1.8, turn: 45, alpha: 0 }, ...range(3).flatMap((i): Key[] => [{ at: 0.1 + i * 0.22, ...add(head, 0.15 * u, -0.2 * u), size: 1.8, turn: 50 }, { at: 0.2 + i * 0.22, ...add(head, -0.2 * u, 0.25 * u), size: 1.8, turn: -28 }]), { at: 0.85, ...add(head, 0, -0.1 * u), size: 1.8, turn: 10 }, { at: 1, ...add(head, 0.3 * u, -0.5 * u), size: 1.5, turn: 40, alpha: 0 }],
      },
      ...range(3).map((i) => x.bloom('bang', add(p, -0.1 * u, 0.15 * u), 1 + i * 0.35, 290 + i * 330, 280)),
      x.slam('banned', p, 1.7, 1050, 1200),
      x.toss('deed', p, x.middle, 1.8, 1.2, 1150, 900, -240),
    ];
  },
  /** C20 Đại Ái Tiên Tôn: the cicada spreads its wings, the dial runs backwards, everything returns to it. */
  rewind: (x, e) => {
    const p = x.middle;
    const u = x.u;
    const N = x.set.many(14);
    return [
      { print: 'sundial', ms: 2300, keys: [{ at: 0, ...p, size: 0.5, alpha: 0 }, { at: 0.15, ...p, size: 3.4, turn: 0 }, { at: 0.35, ...p, size: 3.6, turn: -120 }, { at: 0.82, ...p, size: 3.6, turn: -1080 }, { at: 1, ...p, size: 1, turn: -1300, alpha: 0 }] },
      { print: 'cicada', ms: 2200, delay: 150, keys: [{ at: 0, ...add(p, 0, 1.5 * u), size: 1, alpha: 0 }, { at: 0.2, ...p, size: 2.2 }, ...range(10).map((i): Key => ({ at: 0.25 + i * 0.06, ...add(p, 0, (i % 2 ? -0.08 : 0.08) * u), size: 2.2, wide: i % 2 ? 0.72 : 1.12 })), { at: 1, ...add(p, 0, -2 * u), size: 1.2, alpha: 0 }] },
      // Petals and butterflies fly back to where they came from.
      ...range(N).map((i): Actor => {
        const a = (i / N) * TURN;
        const key = (at: number, r: number, twist: number, size: number, alpha = 1): Key => ({ at, ...add(p, Math.cos(a - twist) * r * u, Math.sin(a - twist) * r * u), size, turn: -twist * 90, alpha });
        return { print: i % 3 ? 'petal' : 'butterfly', ms: 1500, delay: 250 + (i % 5) * 110, keys: [key(0, 5, 0, 0.5, 0), key(0.2, 4.4, 0.35, 0.8), key(0.6, 2.8, 1.2, 0.75), key(1, 0.4, 2.6, 0.2, 0)] };
      }),
      x.bloom('sundial', x.inside(x.piece(e.player)), 1.5, 500, 1500, -720),
    ];
  },
  /** C21 Cảnh sát: the whistle, lights on both sides, and the cuffs close. */
  arrest: (x, e) => {
    const p = x.inside(x.piece(e.target), 1.7);
    const cop = x.inside(x.piece(e.player), 1.2);
    const u = x.u;
    return [
      x.swing('whistle', cop, 1.4, 13, 5, 0, 1000),
      { print: 'cuffs', ms: 1700, delay: 350, keys: [{ at: 0, ...cop, size: 0.8, turn: -200, alpha: 0 }, { at: 0.3, ...add(p, 0, -0.4 * u), size: 2.1, turn: 0, wide: 1.25 }, { at: 0.38, ...p, size: 1.8, wide: 0.85 }, { at: 0.45, ...p, size: 1.9 }, { at: 0.86, ...p, size: 1.9 }, { at: 1, ...p, size: 1.5, alpha: 0 }] },
      ...range(6).map((i) => x.bloom('siren', add(p, (i % 2 ? 1.35 : -1.35) * u, -0.9 * u), 1, 500 + i * 190, 330)),
    ];
  },
  /** C22 Hướng dẫn viên: the flag goes ahead, a line of conical hats behind it, a picture at the gate. */
  tour: (x, e) => {
    const gate = x.inside(x.tile(0), 1.4);
    const from = x.middle;
    const path = range(9).map((i) => add(mix(from, gate, i / 8), 0, Math.sin((i / 8) * Math.PI) * 0.5 * x.u));
    const guests = Math.min(5, Math.max(2, Number(e.guests) || 3));
    return [
      x.walk('tourflag', path, 1.6, 1500, 0, 0.2),
      ...range(guests).map((i) => x.walk('tourist', path, 1.15, 1500, 190 * (i + 1), 0.24)),
      x.pop('camera', add(gate, -0.9 * x.u, -0.9 * x.u), 1.3, 1500, 1100),
      x.bloom('flash', gate, 2.2, 1900, 340),
    ];
  },
  /** C22, the second: a cyclo comes pedalling along the street, leaves blowing after it. */
  stroll: (x, e) => {
    const to = Number(e.position) || 0;
    const n = D.board.length;
    const path = range(6).map((i) => x.tile((to - 5 + i + n) % n));
    return [
      x.walk('cyclo', path, 1.9, 1700, 0, 0.1),
      ...range(x.set.many(8)).map((i): Actor => {
        const p = mix(path[Math.floor((i / 8) * 5)], path[Math.floor((i / 8) * 5) + 1], 0.5);
        return { print: i % 2 ? 'petal' : 'leaf', ms: 1100, delay: 250 + i * 170, ease: settling, keys: [{ at: 0, ...p, size: 0.2, alpha: 0 }, { at: 0.4, ...add(p, 0.5 * x.u, -0.7 * x.u), size: 0.6, turn: 120 }, { at: 1, ...add(p, 1.1 * x.u, 0.4 * x.u), size: 0.5, turn: 320, alpha: 0 }] };
      }),
    ];
  },
  /** C23 Kỹ thuật viên: the clock rings past midnight, sun and moon go round it, coffee and wrench again. */
  overtime: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.9);
    const u = x.u;
    const sky = (print: PrintName, half: number): Actor => ({
      print, ms: 1900,
      keys: range(9).map((i): Key => {
        const a = Math.PI * (half + i / 8);
        return { at: i / 8, ...add(p, -Math.cos(a) * 1.6 * u, -Math.sin(a) * 1.5 * u), size: 0.9, alpha: i === 0 || i === 8 ? 0 : 1 };
      }),
    });
    return [sky('moon', 0), sky('sun', 1), x.swing('clock', p, 1.9, 11, 8, 100, 1800), x.swing('wrench', add(p, 1.15 * u, 0.85 * u), 1.1, 40, 3, 500, 1400), x.pop('phin', add(p, -1.15 * u, 0.85 * u), 1.1, 400, 1500), ...x.drift(['smoke'], add(p, -1.15 * u, 0.5 * u), 3, -1, 0.5, 800, 0.2, 1)];
  },
  /** C24 Tù nhân: the hand goes up, the cage comes down. */
  self_jail: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.5);
    const u = x.u;
    return [
      { print: 'hand', ms: 1900, keys: [{ at: 0, ...add(p, 0, 1 * u), size: 0.8, alpha: 0 }, { at: 0.15, ...add(p, 0, -0.1 * u), size: 1.4, turn: -8 }, { at: 0.27, ...add(p, 0, -0.1 * u), size: 1.4, turn: 8 }, { at: 0.36, ...add(p, 0, 0), size: 1.3 }, { at: 0.88, ...p, size: 1.3 }, { at: 1, ...p, size: 1.1, alpha: 0 }] },
      { print: 'cage', ms: 1450, delay: 500, keys: [{ at: 0, ...add(p, 0, -3 * u), size: 2.2, alpha: 0 }, { at: 0.18, ...add(p, 0, 0.12 * u), size: 2.2 }, { at: 0.25, ...add(p, 0, -0.18 * u), size: 2.2 }, { at: 0.32, ...p, size: 2.2 }, { at: 0.86, ...p, size: 2.2 }, { at: 1, ...p, size: 2, alpha: 0 }] },
      ...dust(x, add(p, 0, 0.5 * u), 760, 7),
      x.slam('lock', add(p, 0, 0.75 * u), 0.8, 1000, 950),
    ];
  },
  /** C25 Phú thợ điện: the sun rises over the tile, the panel unfolds in its light, sparks run off it. */
  solar_panel: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 1.9);
    const u = x.u;
    return [
      { print: 'sun', ms: 2100, keys: [{ at: 0, ...add(p, -1.5 * u, 0.4 * u), size: 1, alpha: 0 }, { at: 0.35, ...add(p, -0.5 * u, -1.15 * u), size: 1.9, turn: 50 }, { at: 0.85, ...add(p, 0.1 * u, -1.25 * u), size: 1.9, turn: 90 }, { at: 1, ...add(p, 0.6 * u, -1.3 * u), size: 1.4, turn: 110, alpha: 0 }] },
      { print: 'panel', ms: 1700, delay: 350, keys: [{ at: 0, ...add(p, 0, 0.5 * u), size: 1.8, wide: 0.05, alpha: 0 }, { at: 0.1, ...add(p, 0, 0.5 * u), size: 1.8, wide: 0.1 }, { at: 0.25, ...add(p, 0, 0.5 * u), size: 1.8, wide: 0.5 }, { at: 0.38, ...add(p, 0, 0.5 * u), size: 1.8, wide: 1.06 }, { at: 0.45, ...add(p, 0, 0.5 * u), size: 1.8 }, { at: 0.85, ...add(p, 0, 0.5 * u), size: 1.8 }, { at: 1, ...add(p, 0, 0.5 * u), size: 1.5, alpha: 0 }] },
      ...x.spray(['bolt'], add(p, 0, 0.4 * u), 7, 1.7, 0.65, 1050),
    ];
  },
  /** C26 Thủy Tinh: waves roll along the whole side, carp leap out of them, rain. */
  flood: (x, e) => {
    const side = D.board.length / 4;
    const at = (i: number): Point => x.tile((((Number(e.side) || 0) * side + i) % D.board.length + D.board.length) % D.board.length);
    const [a, b] = [at(0), at(side)];
    const way = b.x === a.x ? (b.y > a.y ? 1 : -1) : b.x > a.x ? 1 : -1;
    const mid = mix(a, b, 0.5);
    return [
      ...range(5).map((i): Actor => ({
        print: 'wave', ms: 1700, delay: i * 170,
        keys: range(9).map((k): Key => ({ at: k / 8, ...add(x.inside(mix(a, b, k / 8), 0.9), 0, Math.sin(k * 1.6 + i) * 0.18 * x.u), size: 1.9 - (i % 2) * 0.5, wide: way, turn: Math.sin(k * 1.6 + i) * 7, alpha: k === 0 || k === 8 ? 0 : 1 })),
      })),
      ...[0.2, 0.5, 0.75].map((k, i) => {
        const [s, t] = [x.inside(mix(a, b, k)), x.inside(mix(a, b, k + 0.17))];
        const leap = x.toss('carp', s, t, s.y < x.set.h * 0.3 ? -1.7 : 1.9, 1.3, 500 + i * 330, 850, way * 60);
        return { ...leap, keys: leap.keys.map((q) => ({ ...q, wide: way, turn: (q.turn ?? 0) - way * 30 })) };
      }),
      ...range(x.set.many(12)).map((i): Actor => {
        const p = mix(a, b, (i * 0.37) % 1);
        return { print: 'drop', ms: 650, delay: 200 + i * 100, keys: [{ at: 0, ...add(mix(p, mid, 0.1), 0.2 * x.u, -1.9 * x.u), size: 0.4, turn: 8, alpha: 0 }, { at: 0.2, ...add(p, 0.15 * x.u, -1.4 * x.u), size: 0.45, turn: 8 }, { at: 1, ...p, size: 0.4, turn: 8, alpha: 0 }] };
      }),
    ];
  },
  /** C27 MC danh hài: the curtain parts, a light falls on the piece, the fan snaps open. */
  promote: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.9);
    const u = x.u;
    return [
      x.bloom('beam', add(p, 0, -0.1 * u), 2.9, 450, 1700),
      ...[1, -1].map((k): Actor => ({
        print: 'curtain', ms: 2100,
        keys: [{ at: 0, ...add(p, -k * 0.55 * u, 0), size: 2.6, wide: k, alpha: 0 }, { at: 0.1, ...add(p, -k * 0.55 * u, 0), size: 2.6, wide: k }, { at: 0.22, ...add(p, -k * 0.55 * u, 0), size: 2.6, wide: k }, { at: 0.42, ...add(p, -k * 1.5 * u, 0), size: 2.6, wide: k * 0.55 }, { at: 0.86, ...add(p, -k * 1.5 * u, 0), size: 2.6, wide: k * 0.55 }, { at: 1, ...add(p, -k * 1.8 * u, 0), size: 2.6, wide: k * 0.3, alpha: 0 }],
      })),
      { print: 'fan', ms: 1300, delay: 750, keys: [{ at: 0, ...add(p, 0, 0.25 * u), size: 1.6, wide: 0.05, alpha: 0 }, { at: 0.2, ...add(p, 0, 0.1 * u), size: 1.6, wide: 1.1 }, { at: 0.4, ...add(p, 0, 0.1 * u), size: 1.6, turn: -14 }, { at: 0.6, ...add(p, 0, 0.1 * u), size: 1.6, turn: 14 }, { at: 0.85, ...add(p, 0, 0.1 * u), size: 1.6 }, { at: 1, ...add(p, 0, 0.1 * u), size: 1.4, wide: 0.1, alpha: 0 }] },
      x.toss('mic', add(p, 0.9 * u, 0.9 * u), add(p, 0.55 * u, 0.6 * u), 1.7, 0.95, 850, 1000, 720),
      ...x.drift(['petal'], add(p, 0, -0.6 * u), 6, 1, 0.45, 1000, 1.1),
    ];
  },
  /** C28 Thuyền trưởng: the helm turns, a junk under full sail comes in over the swell. */
  sail: (x, e) => {
    const p = x.inside(x.tile(e.position), 1.6);
    const u = x.u;
    const from = mix(p, x.middle, 0.75);
    const back = p.x < from.x ? -1 : 1;
    return [
      x.bloom('helm', from, 1.7, 0, 1000, 400),
      ...range(3).map((i): Actor => ({
        print: 'wave', ms: 1900, delay: 150,
        keys: range(7).map((k): Key => ({ at: k / 6, ...add(mix(from, p, Math.min(1, k / 5)), (i - 1) * 0.85 * u, (0.85 + Math.sin(k * 2 + i * 2) * 0.13) * u), size: 0.95, wide: back, alpha: k === 0 || k === 6 ? 0 : 1 })),
      })),
      {
        print: 'junk', ms: 2100, delay: 100,
        keys: range(9).map((k): Key => ({ at: k / 8, ...add(mix(from, p, Math.min(1, k / 6)), 0, Math.sin(k * 1.9) * 0.13 * u), size: 0.9 + Math.min(1, k / 5) * 1.3, wide: back, turn: k % 2 ? 7 : -7, alpha: k === 0 || k === 8 ? 0 : 1 })),
      },
      ...x.spray(['drop'], add(p, 0, 0.5 * u), 8, 1.6, 0.5, 1450),
    ];
  },
  /** C29 J79: two spotlights sweep the tile, a row of lightsticks waves to the lute. */
  concert: (x, e) => {
    const p = x.inside(x.land(e.propertyId), 2);
    const u = x.u;
    return [
      ...[1, -1].map((k): Actor => ({
        print: 'beam', ms: 2100,
        keys: range(7).map((i): Key => ({ at: i / 6, ...add(p, k * 0.8 * u, -0.5 * u), size: 2.8, turn: k * (i % 2 ? 24 : -16), alpha: i === 0 || i === 6 ? 0 : 1 })),
      })),
      x.swing('lute', add(p, 0, -0.35 * u), 1.8, 12, 5, 150, 1900),
      ...range(5).map((i) => x.swing('lightstick', add(p, (i - 2) * 0.72 * u, 1.05 * u), 0.95, 20, 5, 250, 1800)),
      ...x.drift(['melody', 'heart'], add(p, 0, -0.4 * u), 8, -1, 0.6, 500, 1.4),
    ];
  },
  /** C30 Tiếp viên hàng không: a plane loops over the middle, leaves clouds, and lets a die fall. */
  third_die: (x) => {
    const m = x.middle;
    const r = Math.min(2.2 * x.u, x.set.w * 0.2);
    const N = 14;
    const at = (i: number): Point => {
      const a = (i / N) * TURN + Math.PI / 2;
      const t = (i / N - 0.5) * 2;
      return add(m, -Math.cos(a) * -r + t * r * 1.5, Math.sin(a) * r * 0.75 - r * 0.75);
    };
    const keys = range(N + 1).map((i): Key => {
      const [q, z] = [at(Math.max(0, i - 0.5)), at(Math.min(N, i + 0.5))];
      const raw = (Math.atan2(z.y - q.y, z.x - q.x) * 180) / Math.PI;
      return { at: i / N, ...at(i), size: 1.9, turn: raw, alpha: i === 0 || i === N ? 0 : 1 };
    });
    // Turned on, never the long way back between two keys.
    for (let i = 1; i < keys.length; i++) while (Math.abs(keys[i].turn! - keys[i - 1].turn!) > 180) keys[i].turn! += keys[i].turn! < keys[i - 1].turn! ? 360 : -360;
    return [
      ...[1, 3, 5, 7, 9, 11, 13].map((i) => x.bloom('cloud', at(i), 0.95, (i / N) * 1500 + 90, 900)),
      { print: 'plane', ms: 1500, keys },
      x.toss('die', at(N / 2), add(m, 0, 1 * x.u), 0.4, 1.1, 700, 800, 540),
    ];
  },
  /** C31 Trưởng đoàn đi bão: the whole column with drum, horn and festival flags, along the tiles it swept. */
  parade: (x, e) => {
    const n = D.board.length;
    const to = Number(e.position) || 0;
    const steps = Math.min(12, Math.max(1, Number(e.die) || (to - x.posOf(e.player) + n) % n || 1));
    const path = range(steps + 1).map((i) => x.tile((to - steps + i + n) % n));
    const end = x.inside(path[steps], 1.6);
    const ms = 700 + steps * 150;
    return [
      ...(['festflag', 'stormrider', 'drum', 'stormrider', 'trumpet', 'stormrider'] as const).map((print, i) => x.walk(print, path, print === 'stormrider' ? 1.5 : 1.25, ms, i * 240, 0.16)),
      x.bloom('crackers', end, 2, ms, 1000),
      ...x.spray(['shred', 'star', 'shred'], end, 14, 2, 0.45, ms + 250),
    ];
  },
  /** C32 Thánh Nhọ: a fire in the pan, the black cat jumps over it and is gone, the broom sweeps up. */
  burn_luck: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.9);
    const u = x.u;
    return [
      { print: 'brazier', ms: 2100, keys: [{ at: 0, ...add(p, 0, 0.5 * u), size: 0.5, alpha: 0 }, { at: 0.1, ...add(p, 0, 0.4 * u), size: 1.7 }, ...range(8).map((i): Key => ({ at: 0.18 + i * 0.08, ...add(p, 0, 0.4 * u), size: 1.7 + (i % 2) * 0.14, wide: i % 2 ? 0.94 : 1.05 })), { at: 0.9, ...add(p, 0, 0.4 * u), size: 1.6 }, { at: 1, ...add(p, 0, 0.5 * u), size: 1.2, alpha: 0 }] },
      x.toss('cat', add(p, -1.8 * u, 0.6 * u), add(p, 1.8 * u, 0.6 * u), 2, 1.4, 450, 950, 30),
      ...x.drift(['smoke', 'flame'], p, 7, -1, 0.7, 350, 0.6),
      { print: 'broom', ms: 1000, delay: 1250, keys: range(7).map((i): Key => ({ at: i / 6, ...add(p, (0.9 + i * 0.12) * u, 0.75 * u), size: 1.3, turn: i % 2 ? 24 : -16, alpha: i === 0 || i === 6 ? 0 : 1 })) },
    ];
  },
  /** C33 Bà trà đá: the shoulder pole sways across the board, stools drop around it, tea is poured. */
  move_stall: (x, e) => {
    const p = x.inside(x.tile(e.position), 1.7);
    const moved = typeof e.was === 'number' && e.was !== e.position;
    const from = moved ? x.tile(e.was) : add(p, -3 * x.u, 0);
    const u = x.u;
    const T = 1000;
    return [
      x.walk('gig', range(8).map((i) => mix(from, p, i / 7)), 1.9, T, 0, 0.3),
      ...[[-1.1, 0.75], [1.1, 0.75], [-0.4, 1.05], [0.45, 1.05]].map(([a, b], i) => x.slam('stool', add(p, a * u, b * u), 0.7, T - 100 + i * 110, 1300)),
      { print: 'kettle', ms: 1300, delay: T, keys: [{ at: 0, ...add(p, -0.5 * u, -0.6 * u), size: 1.2, alpha: 0 }, { at: 0.18, ...add(p, -0.5 * u, -0.7 * u), size: 1.3 }, { at: 0.35, ...add(p, -0.5 * u, -0.7 * u), size: 1.3, turn: 42 }, { at: 0.75, ...add(p, -0.5 * u, -0.7 * u), size: 1.3, turn: 42 }, { at: 0.88, ...add(p, -0.5 * u, -0.7 * u), size: 1.3 }, { at: 1, ...add(p, -0.5 * u, -0.9 * u), size: 1, alpha: 0 }] },
      x.pop('tea', add(p, 0.4 * u, 0.1 * u), 1.2, T - 50, 1500),
      ...range(4).map((i) => x.toss('drop', add(p, 0.2 * u, -0.6 * u), add(p, 0.4 * u, -0.1 * u), 0, 0.3, T + 420 + i * 100, 220)),
    ];
  },
  /** C34 Bà trùm chợ: baskets in a ring, and the pig, the fish and the cock get away between them. */
  market: (x, e) => {
    const p = x.inside(x.piece(e.player), 2.6);
    const u = x.u;
    const run = (print: PrintName, y: number, delay: number, way: 1 | -1, hop: number): Actor => x.walk(print, range(7).map((i) => add(p, way * (i - 3) * 0.95 * u, y * u)), 1.4, 1500, delay, hop);
    return [
      ...range(5).map((i) => {
        const a = (i / 5) * TURN - Math.PI / 2;
        return x.slam('basket', add(p, Math.cos(a) * 1.7 * u, Math.sin(a) * 1.35 * u), 1.15, i * 110, 2000 - i * 90);
      }),
      run('pig', 0.55, 450, 1, 0.14),
      run('rooster', -0.45, 700, -1, 0.45),
      ...[0, 1].map((i) => x.toss('carp', p, add(p, (i ? 1.5 : -1.5) * u, 0.9 * u), 2, 0.95, 800 + i * 200, 850, i ? 200 : -200)),
      ...x.spray(['cabbage', 'coin'], p, 6, 1.7, 0.6, 1000),
    ];
  },
  /** C35 Dân độ xe: two cogs bite, the needle drops, the vehicle of that gear rolls out backfiring. */
  gear_down: (x, e) => {
    const p = x.inside(x.piece(e.player), 1.9);
    const u = x.u;
    const ride = VEHICLES[Number(e.stage)] ?? 'scooter';
    return [
      x.bloom('gear', add(p, -0.55 * u, -0.6 * u), 1.7, 0, 1200, 300),
      x.bloom('gear', add(p, 0.75 * u, -0.85 * u), 1.2, 60, 1150, -420),
      { print: 'dial', ms: 1200, delay: 250, keys: [{ at: 0, ...add(p, 0.9 * u, 0.55 * u), size: 0.4, turn: 90, alpha: 0 }, { at: 0.25, ...add(p, 0.9 * u, 0.55 * u), size: 1.2, turn: 100 }, { at: 0.55, ...add(p, 0.9 * u, 0.55 * u), size: 1.2, turn: -40 }, { at: 0.62, ...add(p, 0.9 * u, 0.55 * u), size: 1.2, turn: -20 }, { at: 0.85, ...add(p, 0.9 * u, 0.55 * u), size: 1.2, turn: -28 }, { at: 1, ...add(p, 0.9 * u, 0.55 * u), size: 0.8, alpha: 0 }] },
      { print: ride, ms: 1300, delay: 900, keys: [{ at: 0, ...add(p, -1.7 * u, 0.3 * u), size: 1.9, alpha: 0 }, { at: 0.12, ...add(p, -1.4 * u, 0.3 * u), size: 2, turn: -9 }, { at: 0.4, ...add(p, 0, 0.3 * u), size: 2, turn: 3 }, { at: 0.8, ...add(p, 0.3 * u, 0.3 * u), size: 2 }, { at: 1, ...add(p, 1.9 * u, 0.3 * u), size: 1.8, alpha: 0 }] },
      ...range(4).map((i) => x.bloom(i % 2 ? 'smoke' : 'puff', add(p, (-1.9 + i * 0.35) * u, 0.5 * u), 0.8, 1000 + i * 130, 650)),
    ];
  },
};

/** The scene of a skill that was used, ready to be played. */
export const sceneOf = (e: GameEvent, set: Scenery, state: PublicState): Actor[] => SCENES[String(e.skill)]?.(new Stage(set, state), e) ?? [];

/** An event of each skill as the engine would send it: to draw a scene's pictures ahead of time, and for the tests. */
export function sampleUse(skill: string, player: string, target: string): GameEvent {
  const ids = Object.keys(D.ownables);
  const group = Object.keys(D.groups)[0];
  return { type: 'skillUsed', skill, player, target, propertyId: ids[4], from: skill === 'move_house' ? ids[0] : target, group, side: 0, position: 12, was: 3, stage: 1, die: 4, guests: 3, amount: 100 } as unknown as GameEvent;
}
