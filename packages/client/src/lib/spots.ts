/**
 * Where the tiles are on the board, measured once and kept until the board changes size.
 * Every label, flash and coin used to ask the browser anew, and each question makes it lay
 * the whole page out first.
 */
import { D } from './gameData';

export interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Spots {
  board: string;
  w: number;
  h: number;
  tiles: Spot[];
  /** Quỹ khuyến học in the middle of the board (null: hidden on small screens). */
  fund: Spot | null;
}

const kept = new WeakMap<Element, Spots>();
const watched = new WeakSet<Element>();
const observer =
  typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((list) => list.forEach((x) => kept.delete(x.target)));

function measure(board: Element): Spots {
  const box = board.getBoundingClientRect();
  // From the padding edge: where an absolutely placed layer starts (the board has a border).
  const left = box.left + board.clientLeft;
  const top = box.top + board.clientTop;
  const spot = (el: Element): Spot => {
    const r = el.getBoundingClientRect();
    return { x: r.left - left, y: r.top - top, w: r.width, h: r.height };
  };
  const tiles: Spot[] = [];
  board.querySelectorAll<HTMLElement>('.tile[data-pos]').forEach((el) => (tiles[Number(el.dataset.pos)] = spot(el)));
  const el = board.querySelector('.fund');
  const fund = el ? spot(el) : null;
  return { board: D.id, w: board.clientWidth || box.width, h: board.clientHeight || box.height, tiles, fund: fund?.w ? fund : null };
}

export function spotsOf(board: Element): Spots {
  const old = kept.get(board);
  if (old && old.board === D.id) return old;
  const now = measure(board);
  // Without an observer nobody would say when they are out of date.
  if (!observer) return now;
  if (!watched.has(board)) {
    watched.add(board);
    observer.observe(board);
  }
  kept.set(board, now);
  return now;
}
