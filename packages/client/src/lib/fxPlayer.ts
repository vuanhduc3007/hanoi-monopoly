/**
 * Plays the cues of lib/fx.ts and the scenes of lib/scenes.ts over the board, on one canvas:
 * woodcut pictures (art/prints.ts) at a place, a size and a turn worked out from the clock. As
 * elements of the page they each took a drawing layer; on a canvas ninety of them cost about as
 * much as one, and nothing at all runs between two effects.
 *
 * Without a graphics card every pixel of the canvas costs time in every frame of the page, drawn on
 * or not. So it is only as large as what is being played, and gone while nothing is.
 */
import type { PublicState } from '@hanoi-monopoly/engine';
import { INK, LINE, PAPER, PRINTS, type PrintName, type Shape } from '../art/prints';
import { COMMON_PRINTS, type Cue, type Place, type Tone } from './fx';
import { showMood } from './moods';
import { pace } from './pace';
import { flying, sampleUse, sceneOf, settling, steady, type Actor, type Ease, type Key, type Point, type Scenery } from './scenes';
import { spotsOf, type Spots } from './spots';

export interface Stage {
  positionOf: (player: string) => number | undefined;
  colorOf: (player: string) => string;
}

/** More than this at once is a cost without being any prettier. */
const MOST = 90;
/** Touch screens: fewer pieces, small and often weak devices. */
const FEWER = 0.6;
/** Frames between two looks at how the device keeps up. */
const LOOK_FRAMES = 24;
/** A slow device draws this layer at half the pace: the board under it needs the time more. */
const SLOW_FRAME_MS = 30;
/** Sharper than this costs memory and fill rate for little (as the 3D board). */
const MAX_RATIO = 1.5;
/** The light table: half the pixels to fill, which is what counts without a graphics card. */
const LIGHT_RATIO = 0.7;
const STAMP_MS = 1500;
const TILE_LAG_MS = 55;
/** Prints are drawn ahead of time, one whenever the browser is idle, from this long after the board opens. */
const AHEAD_AFTER_MS = 1200;
/** Each print is kept in up to three sizes: signs, props, leading pictures (× the size of a sign). */
const SIZES = [1.3, 2.8, 6];
/** The canvas grows by steps of this, CSS px: a new size means a new canvas. */
const STEP = 40;
/** Room around the 48 × 48 of a print: its paper edge, and pictures that lean out a little. */
const MARGIN = 3;
const EDGE = 5;
const GOLD = '#e3a72f';
const PURPLE = '#7a3e9d';
const TONES: Record<Tone, string> = { plain: INK, good: '#5f7f3a', bad: '#b8312f' };

interface Flight {
  born: number;
  ms: number;
  keys: Key[];
  ease: Ease;
  draw: (g: CanvasRenderingContext2D) => void;
}

/** Part of the board, CSS px. */
interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const media = (q: string): boolean => typeof matchMedia === 'function' && matchMedia(q).matches;
const between = (a: number, b: number): number => a + Math.random() * (b - a);
/** Between the two keys around `t` (pure — tested). */
export function poseAt(keys: Key[], t: number): Required<Omit<Key, 'at'>> {
  let i = 1;
  while (i < keys.length - 1 && t > keys[i].at) i++;
  const [a, b] = [keys[i - 1], keys[i]];
  const k = b.at > a.at ? Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at))) : 1;
  const mix = (x: number, y: number): number => x + (y - x) * k;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), size: mix(a.size ?? 1, b.size ?? 1), turn: mix(a.turn ?? 0, b.turn ?? 0), alpha: mix(a.alpha ?? 1, b.alpha ?? 1), wide: mix(a.wide ?? 1, b.wide ?? 1) };
}

/** Where a flight can be seen: `reach` is how far it goes from its middle at size 1 (pure — tested). */
export function areaOf(keys: Key[], reach: number): Area {
  const far = keys.map((k) => (k.size ?? 1) * reach);
  return {
    left: Math.min(...keys.map((k, i) => k.x - far[i])),
    top: Math.min(...keys.map((k, i) => k.y - far[i])),
    right: Math.max(...keys.map((k, i) => k.x + far[i])),
    bottom: Math.max(...keys.map((k, i) => k.y + far[i])),
  };
}

