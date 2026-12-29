import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { t } from '../i18n/vi';
import { colorOf, currentPlayer, nameOf, vehicleOf } from '../lib/selectors';
import type { RoomView } from '../net/protocol';
import { onMood, type Mood } from '../lib/moods';
import { store } from '../store';
import { ARREST_MS, PULL_MS, planFromEvents, stepMs, type Step } from '../three/path';
import { Token } from './Token';

/** Tile centre and size, in px relative to the board. */
interface Anchor {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Top of the tile's name when shown: pieces stand above it. */
  nameTop?: number;
}

/** The dice show in the centre for a moment before the pieces set off. */
const DICE_2D_MS = 450;
const HOP_MS = 420;

/** A blow or a jump for joy, on the portrait inside the piece (the piece itself is being moved). */
const MOODS: Record<Mood, Keyframe[]> = {
  hurt: [0, -9, 9, -7, 6, 0].map((x) => ({ transform: `translateX(${x}%) rotate(${x}deg)` })),
  cheer: [0, -32, 0, -16, 0].map((y) => ({ transform: `translateY(${y}%)` })),
};
const MOOD_MS = 600;

/**
 * Where the i-th of n pieces on one tile stands (tile fractions): two share the tile's
 * long side, more stand in a ring.
 */
function slot(i: number, n: number, wide: boolean): { dx: number; dy: number } {
  if (n <= 1) return { dx: 0, dy: 0 };
  if (n === 2) {
    const off = i === 0 ? -0.22 : 0.22;
    return wide ? { dx: off, dy: 0 } : { dx: 0, dy: off * 0.85 };
  }
  const a = (i / n) * Math.PI * 2 - Math.PI / 2;
  return { dx: Math.cos(a) * 0.26, dy: Math.sin(a) * 0.2 };
}

/** Top edge of a piece of this size on tile `a`: on the picture, never over the name. */
function pieceTop(a: Anchor, size: number, dy: number): number {
  const top = a.y - a.h * 0.1 + dy * a.h - size / 2;
  const limit = (a.nameTop ?? a.y + a.h / 2) - 2 - size;
  // Not above the tile either (a short side tile with a tall name: then overlap the band).
  return Math.max(a.y - a.h / 2 + 1, Math.min(top, limit));
}

function stepDuration(s: Step, walks: number): number {
  if (s.mode === 'pause') return s.ms ?? (s.arrest ? ARREST_MS : s.pull ? PULL_MS : 500);
  if (s.mode === 'hop') return HOP_MS;
  return stepMs(walks);
}

/**
 * The 2D board's pieces: character portraits that walk tile by tile like the 3D ones
 * (same plan from the server's events), sized to the tiles. Prompts wait for them
 * through `animUntil`.
 */
