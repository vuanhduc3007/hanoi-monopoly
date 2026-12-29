/**
 * The 3D layer drawn over the 2D board: dice fall in the middle, then the
 * characters walk tile by tile; buildings stand on their tiles. Positions come
 * from the DOM tile rectangles, so 2D and 3D always line up.
 */
import * as THREE from 'three';
import {
  disposeObject,
  dieRotationFor,
  flatten,
  makeBeacon,
  makeCharacter,
  makeDie,
  makeHotel,
  makeHouse,
  makeWorks,
  makeYouMarker,
  mergeStill,
  WORKS_STEPS,
  type WorksKind,
} from './models';
import type { Mood } from '../lib/moods';
import { pace } from '../lib/pace';
import { DICE_MS, easeOutBack, slotOffset, timed, type Step, type TimedStep } from './path';

export interface Anchor {
  /** Tile centre and size, in canvas CSS pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Top of the tile's name (canvas px), when the name is shown: pieces stand above it. */
  nameTop?: number;
}

export interface PieceView {
  id: string;
  character: string | null;
  /** Dân độ xe: his vehicle now. */
  variant?: number;
  color: string;
  position: number;
  inJail: boolean;
  isMe: boolean;
  isCurrent: boolean;
}

export interface BuildingView {
  id: string;
  position: number;
  houses: number;
  hotel: boolean;
  /** Works on a station or a utility, instead of houses. */
  works?: { kind: WorksKind; level: number };
  /** Owner's player colour (roofs / tower). */
  color: string;
}

/** What happened in one server update, for choreography. */
export interface MovePlan {
  /** Dice to throw first (pieces wait for them to land). */
  dice?: number[];
  /** Per player: the steps to play, in order. */
  steps: Record<string, Step[]>;
}

interface Piece {
  view: PieceView;
  obj: THREE.Group;
  figure: THREE.Group;
  ring: THREE.Mesh;
  marker: THREE.Group | null;
  beacon: THREE.Group | null;
  /** Takes a blow or jumps for joy, since then. */
  mood?: { kind: Mood; at: number };
  /** The last Nâng đỡ announced for this piece: each one is said once. */
  pulled?: Step['pull'];
  tile: number;
  queue: TimedStep[];
  /** When the first step of the queue starts. */
  stepStart: number;
  from: THREE.Vector3 | null;
  to: THREE.Vector3 | null;
}

interface Building {
  key: string;
  obj: THREE.Group;
  born: number;
  /** Done popping up: drawn as part of the town. */
  still: boolean;
}

interface Die {
  /** Outer holder: position + yaw only (keeps the result face pointing up). */
  obj: THREE.Group;
  /** Inner cube: face rotation + tumbling spin. */
  cube: THREE.Group;
  value: number;
  yaw: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  spin: THREE.Vector3;
  born: number;
}

const ELEVATION = THREE.MathUtils.degToRad(55);
const DICE_STAY_MS = 3200;
/** Outer edge of the coloured ring around a piece's feet (model units). */
const RING_RADIUS = 0.55;
const BUILD_POP_MS = 520;
const MOOD_MS = 620;
/** Device pixels ratio cap: sharper than this costs GPU memory and fill rate for little. */
const MAX_RATIO = 1.5;
/**
 * Drawing-buffer budget (device pixels). A zoomed-in board makes the canvas several
 * thousand pixels wide; beyond this the ratio drops instead, so the GPU never runs out
 * of memory (a lost context leaves a blank board).
 */
const MAX_PIXELS = 3_000_000;
/** Frames slower than this on average, over so many of them: draw fewer pixels from now on. */
const SLOW_FRAME_MS = 24;
const SLOW_FRAMES = 40;
/** A longer gap is a pause (the page was away), not a slow frame. */
const PAUSE_MS = 250;
const LESS = 0.8;
const LEAST = 0.6;
const TOUCH_MAX_RATIO = 1.25;
const TOUCH_MAX_PIXELS = 1_500_000;

