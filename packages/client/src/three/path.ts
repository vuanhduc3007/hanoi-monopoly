/** Pure helpers for token movement on the 3D layer (tested). */

import { D } from '../lib/gameData';

/**
 * Tiles a token walks through from `from` to `to` (excluding `from`).
 * Normal moves walk forward; a short step back (CH09) walks back; anything
 * else (jail, long card jumps) is a direct hop.
 */
export function walkPath(from: number, to: number, jumped = false, TILES: number = D.board.length): { tiles: number[]; direct: boolean } {
  if (from === to) return { tiles: [], direct: false };
  const forward = (to - from + TILES) % TILES;
  const backward = (from - to + TILES) % TILES;
  if (!jumped && forward <= 28) {
    return { tiles: Array.from({ length: forward }, (_, i) => (from + i + 1) % TILES), direct: false };
  }
  if (!jumped && backward <= 3) {
    return { tiles: Array.from({ length: backward }, (_, i) => (from - i - 1 + TILES) % TILES), direct: false };
  }
  return { tiles: [to], direct: true };
}

/**
 * Offset (in tile fractions) of the i-th of n tokens sharing a tile. On a `wide` tile (the
 * short ones of the side columns) they stand in a row along its length: one behind another
 * would rise onto the tile above.
 */
export function slotOffset(i: number, n: number, wide = false): { dx: number; dy: number } {
  if (n <= 1) return { dx: 0, dy: 0 };
  if (wide) {
    const step = n === 2 ? 0.44 : Math.min(0.3, 0.7 / (n - 1));
    return { dx: (i - (n - 1) / 2) * step, dy: 0 };
  }
  const r = n <= 2 ? 0.2 : 0.26;
  const a = (i / n) * Math.PI * 2 - Math.PI / 2;
  return { dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.7 };
}

const PLAY = D.config.animation;

/** Per-step duration; a long walk speeds up to fit `walkMaxMs`. */
export function stepMs(steps: number): number {
  return Math.min(PLAY.stepMs, PLAY.walkMaxMs / Math.max(1, steps));
}

/** Small overshoot ease for buildings popping up. */
export function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// ---------------------------------------------------------------- choreography

/** How long the dice take to fall and settle before anyone moves (3D board). */
export const DICE_MS = PLAY.diceMs;
/** Going straight to a tile (jail, Mở cổng, time turning back) on the 3D board. */
export const HOP_MS = PLAY.hopMs;
/** CSGT's whistle before the piece goes to jail. */
export const ARREST_MS = PLAY.arrestMs;

/** Nâng đỡ: the piece stands where it stopped while the board says who pulls it where. */
export const PULL_MS = PLAY.pullMs;

/** One step of a piece's choreography. */
export interface Step {
  tile: number;
  mode: 'walk' | 'hop' | 'pause';
  ms?: number;
  /** Pause with the police beacon (CSGT thổi còi) before going to jail. */
  arrest?: boolean;
  /** Pause while MC danh hài's Nâng đỡ is announced (its `promoted` event), before going to his tile. */
  pull?: EventLike;
}

export interface TimedStep extends Step {
  ms: number;
}

/** Each step with its own length, settled once: the walk does not slow down as it nears its end. */
export function timed(steps: Step[]): TimedStep[] {
  const walk = stepMs(steps.filter((s) => s.mode === 'walk').length);
  const ms = (s: Step) => (s.mode === 'walk' ? walk : s.mode === 'hop' ? HOP_MS : s.arrest ? ARREST_MS : s.pull ? PULL_MS : 500);
  return steps.map((s) => ({ ...s, ms: s.ms ?? ms(s) }));
}

interface EventLike {
  type: string;
  [key: string]: unknown;
}

const MOVEMENT_ROLLS = ['normal', 'jail', 'reroll', 'overtime', 'thirdDie'];

/** The throw that moves a piece, if these events have one (not the dice of a card or a bill). */
export function movementRoll<E extends EventLike>(events: E[]): E | undefined {
  return events.filter((e) => e.type === 'diceRolled' && MOVEMENT_ROLLS.includes(String(e.purpose))).at(-1);
}

/**
 * Turns one server update's events into dice + per-player steps:
 * walk the dice move (or card move) tile by tile, and for "jailed" first
 * stop where the player was caught, show the arrest, then hop to jail.
 */
export function planFromEvents(
  events: EventLike[],
  positions: Record<string, number>,
  jailTile: number,
): { dice?: number[]; steps: Record<string, Step[]> } {
  const pos = { ...positions };
  const steps: Record<string, Step[]> = {};
  const dice = movementRoll(events)?.dice as number[] | undefined;
  const push = (id: string, ...s: Step[]) => (steps[id] ??= []).push(...s);
  for (const e of events) {
    const id = e.player as string;
    switch (e.type) {
      case 'moved': {
        const from = (e.from as number) ?? pos[id];
        const to = e.to as number;
        const back = (e.steps as number) < 0;
        // Mở cổng is a jump, never a walk.
        // Mở cổng and a rewind (time turning back) jump; they never walk.
        const { tiles, direct } = back ? walkPath(from, to) : walkPath(from, to, e.portal === true || e.rewind === true);
        if (direct) push(id, { tile: to, mode: 'hop' });
        else push(id, ...tiles.map((tile) => ({ tile, mode: 'walk' as const })));
        pos[id] = to;
        break;
      }
      case 'promoted':
        push(id, { tile: pos[id], mode: 'pause', pull: e });
        break;
      case 'jailed':
        push(id, { tile: pos[id] ?? jailTile, mode: 'pause', arrest: true }, { tile: jailTile, mode: 'hop' });
        pos[id] = jailTile;
        break;
    }
  }
  return { dice, steps };
}
