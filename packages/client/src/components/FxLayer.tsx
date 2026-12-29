import { useEffect, useRef } from 'react';
import { cuesFor, skillsAtTable, type Cue } from '../lib/fx';
import { FxPlayer } from '../lib/fxPlayer';
import { colorOf } from '../lib/selectors';
import { hasBanner } from '../lib/skillSays';
import type { RoomView } from '../net/protocol';
import { store } from '../store';

let player: FxPlayer | null = null;

/** Plays cues on the board that is up now (the skill banner calls this as it opens). */
export const playCues = (cues: Cue[]): void => player?.play(cues);

/** Later than this the board has moved on. */
const STALE_MS = 6000;

/**
 * Coins, stamps and sparks over the board, for whatever the server says happened. React draws
 * the empty layer once; the effects are not its business.
 */
export function FxLayer({ room }: { room: RoomView }) {
  const layer = useRef<HTMLCanvasElement>(null);
  const latest = useRef(room);
  latest.current = room;
  useEffect(() => {
    const mine = new FxPlayer(layer.current!, {
      positionOf: (id) => store.get().game?.state.players.find((p) => p.id === id)?.position,
      colorOf: (id) => colorOf(latest.current, id),
    }, () => {
      const state = store.get().game?.state;
      return state ? { state, skills: skillsAtTable(state) } : null;
    });
    player = mine;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, f: () => void) => {
      const id = setTimeout(() => {
        timers.delete(id);
        f();
      }, ms);
      timers.add(id);
    };
    let seen = store.get().log.at(-1)?.id ?? 0;
    const stop = store.subscribe(() => {
      const { log, game } = store.get();
      const last = log.at(-1)?.id ?? 0;
      if (last <= seen || !game) return;
      const fresh = log.filter((l) => l.id > seen).map((l) => l.event);
      seen = last;
      const { soon, then } = cuesFor(fresh, game.state, latest.current.you, hasBanner);
      mine.play(soon);
      if (!then.length) return;
      const born = Date.now();
      // The board knows how long its pieces walk once it has drawn this update.
      later(0, () => later(Math.max(0, store.get().animUntil - Date.now()), () => Date.now() - born < STALE_MS && mine.play(then)));
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
      mine.dispose();
      if (player === mine) player = null;
    };
  }, []);
  return <canvas className="fx-layer" ref={layer} aria-hidden />;
}