export function Pieces2D({ state, room }: { state: PublicState; room: RoomView }) {
  const layer = useRef<HTMLDivElement>(null);
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  /** Where each piece is drawn now, and how long its last move takes. */
  const [shown, setShown] = useState<Record<string, { tile: number; ms: number }>>(() =>
    Object.fromEntries(state.players.map((p) => [p.id, { tile: p.position, ms: 0 }])),
  );
  const before = useRef<Record<string, number> | null>(null);
  const busyUntil = useRef<Record<string, number>>({});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Tile rectangles, kept in step with the board's size (zoom, rotation, resize).
  useLayoutEffect(() => {
    const el = layer.current;
    const board = el?.parentElement;
    if (!el || !board) return;
    const measure = () => {
      // Relative to this layer (inside the board's border), where the pieces are placed.
      const box = el.getBoundingClientRect();
      const next: Anchor[] = [];
      board.querySelectorAll<HTMLElement>('.tile[data-pos]').forEach((tile) => {
        const r = tile.getBoundingClientRect();
        const name = tile.querySelector('.tile-name')?.getBoundingClientRect();
        next[Number(tile.dataset.pos)] = {
          x: r.left - box.left + r.width / 2,
          y: r.top - box.top + r.height / 2,
          w: r.width,
          h: r.height,
          ...(name && name.height > 0 ? { nameTop: name.top - box.top } : {}),
        };
      });
      setAnchors(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    return () => ro.disconnect();
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(
    () =>
      onMood((player, mood) => {
        const el = layer.current?.querySelector<HTMLElement>(`[data-player="${player}"] .token`);
        if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) el?.animate?.(MOODS[mood], { duration: MOOD_MS, easing: 'ease-out' });
      }),
    [],
  );

  // Each server update: play its moves step by step, then end where the server says.
  useEffect(() => {
    const now = Date.now();
    const jail = D.board.findIndex((tile) => tile.ref === 'JAIL');
    const events = store.get().game?.events ?? [];
    const plan = before.current ? planFromEvents(events, before.current, jail) : { steps: {} as Record<string, Step[]> };
    let until = now;
    for (const p of state.players) {
      const steps = [...(plan.steps[p.id] ?? [])];
      const last = [...steps].reverse().find((s) => s.mode !== 'pause');
      const end = last ? last.tile : (before.current?.[p.id] ?? p.position);
      if (end !== p.position) steps.push({ tile: p.position, mode: 'hop' });
      if (!steps.length) continue;
      const walks = steps.filter((s) => s.mode === 'walk').length;
      let at = Math.max(now + (plan.dice ? DICE_2D_MS : 0), busyUntil.current[p.id] ?? 0);
      for (const s of steps) {
        const ms = stepDuration(s, walks);
        if (s.mode !== 'pause') {
          const tile = s.tile;
          const move = Math.min(ms, s.mode === 'hop' ? HOP_MS : 220);
          timers.current.push(setTimeout(() => setShown((x) => ({ ...x, [p.id]: { tile, ms: move } })), at - now));
        }
        if (s.arrest) timers.current.push(setTimeout(() => store.set({ arrest: { player: p.id, at: Date.now() } }), at - now));
        if (s.pull) {
          const event = s.pull;
          timers.current.push(setTimeout(() => store.set({ pulled: { event, at: Date.now() } }), at - now));
        }
        at += ms;
      }
      busyUntil.current[p.id] = at;
      until = Math.max(until, at);
    }
    before.current = Object.fromEntries(state.players.map((p) => [p.id, p.position]));
    if (until > now) store.set({ animUntil: until });
  }, [state]);

  const current = currentPlayer(state).id;
  const alive = state.players.filter((p) => !p.bankrupt);
  // One size for every piece, from an ordinary tile (corners are 1.6× bigger).
  const base = anchors.reduce((m, a) => (a ? Math.min(m, a.w, a.h) : m), Infinity);
  return (
    <div ref={layer} className="pieces-2d" aria-hidden>
      {alive.map((p) => {
        const at = shown[p.id] ?? { tile: p.position, ms: 0 };
        const a = anchors[at.tile];
        if (!a) return null;
        const here = alive.filter((q) => (shown[q.id]?.tile ?? q.position) === at.tile).map((q) => q.id).sort();
        const { dx, dy } = slot(here.indexOf(p.id), here.length, a.w >= a.h);
        const me = p.id === room.you;
        // Big enough to read the portrait; smaller only when several share a tile.
        const size = Math.max(18, (Number.isFinite(base) ? base : 30) * (here.length > 2 ? 0.46 : here.length === 2 ? 0.54 : 0.64));
        const style = {
          width: size,
          height: size,
          // On the tile's picture, its bottom just above the tile's name.
          transform: `translate(${a.x + dx * a.w - size / 2}px, ${pieceTop(a, size, dy)}px)`,
          transitionDuration: `${at.ms}ms`,
          zIndex: me ? 3 : p.id === current ? 2 : 1,
        } as CSSProperties;
        return (
          <div
            key={p.id}
            data-player={p.id}
            className={`piece-2d${p.id === current && state.status === 'playing' ? ' piece-current' : ''}${me ? ' piece-me' : ''}${
              p.inJail ? ' piece-jail' : ''
            }`}
            style={style}
          >
            <Token character={p.character} variant={vehicleOf(state, p)} name={nameOf(room, p.id)} color={colorOf(room, p.id)} size={size} />
            {me && <span className="piece-you">{t.you.toUpperCase()}</span>}
          </div>
        );
      })}
    </div>
  );
}
