import { useEffect, useRef, useState } from 'react';
import { type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { t } from '../i18n/vi';
import { colorOf, currentPlayer, hotelLevel, ownerColorOf, vehicleOf } from '../lib/selectors';
import type { RoomView } from '../net/protocol';
import { store } from '../store';
import { BoardScene, type Anchor, type BuildingView, type PieceView } from './boardScene';
import { planFromEvents } from './path';
import { hasWebGL } from './webgl';
import { worksKind } from './models';
import { artFor } from '../art/tileArt';

/** Extra canvas space above the board so tall pieces on the top row are not clipped. */
export const TOP_BLEED = 0.1;
/**
 * A lost GPU context (driver reset, memory): the board stays in 3D and a fresh canvas
 * replaces the dead one shortly — never a switch to 2D mid-game. Only a GPU that keeps
 * failing this many times in a row gives up (onFail).
 */
const RESTORE_TRIES = 8;
const RESTORE_MS = 600;

/**
 * Transparent WebGL layer over the 2D board. Calls onActive(true) once it runs, so the
 * board hides its 2D pieces; onFail() when WebGL does not work here at all.
 */
export function Board3D({
  state,
  room,
  onActive,
  onFail,
}: {
  state: PublicState;
  room: RoomView;
  onActive: (on: boolean) => void;
  onFail: () => void;
}) {
  /** Marks where the layer goes; the canvas itself is made per mount (see below). */
  const host = useRef<HTMLSpanElement>(null);
  const scene = useRef<BoardScene | null>(null);
  /** Positions before the latest update (to plan walks). */
  const positions = useRef<Record<string, number> | null>(null);
  /** Bumped to remount the canvas after the GPU lost its context. */
  const [gen, setGen] = useState(0);
  const tries = useRef(0);

  useEffect(() => {
    const board0 = host.current?.parentElement;
    if (!board0) return;
    if (!hasWebGL()) return onFail();
    // A fresh canvas for every mount: a disposed renderer releases its GPU context, and a
    // canvas whose context was released cannot get a working one again.
    const el = document.createElement('canvas');
    el.className = 'board-3d';
    el.setAttribute('aria-hidden', 'true');
    el.style.top = `-${TOP_BLEED * 100}%`;
    el.style.height = `${(1 + TOP_BLEED) * 100}%`;
    board0.appendChild(el);
    let s: BoardScene;
    try {
      s = new BoardScene(el, t.you.toUpperCase());
    } catch {
      el.remove();
      return onFail();
    }
    scene.current = s;
    s.onArrest = (player) => store.set({ arrest: { player, at: Date.now() } });
    s.onPull = (event) => store.set({ pulled: { event, at: Date.now() } });
    let retry: ReturnType<typeof setTimeout> | undefined;
    let healthy: ReturnType<typeof setTimeout> | undefined = setTimeout(() => (tries.current = 0), 30_000);
    s.onContextLost = () => {
      clearTimeout(healthy);
      healthy = undefined;
      if (tries.current++ < RESTORE_TRIES) retry = setTimeout(() => setGen((g) => g + 1), RESTORE_MS);
      else onFail();
    };
    const board = el.parentElement!;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const anchors: Anchor[] = [];
      board.querySelectorAll<HTMLElement>('.tile[data-pos]').forEach((tile) => {
        const r = tile.getBoundingClientRect();
        const name = tile.querySelector('.tile-name')?.getBoundingClientRect();
        anchors[Number(tile.dataset.pos)] = {
          x: r.left - box.left + r.width / 2,
          y: r.top - box.top + r.height / 2,
          w: r.width,
          h: r.height,
          ...(name && name.height > 0 ? { nameTop: name.top - box.top } : {}),
        };
      });
      const b = board.getBoundingClientRect();
      s.resize(box.width, box.height, anchors, { x: b.left - box.left + b.width / 2, y: b.top - box.top + b.height / 2 });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    measure();
    onActive(true);
    store.set({ board3d: true });
    const onVisibility = () => (document.hidden ? s.stop() : s.start());
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(retry);
      clearTimeout(healthy);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      s.dispose();
      el.remove();
      scene.current = null;
      positions.current = null;
      store.set({ board3d: false });
      onActive(false);
    };
  }, [onActive, onFail, gen]);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    const current = currentPlayer(state).id;
    const H = hotelLevel();
    const pieces: PieceView[] = state.players
      .filter((p) => !p.bankrupt)
      .map((p) => ({
        id: p.id,
        character: p.character,
        variant: vehicleOf(state, p),
        color: colorOf(room, p.id),
        position: p.position,
        inJail: p.inJail,
        isMe: p.id === room.you,
        isCurrent: p.id === current && state.status === 'playing',
      }));
    const buildings: BuildingView[] = Object.entries(state.ownables)
      .filter(([, o]) => o.level > 0 || o.works)
      .map(([id, o]) => ({
        id,
        position: positionOf(id),
        houses: o.level === H ? 0 : o.level,
        hotel: o.level === H,
        works: o.works ? { kind: worksKind(artFor(id) ?? ''), level: o.works } : undefined,
        color: o.owner ? ownerColorOf(room, state, o.owner) : '#B8312F',
      }));
    // Choreograph this update's events (dice first, then walking / arrests).
    const events = store.get().game?.events ?? [];
    const before = positions.current;
    const jail = D.board.findIndex((tile) => tile.ref === 'JAIL');
    const plan = before ? planFromEvents(events, before, jail) : { steps: {} };
    const busy = s.sync(pieces, buildings, plan);
    positions.current = Object.fromEntries(state.players.map((p) => [p.id, p.position]));
    store.set({ animUntil: Date.now() + busy });
  }, [state, room, gen]);

  return <span ref={host} hidden />;
}

const positionOf = (id: string) => D.ownables[id].position;
