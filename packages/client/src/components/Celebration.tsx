import { useEffect, useRef, useState } from 'react';
import { type GameEvent, type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { Flag, Hotel, House, Works } from '../art/icons';
import { artFor } from '../art/tileArt';
import { money, t, tileName, worksName } from '../i18n/vi';
import { nameOf, ownerColorOf } from '../lib/selectors';
import { useOnStage } from '../lib/stage';
import type { RoomView } from '../net/protocol';
import { store, useAnimSettled } from '../store';
import { Model3D } from '../three/Model3D';

export interface Moment {
  key: number;
  kind: 'buy' | 'house' | 'hotel' | 'works';
  player: string;
  propertyId: string;
  price?: number;
  /** Bought from this player, not from the bank. */
  from?: string;
  /** Works: how far up they are now. */
  level?: number;
}

/** Which board events deserve the 3D pop-up (pure — tested). */
export function momentsFrom(events: GameEvent[], startKey = 0): Moment[] {
  const out: Moment[] = [];
  let key = startKey;
  for (const e of events) {
    // Mua đứt has no event of its own: the skill is the purchase.
    const buyout = e.type === 'skillUsed' && e.skill === 'buyout';
    if (e.type === 'purchased' || e.type === 'forceBought' || e.type === 'mortgageBought' || buyout) {
      const price = (buyout ? e.amount : e.price) as number;
      const from = e.from ? { from: e.from as string } : {};
      out.push({ key: key++, kind: 'buy', player: e.player as string, propertyId: e.propertyId as string, price, ...from });
    } else if (e.type === 'auctionEnded' && e.winner) {
      out.push({ key: key++, kind: 'buy', player: e.winner as string, propertyId: e.propertyId as string, price: e.price as number });
    } else if (e.type === 'built' && e.works) {
      out.push({ key: key++, kind: 'works', player: e.player as string, propertyId: e.propertyId as string, level: e.level as number });
    } else if (e.type === 'built') {
      out.push({ key: key++, kind: e.hotel ? 'hotel' : 'house', player: e.player as string, propertyId: e.propertyId as string });
    }
  }
  return out;
}

const SHOW_MS = 2400;
/** Several houses in a row: each makes way for the next one. */
const HURRY_MS = 800;

/** Pop-up in the middle of the board with a turning 3D model when land is bought or built on. */
export function Celebration({ state, room }: { state: PublicState; room: RoomView }) {
  const [queue, setQueue] = useState<Moment[]>([]);
  const seen = useRef(Number.POSITIVE_INFINITY);
  const keys = useRef(0);

  useEffect(() => {
    const log = store.get().log;
    seen.current = log.length ? log[log.length - 1].id : 0;
    return store.subscribe(() => {
      const fresh = store.get().log.filter((l) => l.id > seen.current);
      if (!fresh.length) return;
      seen.current = fresh[fresh.length - 1].id;
      const moments = momentsFrom(
        fresh.map((l) => l.event),
        keys.current,
      );
      keys.current += moments.length;
      if (moments.length) setQueue((q) => [...q, ...moments].slice(-4));
    });
  }, []);

  // It waits for the piece to arrive, and leaves for good when the next one sets off.
  const settled = useAnimSettled();
  const [current, setCurrent] = useState<(Moment & { at: number }) | null>(null);
  useEffect(() => {
    if (!settled) setCurrent(null);
  }, [settled]);
  useEffect(() => {
    if (!settled || current || !queue.length) return;
    setCurrent({ ...queue[0], at: Date.now() });
    setQueue((q) => q.slice(1));
  }, [settled, current, queue]);
  const hurry = queue.length > 0;
  useEffect(() => {
    if (!current) return;
    const id = setTimeout(() => setCurrent(null), current.at + (hurry ? HURRY_MS : SHOW_MS) - Date.now());
    return () => clearTimeout(id);
  }, [current, hurry]);

  useOnStage(!!current);

  if (!current) return null;
  const who = nameOf(room, current.player);
  const tile = tileName(current.propertyId);
  const color = ownerColorOf(room, state, current.player);
  const text =
    current.kind === 'buy'
      ? current.from
        ? t.celebrate.takenOver(who, tile, current.from === room.you ? t.you.toLowerCase() : nameOf(room, current.from))
        : t.celebrate.bought(who, tile, D.ownables[current.propertyId]?.kind === 'property')
      : current.kind === 'works'
        ? t.celebrate.works(who, worksName(current.propertyId, current.level!), tile)
        : current.kind === 'hotel' ? t.celebrate.hotel(who, tile) : t.celebrate.house(who, tile);
  const group = D.ownables[current.propertyId]?.group;
  return (
    <div className="celebration" key={current.key} role="status" onClick={() => setCurrent(null)}>
      {group && <div className="celebration-band" style={{ background: D.groups[group].color }} />}
      <Model3D
        id={`${current.key}`}
        make={(m) =>
          current.kind === 'works'
            ? m.makeWorks(m.worksKind(artFor(current.propertyId) ?? ''), current.level!, color)
            : current.kind === 'buy'
              ? m.makeDeed(color)
              : current.kind === 'hotel'
                ? m.makeHotel(color)
                : m.makeHouse(color)
        }
        height={current.kind === 'works' || current.kind === 'hotel' ? 1.3 : current.kind === 'house' ? 0.75 : 1.05}
        size={170}
        fallback={
          current.kind === 'works' ? (
            <span className="celebration-works">
              <Works kind={artFor(current.propertyId) ?? ''} level={current.level!} color={color} size={110} />
            </span>
          ) : current.kind === 'buy' ? (
            <span className="celebration-flag">
              <Flag color={color} />
            </span>
          ) : current.kind === 'hotel' ? (
            <Hotel size={64} />
          ) : (
            <House size={56} />
          )
        }
      />
      <div className="celebration-text" style={{ borderColor: color }}>
        {text}
        {current.price !== undefined && <span className="muted"> · {money(current.price)}</span>}
      </div>
    </div>
  );
}