/** A print on a canvas, in its own 48 × 48 units: paper edge, then colour a hair beside the line. */
function drawPrint(g: CanvasRenderingContext2D, shapes: Shape[]): void {
  g.lineJoin = g.lineCap = 'round';
  const paths = shapes.map((s) => new Path2D(s[0]));
  g.strokeStyle = PAPER;
  g.lineWidth = EDGE;
  shapes.forEach(([, , w], i) => w !== 0 && g.stroke(paths[i]));
  shapes.forEach(([, fill, w = LINE, ink = INK], i) => {
    if (fill) {
      const off = w ? 1 : 0;
      g.translate(off * 0.8, off * 0.6);
      g.fillStyle = fill;
      g.fill(paths[i]);
      g.translate(off * -0.8, off * -0.6);
    }
    if (w > 0) {
      g.lineWidth = w;
      g.strokeStyle = ink;
      g.stroke(paths[i]);
    }
  });
}

/** Every print that was needed, drawn once per size. */
class Prints {
  private kept = new Map<string, HTMLCanvasElement>();

  /** `em`: the size of a sign in device pixels. */
  constructor(readonly em: number) {}

  /** The size to keep it in when it is shown `px` device pixels large. */
  sizeFor(px: number): number {
    const i = SIZES.findIndex((s) => s * this.em >= px * 0.9);
    return i < 0 ? SIZES.length - 1 : i;
  }

  get(name: PrintName, size: number): HTMLCanvasElement {
    const id = `${name}/${size}`;
    let canvas = this.kept.get(id);
    if (canvas) return canvas;
    canvas = document.createElement('canvas');
    const px = Math.ceil(SIZES[size] * this.em);
    canvas.width = canvas.height = px;
    const g = canvas.getContext('2d')!;
    const k = px / (48 + 2 * MARGIN);
    g.scale(k, k);
    g.translate(MARGIN, MARGIN);
    drawPrint(g, PRINTS[name]);
    this.kept.set(id, canvas);
    return canvas;
  }
}

export class FxPlayer {
  private g: CanvasRenderingContext2D | null;
  private live = new Set<Flight>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private gone = false;
  private frame = 0;
  private drawn = 0;
  private ratio = 1;
  /** The board, and the part of it the canvas has to cover. */
  private board = { w: 0, h: 0 };
  private area: Area | null = null;
  private stale = true;
  /** The same for the kept prints: they stay when the table gets light. */
  private sharp = 1;
  /** Size of a sign on the board, CSS px: it follows the tiles. */
  private em = 20;
  /** The short side of the smallest tile. */
  private side = 0;
  private font = 'sans-serif';
  private prints: Prints | null = null;
  private share = media('(pointer: coarse)') ? FEWER : 1;
  private counted = { from: 0, frames: 0 };

  constructor(
    private canvas: HTMLCanvasElement,
    private stage: Stage,
    /** What will be needed soon: the skills at the table. */
    private expected: () => { state: PublicState; skills: { skill: string; player: string }[] } | null = () => null,
  ) {
    // A browser that draws no canvas (or a test) goes without.
    this.g = typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d');
    canvas.hidden = true;
    if (this.g) this.after(AHEAD_AFTER_MS, () => this.drawAhead());
  }

  play(cues: Cue[]): void {
    // Nobody looks: nothing to catch up on later either.
    if (!cues.length || !this.g || document.hidden) return;
    const spots = this.setUp();
    if (!spots) return;
    // People who asked for less motion still get to read the stamps.
    const calm = media('(prefers-reduced-motion: reduce)');
    for (const cue of cues) {
      if (calm && cue.kind !== 'stamp') continue;
      if (cue.delay) this.after(cue.delay, () => this.one(cue, spots, calm));
      else this.one(cue, spots, calm);
    }
  }