/** Top of a figure's head and of most hats (model units above the feet). */
const FIGURE_TOP = 1.05;
/** Building sizes, in tile units. */
const HOTEL_SIZE = 0.42;
const HOUSE_SIZE = 0.34;

/**
 * Where a building goes on tile `a` (canvas px, down the screen) and how much smaller it is
 * drawn. `reach` is how far up the screen it rises at full size, `hotelReach` the same for a
 * hotel. On the band, like the houses of a real board. Above a short side tile is the next
 * tile, whose name sits at its bottom: there nothing rises above its own tile (a hotel on Cầu
 * Giấy hid "Hà Đông" of Metro Cát Linh). Buildings stand at most a little lower, still behind
 * the pieces, and are all drawn smaller alike, so a hotel stays bigger than a house.
 */
export function buildingSpot(
  a: { y: number; h: number },
  reach: number,
  hotelReach: number,
  short: boolean,
): { ground: number; scale: number } {
  const top = a.y - a.h / 2;
  const usual = top + a.h * 0.32;
  if (!short) return { ground: usual, scale: 1 };
  const lowest = top + a.h * 0.4;
  const scale = Math.min(1, (lowest - top - 1) / hotelReach);
  return { ground: Math.min(lowest, Math.max(usual, top + 1 + reach * scale)), scale };
}

/** How far up the screen a model reaches above its ground point, at scale 1 (its depth counts: the back edge shows higher). */
function screenReach(model: THREE.Object3D): number {
  model.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let reach = 0;
  model.traverse((o) => {
    const pos = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry.getAttribute('position') : undefined;
    for (let i = 0; pos && i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      reach = Math.max(reach, v.y * Math.cos(ELEVATION) - v.z * Math.sin(ELEVATION));
    }
  });
  disposeObject(model);
  return reach;
}
let reaches: { hotel: number; house: number } | undefined;
const reachOf = (hotel: boolean): number => {
  reaches ??= { hotel: screenReach(makeHotel()), house: screenReach(makeHouse()) };
  return hotel ? reaches.hotel : reaches.house;
};

/** How far down its tile the ground of works is, and how much of a short tile the tallest fill (in short sides). */
const WORKS_GROUND = 0.47;
const WORKS_REACH = 0.45;
/** They lean back, so the board's high camera sees their fronts and not just their roofs. */
const WORKS_LEAN = THREE.MathUtils.degToRad(-35);
let tallestWorks = 0;
function standingWorks(kind: WorksKind, level: number, color?: string): THREE.Object3D {
  const m = makeWorks(kind, level, color);
  m.rotation.x = WORKS_LEAN;
  const holder = new THREE.Group();
  holder.add(m);
  return holder;
}
/**
 * Works are the same size on every side of the board, in the corner opposite the flag: a tile up
 * the sides is low and wide, so what fits there is what they all get. `side` is a tile's short side.
 */
export function worksSpot(a: { x: number; y: number; w: number; h: number }, side: number): { x: number; ground: number; size: number } {
  tallestWorks ||= Math.max(...(Object.keys(WORKS_STEPS) as WorksKind[]).map((k) => screenReach(standingWorks(k, WORKS_STEPS[k]))));
  return { x: a.x - a.w / 2 + side * 0.29, ground: a.y - a.h / 2 + side * WORKS_GROUND, size: (side * WORKS_REACH) / tallestWorks };
}

/**
 * Where a piece's feet go (canvas px, down the screen). Where the tile has room (the tall
 * tiles of the top and bottom rows) just above its name: the figure rises over the picture
 * and the band, and the name stays readable. The ring around the feet reaches `ringDrop` px
 * below them, so it is the ring's lower edge that stops above the name; `lift` raises a piece
 * that shares the tile.
 *
 * The figure, `rise` px tall, always stands inside its own tile. A short side tile has no room
 * above its name: standing there put the piece on the tile above ("ra Metro Cát Linh mà cứ như
 * đứng ở Long Biên"), so on those tiles it covers part of its own name instead.
 */
