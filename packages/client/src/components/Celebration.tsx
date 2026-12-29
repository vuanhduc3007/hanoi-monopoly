import { useEffect, useRef, useState } from 'react';
import { type GameEvent, type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { Flag, Hotel, House, Works } from '../art/icons';
import { artFor } from '../art/tileArt';
import { groupName, money, skillName, t, tileName, worksName } from '../i18n/vi';
import { nameOf, ownerColorOf } from '../lib/selectors';
import { useOnStage, useStageBusy } from '../lib/stage';
import { play } from '../sound/sound';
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
  /** The skill it was done with: these have no banner of their own. */
  skill?: string;
  /** Works: how far up they are now. */
  level?: number;
}

/** Which board events deserve the 3D pop-up (pure — tested). */
export function momentsFrom(events: GameEvent[], startKey = 0): Moment[] {
  const out: Moment[] = [];
  let key = startKey;
  let used: GameEvent | undefined;
  for (const e of events) {
    if (e.type === 'skillUsed') used = e;
    const by = used && used.propertyId === e.propertyId && used.player === e.player ? { skill: used.skill as string } : {};
    // Mua đứt has no event of its own: the skill is the purchase.
    const buyout = e.type === 'skillUsed' && e.skill === 'buyout';
    if (e.type === 'purchased' || e.type === 'forceBought' || e.type === 'mortgageBought' || e.type === 'marketBought' || buyout) {
      const price = (buyout ? e.amount : e.price) as number;
      const from = e.from ? { from: e.from as string } : {};
      out.push({ key: key++, kind: 'buy', player: e.player as string, propertyId: e.propertyId as string, price, ...from, ...by });
    } else if (e.type === 'auctionEnded' && e.winner) {
      out.push({ key: key++, kind: 'buy', player: e.winner as string, propertyId: e.propertyId as string, price: e.price as number });
    } else if (e.type === 'built' && e.works) {
      out.push({ key: key++, kind: 'works', player: e.player as string, propertyId: e.propertyId as string, level: e.level as number });
    } else if (e.type === 'built') {
      out.push({ key: key++, kind: e.hotel ? 'hotel' : 'house', player: e.player as string, propertyId: e.propertyId as string, ...by });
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
      {current.skill && <strong className="celebration-skill">{skillName(current.skill)}!</strong>}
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

export interface Big {
  key: number;
  kind: 'set' | 'rent' | 'ko';
  player: string;
  /** Đủ bộ: the group. Rent: the tile. Knock-out: the tile it happened on, if rent. */
  group?: string;
  tile?: string;
  amount?: number;
  /** Rent: the other side (owner when I paid, payer when I was paid). Knock-out: the creditor. */
  other?: string | null;
  /** Rent: 'big' or 'huge'. */
  size?: 'big' | 'huge';
  /** Rent: it was paid to me (else by me). */
  toMe?: boolean;
}

const MOMENTS = D.config.moments ?? { bigRentShare: 0.05, hugeRentShare: 0.15, endHoldMs: 3500 };

/**
 * The game's big moments (pure — tested): a colour group held whole, a rent that hurts or
 * pays (from `bigRentShare` of the starting cash, and the first rent I am paid), a knock-out.
 */
export function bigMomentsFrom(events: GameEvent[], me: string | null, firstRentDone: boolean, startKey = 0): Big[] {
  const out: Big[] = [];
  let key = startKey;
  let first = firstRentDone;
  const start = D.economy.startingCash;
  for (const e of events) {
    if (e.type === 'groupCompleted') {
      out.push({ key: key++, kind: 'set', player: e.player as string, group: e.group as string });
    } else if (e.type === 'payment' && e.kind === 'rent' && me) {
      const to = (e.to as { id?: string } | undefined)?.id;
      const amount = e.amount as number;
      const toMe = to === me;
      if (!toMe && e.from !== me) continue;
      const share = amount / start;
      const size = share >= MOMENTS.hugeRentShare ? 'huge' : share >= MOMENTS.bigRentShare ? 'big' : null;
      const firstPay = toMe && !first;
      if (toMe) first = true;
      if (!size && !firstPay) continue;
      out.push({
        key: key++,
        kind: 'rent',
        player: me,
        tile: e.reason as string,
        amount,
        other: toMe ? (e.from as string) : (to ?? null),
        size: size ?? 'big',
        toMe,
        ...(firstPay && !size ? { group: 'first' } : {}),
      });
    } else if (e.type === 'bankrupt') {
      out.push({
        key: key++,
        kind: 'ko',
        player: e.player as string,
        other: typeof e.creditor === 'string' ? e.creditor : null,
        tile: e.kind === 'rent' ? (e.reason as string) : undefined,
        amount: e.paid as number,
      });
    }
  }
  return out;
}

const BIG_MS: Record<Big['kind'], number> = { set: 3200, rent: 2200, ko: 2600 };
const CONFETTI = ['#B8312F', '#E3A72F', '#2E4A7D', '#5F7F3A', '#E7A6A1', '#fff3c4'];

/** Ribbon across the board for the big moments, with its sound; my own đủ bộ gets confetti. */
export function BigMoment({ state, room }: { state: PublicState; room: RoomView }) {
  const [queue, setQueue] = useState<Big[]>([]);
  const seen = useRef(Number.POSITIVE_INFINITY);
  const keys = useRef(0);
  const firstRent = useRef(false);
  useEffect(() => {
    const log = store.get().log;
    seen.current = log.length ? log[log.length - 1].id : 0;
    // Back in a running game: an earlier rent already counted as the first one.
    firstRent.current = log.some((l) => l.event.type === 'payment' && l.event.kind === 'rent' && (l.event.to as { id?: string })?.id === room.you);
    return store.subscribe(() => {
      const fresh = store.get().log.filter((l) => l.id > seen.current);
      if (!fresh.length) return;
      seen.current = fresh[fresh.length - 1].id;
      const big = bigMomentsFrom(
        fresh.map((l) => l.event),
        room.you,
        firstRent.current,
        keys.current,
      );
      if (big.some((b) => b.kind === 'rent' && b.toMe)) firstRent.current = true;
      keys.current += big.length;
      if (big.length) setQueue((q) => [...q, ...big].slice(-4));
    });
  }, [room.you]);

  const settled = useAnimSettled();
  const busy = useStageBusy();
  const [current, setCurrent] = useState<(Big & { at: number }) | null>(null);
  useEffect(() => {
    if (current || !settled || busy || !queue.length) return;
    const next = queue[0];
    setQueue((q) => q.slice(1));
    setCurrent({ ...next, at: Date.now() });
    const mine = next.player === room.you;
    if (next.kind === 'set') {
      if (mine) play('fanfare');
      store.set({ glow: { group: next.group!, until: Date.now() + BIG_MS.set } });
    } else if (next.kind === 'rent') play(next.toMe ? 'coins' : 'boom');
    else play('boom');
  }, [settled, busy, current, queue, room.you]);
  useEffect(() => {
    if (!current) return;
    const id = setTimeout(() => setCurrent(null), current.at + (queue.length ? BIG_MS[current.kind] / 2 : BIG_MS[current.kind]) - Date.now());
    return () => clearTimeout(id);
  }, [current, queue.length]);
  useOnStage(!!current);
  if (!current) return null;
  const who = nameOf(room, current.player);
  const mine = current.player === room.you;
  let title: string;
  let body: string;
  let color = ownerColorOf(room, state, current.player);
  if (current.kind === 'set') {
    const g = groupName(current.group!);
    color = D.groups[current.group!]?.color ?? color;
    title = mine ? t.moment.fullSet(g) : t.moment.fullSetOther(who, g);
    body = mine ? t.moment.fullSetBody : t.moment.fullSetOtherBody;
  } else if (current.kind === 'rent') {
    const other = nameOf(room, current.other);
    const tile = tileName(current.tile ?? '');
    title = current.toMe
      ? current.group === 'first'
        ? t.moment.firstRent(money(current.amount!))
        : t.moment.bigRent(money(current.amount!))
      : t.moment.paidRent(money(current.amount!));
    body = current.toMe ? t.moment.bigRentBody(other, tile) : t.moment.paidRentBody(other, tile);
    color = current.toMe ? 'var(--green)' : 'var(--red)';
  } else {
    title = mine ? t.moment.youOut : t.moment.knockout(who);
    body = current.tile && current.other ? t.moment.knockoutBy(who, nameOf(room, current.other), tileName(current.tile)) : t.moment.knockoutBank(who);
    color = 'var(--ink)';
  }
  const party = current.kind === 'set' && mine;
  return (
    <div
      className={`big-moment big-${current.kind}${current.size === 'huge' ? ' big-huge' : ''}${party ? ' big-party' : ''}`}
      key={current.key}
      role="status"
      onClick={() => setCurrent(null)}
    >
      {party && (
        <div className="confetti" aria-hidden>
          {Array.from({ length: 28 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 37) % 100}%`,
                background: CONFETTI[i % CONFETTI.length],
                animationDelay: `${(i % 7) * 0.08}s`,
              }}
            />
          ))}
        </div>
      )}
      <div className="big-ribbon" style={{ background: color }}>
        <strong>{title}</strong>
        <span>{body}</span>
      </div>
    </div>
  );
}