  dispose(): void {
    this.gone = true;
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.live.clear();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private after(ms: number, f: () => void): void {
    const id = setTimeout(() => {
      this.timers.delete(id);
      f();
    }, ms);
    this.timers.add(id);
  }

  /** Canvas and signs in the size of the board now; null while there is no board to be seen. */
  private setUp(): Spots | null {
    const board = this.canvas.parentElement;
    if (!board) return null;
    const spots = spotsOf(board);
    const side = Math.min(...spots.tiles.map((s) => Math.min(s.w, s.h)));
    if (!Number.isFinite(side) || side <= 0) return null;
    this.side = side;
    this.em = Math.max(15, Math.min(38, side * 0.6));
    this.sharp = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
    this.ratio = this.sharp * (pace.light ? LIGHT_RATIO : 1);
    this.board = { w: spots.w, h: spots.h };
    this.stale = true;
    const em = Math.round(this.em * this.sharp);
    if (!this.prints || Math.abs(this.prints.em - em) > em * 0.25) {
      this.font = getComputedStyle(board).fontFamily || this.font;
      this.prints = new Prints(em);
    }
    return spots;
  }

  /** Drawing a print takes a moment on a weak device: done one at a time, while nothing goes on. */
  private drawAhead(): void {
    const spots = this.setUp();
    if (!spots) return;
    const jobs = new Map<string, () => void>();
    const want = (name: PrintName, size: number) => jobs.set(`${name}/${size}`, () => this.prints!.get(name, size));
    COMMON_PRINTS.forEach((name) => want(name, 0));
    const soon = this.expected();
    for (const { skill, player } of soon?.skills ?? []) {
      const target = soon!.state.players.find((p) => p.id !== player)?.id ?? player;
      for (const a of sceneOf(sampleUse(skill, player, target), this.scenery(spots), soon!.state)) want(a.print, this.sizeOf(a.keys, this.side));
    }
    const next = (): void => {
      if (this.gone || !jobs.size) return;
      if (!this.live.size) {
        const [id, draw] = jobs.entries().next().value!;
        jobs.delete(id);
        draw();
      }
      this.whenIdle(next);
    };
    this.whenIdle(next);
  }

  private whenIdle(f: () => void): void {
    // The timer is what dispose() stops.
    this.after(30, () => (typeof requestIdleCallback === 'function' ? void requestIdleCallback(f) : f()));
  }

  // ---------------------------------------------------------------- cues

  private one(c: Cue, spots: Spots, calm: boolean): void {
    const at = (p: Place) => this.point(p, spots);
    const side = this.side;
    switch (c.kind) {
      case 'mood':
        return showMood(c.player, c.mood);
      case 'coins':
        return this.coins(at(c.from), at(c.to), c.n);
      case 'fly':
        return this.arc(c.icon, at(c.from), at(c.to), side * 1.4, 700, 0, 1.5);
      case 'stamp':
        return this.stamp(at(c.at), c.icon, c.text, c.tone ?? 'plain', spots, calm);
      case 'burst':
        return this.burst(at(c.at), c.icons, this.many(c.n ?? 8));
      case 'rise':
      case 'fall':
        return this.drift(at(c.at), c.icons, this.many(c.n ?? 8), c.kind === 'rise' ? -1 : 1);
      case 'ring':
        return this.ring(at(c.at), side, c.player ? this.stage.colorOf(c.player) : GOLD, 0);
      case 'swirl':
        return this.swirl(at(c.at), c.icon);
      case 'sweep':
        return c.tiles.forEach((tile, i) => this.pop(at(tile), c.icon, i * TILE_LAG_MS));
      case 'scene':
        return sceneOf(c.event, this.scenery(spots), c.state).forEach((a) => this.act(a));
    }
  }

  private scenery(s: Spots): Scenery {
    return { u: this.side, w: s.w, h: s.h, tile: (position) => this.point(position, s), many: (n) => this.many(n) };
  }

  private act(a: Actor): void {
    this.picture(a.print, a.keys, a.ms, a.delay ?? 0, a.ease ?? steady, this.side);
  }

  private many(n: number): number {
    return Math.max(3, Math.round(n * this.share * (pace.light ? 0.5 : 1)));
  }

  private point(p: Place, s: Spots): Point {
    const mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    if (p === 'fund' && s.fund) return mid(s.fund);
    const tile = typeof p === 'object' ? this.stage.positionOf(p.player) : p;
    const spot = typeof tile === 'number' ? s.tiles[tile] : undefined;
    return spot ? mid(spot) : { x: s.w / 2, y: s.h * 0.46 };
  }

  private coins(from: Point, to: Point, n: number): void {
    const spread = this.side * 0.32;
    for (let i = 0; i < this.many(n); i++) {
      this.arc(
        'coin',
        { x: from.x + between(-spread, spread), y: from.y + between(-spread, spread) },
        { x: to.x + between(-spread, spread) * 0.5, y: to.y + between(-spread, spread) * 0.5 },
        this.side * between(0.9, 1.9),
        between(620, 780),
        i * 45,
        1,
      );
    }
  }

  /** Thrown from one point to another, over the top. */
  private arc(sign: PrintName, a: Point, b: Point, height: number, ms: number, delay: number, size: number): void {
    const STEPS = 10;
    const keys = Array.from({ length: STEPS + 1 }, (_, i): Key => {
      const at = i / STEPS;
      const up = Math.sin(at * Math.PI);
      return { at, x: a.x + (b.x - a.x) * at, y: a.y + (b.y - a.y) * at - up * height, size: size * (0.55 + up * 0.6), turn: at * 300, alpha: i === 0 || i === STEPS ? 0.2 : 1 };
    });
    this.sign(sign, keys, ms, delay, flying);
  }

  private stamp(p: Point, icon: PrintName, text: string | undefined, tone: Tone, s: Spots, calm: boolean): void {
    const g = this.g!;
    const em = this.em;
    const letters = Math.max(11, Math.min(15, em * 0.45));
    const font = `800 ${letters}px ${this.font}`;
    g.font = font;
    const words = text ? g.measureText(text).width + 16 : 0;
    const r = em * 0.83;
    // All of it stays on the board.
    const half = Math.max(words / 2, r) + 3;
    const low = r + (text ? letters * 1.15 + 3 : 0);
    const x = Math.max(half, Math.min(s.w - half, p.x));
    const y = Math.max(r + 3, Math.min(s.h - low - 3, p.y - (text ? letters * 0.5 : 0)));
    const keys: Key[] = calm
      ? [{ at: 0, x, y, alpha: 0 }, { at: 0.1, x, y }, { at: 0.85, x, y }, { at: 1, x, y, alpha: 0 }]
      : [
          { at: 0, x, y, size: 2.3, turn: -16, alpha: 0 },
          { at: 0.13, x, y, size: 0.88, turn: 4 },
          { at: 0.2, x, y, size: 1.06, turn: -2 },
          { at: 0.27, x, y },
          { at: 0.82, x, y },
          { at: 1, x, y: y - 14, size: 0.8, alpha: 0 },
        ];
    // Writing words again for every frame is slow: a stamp is made once, then moved as a picture.
    const [w, h] = [half * 2, r + 3 + low];
    const made = document.createElement('canvas');
    made.width = Math.ceil(w * this.ratio);
    made.height = Math.ceil(h * this.ratio);
    const c = made.getContext('2d')!;
    c.scale(this.ratio, this.ratio);
    c.translate(half, r + 3);
    c.beginPath();
    c.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    c.fillStyle = PAPER;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = TONES[tone];
    c.stroke();
    const print = em * 1.3;
    c.drawImage(this.prints!.get(icon, 0), -print / 2, -print / 2, print, print);
    if (text) {
      const top = r - 5;
      c.beginPath();
      c.roundRect(-words / 2, top, words, letters * 1.15 + 6, 6);
      c.fillStyle = TONES[tone];
      c.fill();
      c.font = font;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAPER;
      c.fillText(text, 0, top + (letters * 1.15 + 6) / 2 + 0.5);
    }
    this.add(keys, STAMP_MS, 0, steady, Math.hypot(half, low + 3), (on) => on.drawImage(made, -half, -r - 3, w, h));
  }

  private burst(p: Point, icons: PrintName[], n: number): void {
    const { side } = this;
    const from = Math.random() * Math.PI;
    for (let i = 0; i < n; i++) {
      const a = from + (i / n) * Math.PI * 2;
      const far = side * between(0.9, 1.8);
      const [dx, dy] = [Math.cos(a) * far, Math.sin(a) * far];
      const keys: Key[] = [
        { at: 0, ...p, size: 0.2, alpha: 0.4 },
        { at: 0.45, x: p.x + dx * 0.8, y: p.y + dy * 0.8, size: 0.95, turn: between(-60, 60) },
        { at: 1, x: p.x + dx, y: p.y + dy + side * 0.45, size: 0.5, turn: between(-140, 140), alpha: 0 },
      ];
      this.sign(icons[i % icons.length], keys, between(700, 950), 0, settling);
    }
  }

  /** Hearts, notes and smoke go up; tears and rain come down. */
  private drift(p: Point, icons: PrintName[], n: number, way: 1 | -1): void {
    const { side } = this;
    for (let i = 0; i < n; i++) {
      const x = p.x + between(-0.8, 0.8) * side;
      const y = p.y - (way > 0 ? side * 0.9 : 0);
      const sway = between(-0.35, 0.35) * side;
      const far = way * side * between(1.3, 2.2);
      const keys: Key[] = [
        { at: 0, x, y, size: 0.3, alpha: 0 },
        { at: 0.35, x: x + sway, y: y + far * 0.45, size: 0.9 },
        { at: 1, x: x - sway, y: y + far, size: 0.7, alpha: 0 },
      ];
      this.sign(icons[i % icons.length], keys, between(1000, 1400), i * 70, settling);
    }
  }

  private ring(p: Point, side: number, color: string, delay: number): void {
    const keys: Key[] = [{ at: 0, ...p, size: 0.25 }, { at: 1, ...p, size: 1.35, alpha: 0 }];
    this.add(keys, 560, delay, settling, side * 0.57 + 2, (c) => {
      c.beginPath();
      c.arc(0, 0, side * 0.57, 0, Math.PI * 2);
      c.lineWidth = 4;
      c.strokeStyle = color;
      c.stroke();
    });
  }

  private swirl(p: Point, icon: PrintName): void {
    this.ring(p, this.side * 1.3, GOLD, 0);
    this.ring(p, this.side * 1.7, PURPLE, 180);
    const keys: Key[] = [
      { at: 0, ...p, size: 0.2, alpha: 0 },
      { at: 0.4, ...p, size: 2, turn: 360 },
      { at: 0.75, ...p, size: 2, turn: 540 },
      { at: 1, ...p, size: 0.3, turn: 900, alpha: 0 },
    ];
    this.sign(icon, keys, 1300, 0, steady);
  }

  private pop(p: Point, icon: PrintName, delay: number): void {
    const { side } = this;
    const keys: Key[] = [
      { at: 0, x: p.x, y: p.y + side * 0.35, size: 0.3, alpha: 0 },
      { at: 0.25, ...p, size: 1.5 },
      { at: 0.7, ...p, size: 1.2 },
      { at: 1, x: p.x, y: p.y - side * 0.3, size: 0.9, alpha: 0 },
    ];
    this.sign(icon, keys, 1150, delay, steady);
  }

  // ---------------------------------------------------------------- drawing

  private sizeOf(keys: Key[], unit: number): number {
    return this.prints!.sizeFor(Math.max(...keys.map((k) => (k.alpha === 0 ? 0 : (k.size ?? 1)))) * unit * this.sharp);
  }

  /** `unit`: how large it is at size 1, CSS px. */
  private picture(name: PrintName, keys: Key[], ms: number, delay: number, ease: Ease, unit: number): void {
    const size = this.sizeOf(keys, unit);
    const w = (unit * (48 + 2 * MARGIN)) / 48;
    this.add(keys, ms, delay, ease, w * Math.SQRT1_2, (c) => c.drawImage(this.prints!.get(name, size), -w / 2, -w / 2, w, w));
  }

  private sign(name: PrintName, keys: Key[], ms: number, delay: number, ease: Ease): void {
    this.picture(name, keys, ms, delay, ease, this.em);
  }

  private add(keys: Key[], ms: number, delay: number, ease: Ease, reach: number, draw: Flight['draw']): void {
    if (this.live.size >= MOST) return;
    this.cover(areaOf(keys, reach));
    this.live.add({ born: performance.now() + delay, ms, keys, ease, draw });
    if (this.frame) return;
    this.drawn = 0;
    this.counted = { from: performance.now(), frames: 0 };
    this.frame = requestAnimationFrame(this.tick);
  }

  private cover(b: Area): void {
    const a = this.area;
    if (a && b.left >= a.left && b.top >= a.top && b.right <= a.right && b.bottom <= a.bottom) return;
    const { w, h } = this.board;
    const down = (n: number) => Math.max(0, Math.floor(n / STEP) * STEP);
    const up = (n: number, most: number) => Math.min(most, Math.ceil(n / STEP) * STEP);
    this.area = {
      left: Math.min(a?.left ?? w, down(b.left)),
      top: Math.min(a?.top ?? h, down(b.top)),
      right: Math.max(a?.right ?? 0, up(b.right, w)),
      bottom: Math.max(a?.bottom ?? 0, up(b.bottom, h)),
    };
    this.stale = true;
  }

  /** The canvas over the area to cover; setting its size empties it. */
  private fit(a: Area): void {
    this.stale = false;
    const [w, h] = [Math.max(1, a.right - a.left), Math.max(1, a.bottom - a.top)];
    const px = [Math.ceil(w * this.ratio), Math.ceil(h * this.ratio)];
    if (this.canvas.width !== px[0]) this.canvas.width = px[0];
    if (this.canvas.height !== px[1]) this.canvas.height = px[1];
    Object.assign(this.canvas.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${px[0] / this.ratio}px`, height: `${px[1] / this.ratio}px` });
    this.canvas.hidden = false;
  }

  private tick = (): void => {
    const g = this.g!;
    const now = performance.now();
    this.keepUp(now);
    if (pace.light && now - this.drawn < SLOW_FRAME_MS) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.drawn = now;
    const { left, top } = this.area!;
    if (this.stale) this.fit(this.area!);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const f of this.live) {
      const t = (now - f.born) / f.ms;
      if (t < 0) continue;
      if (t >= 1) {
        this.live.delete(f);
        continue;
      }
      const p = poseAt(f.keys, f.ease(t));
      if (p.alpha <= 0.01) continue;
      const turn = (p.turn * Math.PI) / 180;
      const c = Math.cos(turn) * p.size * this.ratio;
      const s = Math.sin(turn) * p.size * this.ratio;
      g.setTransform(c * p.wide, s * p.wide, -s, c, (p.x - left) * this.ratio, (p.y - top) * this.ratio);
      g.globalAlpha = p.alpha;
      f.draw(g);
    }
    g.globalAlpha = 1;
    if (this.live.size) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.frame = 0;
    this.area = null;
    this.canvas.hidden = true;
  };

  /** A device that cannot keep up gets fewer pieces (lib/pace.ts). */
  private keepUp(now: number): void {
    const c = this.counted;
    if (++c.frames < LOOK_FRAMES) return;
    // Longer than any device takes: the tab was hidden, which says nothing about it.
    if (now - c.from < LOOK_FRAMES * 250) pace.look(c.frames, now - c.from);
    this.counted = { from: now, frames: 0 };
  }
}