export function feetLine(a: { y: number; h: number; nameTop?: number }, ringDrop: number, rise = 0, lift = 0): number {
  const top = a.y - a.h / 2;
  const aboveName = a.nameTop !== undefined ? Math.min(a.nameTop - 2 - ringDrop, a.y + a.h * 0.25) : a.y - a.h * 0.04;
  // The ring's lower edge inside the tile; the head too, when the figure fits.
  const lowest = top + a.h - ringDrop - 1;
  const highest = Math.min(top + rise, lowest);
  return Math.min(lowest, Math.max(highest, aboveName - lift));
}

export class BoardScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  private raycaster = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private anchors: Anchor[] = [];
  private center = { x: 0, y: 0 };
  private width = 1;
  private height = 1;
  private unit = 40;
  private pieces = new Map<string, Piece>();
  private buildings = new Map<string, Building>();
  /** Every building that stands still, in one mesh or two: a built-up board took one draw call each. */
  private town: THREE.Group | null = null;
  private lastBuildings: BuildingView[] = [];
  private dice: Die[] = [];
  /** Takes the dice off the table a while after they landed. */
  private clearTable: ReturnType<typeof setTimeout> | undefined;
  /** Pieces do not start walking before this time (dice still rolling). */
  private holdUntil = 0;
  private frame = 0;
  private running = false;
  private watchdog: ReturnType<typeof setInterval> | undefined;
  private lastStep = 0;
  private youLabel: string;
  private maxRatio: number;
  private touch = false;
  private lost = false;
  /** Below 1 on a device that cannot keep up (or is busy with a video call beside the game). */
  private sharpness = 1;
  private pace = { last: 0, frames: 0, ms: 0 };
  private canvas: HTMLCanvasElement;
  /** Called when a piece starts its arrest pause (for the 2D banner + whistle). */
  onArrest?: (playerId: string) => void;
  /** Called when a piece starts waiting to be pulled elsewhere (Nâng đỡ: the banner and the arrow). */
  onPull?: (event: NonNullable<Step['pull']>) => void;
  /** The GPU dropped the context (driver reset, out of memory): the canvas is blank now. */
  onContextLost?: () => void;

  constructor(canvas: HTMLCanvasElement, youLabel: string) {
    this.youLabel = youLabel;
    this.canvas = canvas;
    const dpr = window.devicePixelRatio || 1;
    // Phones and tablets: fewer pixels to fill (sharp enough on a small screen, kinder to battery and GPU memory).
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.maxRatio = Math.min(dpr, this.touch ? TOUCH_MAX_RATIO : MAX_RATIO);
    // Multisampling only where pixels are big; on dense screens it mostly costs.
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(this.maxRatio);
    this.renderer.setClearColor(0x000000, 0);
    canvas.addEventListener('webglcontextlost', this.handleLost);
    this.scene.add(new THREE.HemisphereLight(0xfff6e0, 0x6d625a, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-300, 900, 600);
    this.scene.add(sun);
    this.warmUp();
  }

  /** Canvas size, tile rectangles and board centre (CSS px, relative to the canvas). */
  resize(width: number, height: number, anchors: Anchor[], center: { x: number; y: number }): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.anchors = anchors;
    this.center = center;
    this.setPixels();
    const c = this.camera;
    c.left = -this.width / 2;
    c.right = this.width / 2;
    c.top = this.height / 2;
    c.bottom = -this.height / 2;
    c.position.set(0, Math.sin(ELEVATION) * 1000, Math.cos(ELEVATION) * 1000);
    c.lookAt(0, 0, 0);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    const side = anchors.length ? Math.min(...anchors.map((a) => Math.min(a.w, a.h))) : 40;
    // World height h projects to h·cos(elevation) px on screen.
    this.unit = side / Math.cos(ELEVATION);
    for (const p of this.pieces.values()) {
      p.obj.scale.setScalar(this.pieceScale());
      if (!p.queue.length) p.obj.position.copy(this.pieceGround(p.view.id, p.tile));
      this.placeMarker(p);
    }
    const keep = this.lastBuildings;
    for (const id of [...this.buildings.keys()]) this.dropBuilding(id);
    this.syncBuildings(keep, false);
    this.render();
  }

  private setPixels(): void {
    const budget = this.touch ? TOUCH_MAX_PIXELS : MAX_PIXELS;
    this.renderer.setPixelRatio(this.sharpness * Math.min(this.maxRatio, Math.sqrt(budget / (this.width * this.height))));
    this.renderer.setSize(this.width, this.height, false);
  }

  /** Watches the frames of a walk: late ones in a row cost sharpness, not smoothness. */
  private keepUp(now: number): void {
    const p = this.pace;
    const gap = now - p.last;
    p.last = now;
    if (gap > PAUSE_MS) return;
    p.frames += 1;
    p.ms += gap;
    if (p.frames < SLOW_FRAMES) return;
    const slow = p.ms / p.frames > SLOW_FRAME_MS;
    pace.look(p.frames, p.ms);
    p.frames = p.ms = 0;
    if (!slow || this.sharpness <= LEAST) return;
    this.sharpness = Math.max(LEAST, this.sharpness * LESS);
    this.setPixels();
  }

  /** Screen point (canvas px) → point on the ground plane. */
  private groundAt(px: number, py: number): THREE.Vector3 {
    const ndc = new THREE.Vector2((px / this.width) * 2 - 1, -(py / this.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const out = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(this.ground, out);
    return out;
  }

  /** How far (canvas px) the ring around a piece's feet reaches below their centre. */
  private ringDrop(): number {
    const centre = this.groundAt(this.width / 2, this.height / 2);
    const edge = centre.clone();
    edge.z += RING_RADIUS * this.pieceScale();
    return ((centre.project(this.camera).y - edge.project(this.camera).y) / 2) * this.height;
  }

  /** Every piece the same size (yours is told apart by its BẠN marker, not by size). */
  private pieceScale(): number {
    return this.unit * 0.42;
  }

  /** How tall (canvas px) a figure stands on the screen. */
  private rise(): number {
    return FIGURE_TOP * this.pieceScale() * Math.cos(ELEVATION);
  }

  /** Where a piece stands on a tile, shifted when several share it. */
  private pieceGround(id: string, tile: number): THREE.Vector3 {
    const a = this.anchors[tile];
    if (!a) return new THREE.Vector3();
    const here = [...this.pieces.values()].filter((p) => p.tile === tile && !p.queue.length).map((p) => p.view.id);
    if (!here.includes(id)) here.push(id);
    here.sort();
    // Side tiles are wide and short: pieces sharing one stand side by side.
    const { dx, dy } = slotOffset(here.indexOf(id), here.length, a.w > a.h * 1.15);
    const feet = feetLine(a, this.ringDrop(), this.rise(), Math.max(0, -dy * a.h * 0.6));
    return this.groundAt(a.x + dx * a.w, feet);
  }

  /**
   * Apply a server update. Returns how long (ms) the choreography will run,
   * so prompts can wait for the pieces to arrive.
   */
  sync(pieces: PieceView[], buildings: BuildingView[], plan: MovePlan = { steps: {} }): number {
    const now = performance.now();
    if (plan.dice?.length) {
      this.throwDice(plan.dice, now);
      this.holdUntil = now + DICE_MS;
    }
    const seen = new Set<string>();
    for (const v of pieces) {
      seen.add(v.id);
      let p = this.pieces.get(v.id);
      if (!p) {
        p = this.createPiece(v);
        this.pieces.set(v.id, p);
      }
      const roleChanged = p.view.isMe !== v.isMe || p.view.character !== v.character || p.view.variant !== v.variant || p.view.color !== v.color;
      p.view = v;
      if (roleChanged) this.rebuildPiece(p);
      const planned = plan.steps[v.id];
      if (planned?.length) {
        if (!p.queue.length) p.stepStart = Math.max(now, this.holdUntil);
        p.queue.push(...timed(planned));
      }
      // Safety net (reconnect, missed events): end where the server says.
      const end = p.queue.length ? lastTile(p.queue, p.tile) : p.tile;
      if (end !== v.position) {
        if (!p.queue.length) p.stepStart = Math.max(now, this.holdUntil);
        p.queue.push(...timed([{ tile: v.position, mode: 'hop' }]));
      }
    }
    for (const [id, p] of this.pieces) {
      if (!seen.has(id)) {
        this.scene.remove(p.obj);
        disposeObject(p.obj);
        this.pieces.delete(id);
      }
    }
    this.syncBuildings(buildings);
    this.start();
    return this.busyFor(now);
  }

  /** Time until every piece has finished its queue. */
  private busyFor(now: number): number {
    let max = Math.max(0, this.holdUntil - now);
    for (const p of this.pieces.values()) {
      if (p.queue.length) max = Math.max(max, p.queue.reduce((t, s) => t + s.ms, p.stepStart - now));
    }
    return max;
  }

  private createPiece(v: PieceView): Piece {
    const obj = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, RING_RADIUS, 32),
      new THREE.MeshBasicMaterial({ color: 0xe3a72f, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    const p: Piece = {
      view: v,
      obj,
      figure: new THREE.Group(),
      ring,
      marker: null,
      beacon: null,
      tile: v.position,
      queue: [],
      stepStart: 0,
      from: null,
      to: null,
    };
    this.rebuildPiece(p);
    this.scene.add(obj);
    obj.position.copy(this.pieceGround(v.id, v.position));
    return p;
  }

  private rebuildPiece(p: Piece): void {
    for (const c of [...p.obj.children]) {
      p.obj.remove(c);
      if (c !== p.ring) disposeObject(c);
    }
    p.figure = flatten(makeCharacter(p.view.character, p.view.color, p.view.variant));
    p.obj.add(p.figure, p.ring);
    p.marker = null;
    p.beacon = null;
    if (p.view.isMe) {
      const m = makeYouMarker(p.view.color);
      m.add(this.label(this.youLabel, p.view.color));
      p.marker = m;
      p.obj.add(m);
      this.placeMarker(p);
    }
    p.obj.scale.setScalar(this.pieceScale());
  }

  /**
   * Your BẠN tag floats over your head. Over a short side tile is the next tile's name (the tag
   * sat on Long Biên while you stood on Metro Cát Linh): there it goes beside your head, on the
   * side of the board's centre, and stays inside your tile.
   */
  private placeMarker(p: Piece): void {
    const m = p.marker;
    if (!m) return;
    const a = this.anchors[p.tile];
    const beside = !!a && !p.queue.length && a.w > a.h * 1.15;
    m.children[0].visible = !beside;
    if (beside) m.position.set(a.x < this.center.x ? 0.66 : -0.66, 0.2, 0);
    else m.position.set(0, 1.45, 0);
  }

  private label(text: string, color: string): THREE.Sprite {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.fillStyle = color;
    g.strokeStyle = '#2B2522';
    g.lineWidth = 8;
    g.beginPath();
    g.roundRect(8, 8, 240, 80, 24);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = "700 52px 'Be Vietnam Pro', system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 50);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
    sprite.scale.set(0.9, 0.34, 1);
    sprite.position.y = 0.42;
    sprite.renderOrder = 10;
    return sprite;
  }

  private syncBuildings(list: BuildingView[], animate = true): void {
    this.lastBuildings = list;
    const want = new Map(list.map((b) => [b.id, b]));
    for (const [id, b] of [...this.buildings]) {
      const v = want.get(id);
      if (!v || keyOf(v) !== b.key) this.dropBuilding(id);
    }
    for (const v of list) {
      if (this.buildings.has(v.id) || (!v.hotel && !v.houses && !v.works)) continue;
      const a = this.anchors[v.position];
      if (!a) continue;
      const street = new THREE.Group();
      if (v.works) {
        const spot = worksSpot(a, this.unit * Math.cos(ELEVATION));
        const m = standingWorks(v.works.kind, v.works.level, v.color);
        m.position.copy(this.groundAt(spot.x, spot.ground));
        m.scale.setScalar(spot.size);
        street.add(m);
      }
      const count = v.works ? 0 : v.hotel ? 1 : v.houses;
      const size = this.unit * (v.hotel ? HOTEL_SIZE : HOUSE_SIZE);
      const { ground, scale } = buildingSpot(a, reachOf(v.hotel) * size, reachOf(true) * this.unit * HOTEL_SIZE, a.w > a.h * 1.15);
      for (let i = 0; i < count; i++) {
        const m = v.hotel ? makeHotel(v.color) : makeHouse(v.color);
        const spread = count > 1 ? (i - (count - 1) / 2) * (a.w * 0.2) : 0;
        m.position.copy(this.groundAt(a.x + spread, ground));
        m.scale.setScalar(size * scale);
        street.add(m);
      }
      // It grows out of its own tile, not from the middle of the board.
      const foot = this.groundAt(a.x, ground);
      for (const m of street.children) m.position.sub(foot);
      const group = flatten(street);
      group.position.copy(foot);
      this.scene.add(group);
      this.buildings.set(v.id, { key: keyOf(v), obj: group, born: animate ? performance.now() : -1e9, still: false });
    }
    if (!animate) this.settleTown(performance.now());
  }

  private dropBuilding(id: string): void {
    const b = this.buildings.get(id)!;
    this.buildings.delete(id);
    this.scene.remove(b.obj);
    disposeObject(b.obj);
    if (b.still) this.rebuildTown();
  }

  /** Buildings that have finished popping up join the others. */
  private settleTown(now: number): void {
    let joined = false;
    for (const b of this.buildings.values()) {
      if (b.still || now - b.born < BUILD_POP_MS) continue;
      b.still = joined = true;
      b.obj.scale.setScalar(1);
      this.scene.remove(b.obj);
    }
    if (joined) this.rebuildTown();
  }

  private rebuildTown(): void {
    if (this.town) {
      this.scene.remove(this.town);
      disposeObject(this.town);
      this.town = null;
    }
    const still = [...this.buildings.values()].filter((b) => b.still).map((b) => b.obj);
    if (still.length) this.scene.add((this.town = mergeStill(still)));
  }

  /** A blow, or a jump for joy (someone paid, or was paid). Walking pieces have no time for it. */
  showMood(id: string, kind: Mood): void {
    const p = this.pieces.get(id);
    if (!p || p.queue.length || this.lost || document.hidden) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    p.mood = { kind, at: performance.now() };
    this.start();
  }

  private playMood(p: Piece, now: number): void {
    const f = p.figure;
    const t = p.mood ? (now - p.mood.at) / MOOD_MS : 1;
    if (t >= 1 || p.queue.length) {
      p.mood = undefined;
      f.position.set(0, 0, 0);
      f.rotation.set(0, 0, 0);
      return;
    }
    if (p.mood!.kind === 'hurt') {
      const shake = Math.sin(t * Math.PI * 7) * (1 - t);
      f.position.x = shake * 0.16;
      f.rotation.z = shake * 0.22;
    } else {
      f.position.y = Math.abs(Math.sin(t * Math.PI * 2)) * 0.42 * (1 - t * 0.6);
      f.rotation.y = t * Math.PI * 2;
    }
  }

  /** The first throw used to stop the board while the browser built the dice's shader. */
  private warmUp(): void {
    const die = makeDie();
    this.scene.add(die);
    this.renderer.compile?.(this.scene, this.camera);
    this.scene.remove(die);
  }

  // ---------------------------------------------------------------- dice

  private throwDice(values: number[], now: number): void {
    for (const d of this.dice) {
      this.scene.remove(d.obj);
      disposeObject(d.obj);
    }
    this.dice = values.map((value, i) => {
      const cube = makeDie();
      const obj = new THREE.Group();
      obj.add(cube);
      const size = this.unit * 0.42;
      obj.scale.setScalar(size);
      const gap = (i - (values.length - 1) / 2) * size * 1.6;
      const to = this.groundAt(this.center.x + gap, this.center.y + this.unit * 0.25);
      to.y = size / 2;
      const from = to.clone().add(new THREE.Vector3(-size * 2 + i * size, size * 9, -size * 3));
      const spin = new THREE.Vector3(6 + Math.random() * 4, 4 + Math.random() * 4, 5 + Math.random() * 3);
      this.scene.add(obj);
      // A little yaw so the pair looks thrown, never enough to hide the top face.
      const yaw = (i === 0 ? -1 : 1) * 0.22;
      return { obj, cube, value, yaw, from, to, spin, born: now + i * 90 };
    });
    clearTimeout(this.clearTable);
    this.clearTable = setTimeout(() => this.start(), DICE_MS + DICE_STAY_MS + values.length * 90);
  }

  private updateDice(now: number): void {
    for (const d of this.dice) {
      const t = Math.min(1, Math.max(0, (now - d.born) / (DICE_MS - 150)));
      // Fall, then two small bounces, then rest on the rolled face.
      const fall = t < 0.6 ? (t / 0.6) ** 2 : 1;
      const bounce = t < 0.6 ? 0 : Math.abs(Math.sin(((t - 0.6) / 0.4) * Math.PI * 2)) * (1 - t) * 0.9;
      d.obj.position.lerpVectors(d.from, d.to, fall);
      d.obj.position.y = d.to.y + (1 - fall) * (d.from.y - d.to.y) + bounce * d.to.y * 2;
      // Face rotation on the inner cube, yaw on the holder: composing them in one
      // Euler tilted the result face for 2 and 5 (the "lệch" dice).
      const [rx, , rz] = dieRotationFor(d.value);
      const left = 1 - Math.min(1, t / 0.85);
      d.cube.rotation.set(rx + d.spin.x * left, 0, rz + d.spin.z * left);
      d.obj.rotation.set(0, d.yaw + d.spin.y * left, 0);
      // Clear the table a while after landing so old dice never confuse the next turn.
      d.obj.visible = now - d.born < DICE_MS + DICE_STAY_MS;
    }
  }

  // ---------------------------------------------------------------- loop

  private handleLost = (e: Event): void => {
    e.preventDefault();
    this.lost = true;
    this.stop();
    this.onContextLost?.();
  };

  /**
   * Something still moves: dice, walking pieces, buildings popping up. Otherwise the
   * loop stops and the last frame stays on the canvas (no GPU work while nobody moves).
   * Dice lying on the table do not count: redrawing them for seconds after every roll kept
   * the GPU busy all game long at a table of fast computer players.
   */
  private animating(now: number): boolean {
    if (now < this.holdUntil) return true;
    if (this.dice.some((d) => now - d.born < DICE_MS)) return true;
    for (const p of this.pieces.values()) if (p.queue.length) return true;
    for (const p of this.pieces.values()) if (p.mood) return true;
    for (const b of this.buildings.values()) if (!b.still) return true;
    return false;
  }

  start(): void {
    if (this.running || this.lost) return;
    this.running = true;
    this.pace.last = -Infinity;
    const tick = () => {
      if (!this.running) return;
      this.keepUp(performance.now());
      this.step();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
    // Watchdog: if animation frames are throttled (hidden pane, background
    // tab), keep the choreography moving so pieces still arrive.
    this.watchdog = setInterval(() => {
      if (performance.now() - this.lastStep > 200) this.step();
    }, 250);
  }

  private step(): void {
    if (this.lost) return;
    this.lastStep = performance.now();
    this.update(this.lastStep);
    this.render();
    if (!this.animating(this.lastStep)) this.stop();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
    clearInterval(this.watchdog);
  }

  private update(now: number): void {
    this.updateDice(now);
    // Still poses when idle (no bobbing / swaying): the loop can stop between moves.
    for (const p of this.pieces.values()) {
      this.advance(p, now);
      this.placeMarker(p);
      p.ring.visible = p.view.isCurrent;
      if (!p.queue.length) p.obj.rotation.y = 0;
      if (p.mood) this.playMood(p, now);
    }
    this.settleTown(now);
    for (const b of this.buildings.values()) {
      if (b.still) continue;
      const t = Math.min(1, (now - b.born) / BUILD_POP_MS);
      b.obj.scale.setScalar(Math.max(0.001, easeOutBack(t)));
    }
  }

  /** Plays the queue by the clock, not by the frame: however slow the device, pieces arrive when announced. */
  private advance(p: Piece, now: number): void {
    while (p.queue.length && now >= p.stepStart) {
      if (!this.playStep(p, now)) return;
    }
  }

  /** Poses the piece in its first step; true once that step is over. */
  private playStep(p: Piece, now: number): boolean {
    const s = p.queue[0];
    const t = Math.min(1, (now - p.stepStart) / s.ms);
    if (s.mode === 'pause') {
      if (s.arrest) this.arrestPose(p, now, t);
      if (s.pull && p.pulled !== s.pull) this.onPull?.((p.pulled = s.pull));
    } else {
      if (!p.from || !p.to) {
        p.from = p.obj.position.clone();
        p.from.y = 0;
        p.to = this.pieceGround(p.view.id, s.tile);
        p.obj.rotation.y = 0;
      }
      const hop = Math.sin(t * Math.PI) * this.unit * (s.mode === 'hop' ? 0.9 : 0.28);
      p.obj.position.lerpVectors(p.from, p.to, t);
      p.obj.position.y = hop;
    }
    if (t < 1) return false;
    p.queue.shift();
    if (s.mode !== 'pause') p.tile = s.tile;
    if (s.arrest) this.endArrest(p);
    p.stepStart += s.ms;
    p.from = null;
    p.to = null;
    if (!p.queue.length) this.settle();
    return true;
  }

  /** Shake + spinning red/blue beacon while CSGT blows the whistle. */
  private arrestPose(p: Piece, now: number, t: number): void {
    if (!p.beacon) {
      p.beacon = makeBeacon();
      p.beacon.position.y = 1.25;
      p.obj.add(p.beacon);
      this.onArrest?.(p.view.id);
    }
    p.beacon.rotation.y = now / 90;
    p.figure.position.x = Math.sin(now / 35) * 0.05 * (1 - t);
  }

  private endArrest(p: Piece): void {
    if (p.beacon) {
      p.obj.remove(p.beacon);
      disposeObject(p.beacon);
      p.beacon = null;
    }
    p.figure.position.x = 0;
  }

  /** Re-spread pieces once nobody is moving (shared tiles). */
  private settle(): void {
    if ([...this.pieces.values()].some((p) => p.queue.length)) return;
    for (const p of this.pieces.values()) p.obj.position.copy(this.pieceGround(p.view.id, p.tile));
  }

  private render(): void {
    if (!this.lost) this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.stop();
    clearTimeout(this.clearTable);
    this.canvas.removeEventListener('webglcontextlost', this.handleLost);
    for (const p of this.pieces.values()) disposeObject(p.obj);
    for (const b of this.buildings.values()) disposeObject(b.obj);
    if (this.town) disposeObject(this.town);
    for (const d of this.dice) disposeObject(d.obj);
    this.pieces.clear();
    this.buildings.clear();
    this.renderer.dispose();
    // The listener is gone already: this loss is ours, not one to recover from.
    this.renderer.forceContextLoss();
  }
}

const keyOf = (v: BuildingView): string => `${v.houses}:${v.hotel}:${v.works?.level ?? 0}:${v.color}`;

function lastTile(queue: Step[], fallback: number): number {
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].mode !== 'pause') return queue[i].tile;
  return fallback;
}
