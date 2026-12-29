/**
 * Board overlays that make the important moments readable: drawing a card
 * (face down → the drawer flips it), being arrested by CSGT, and money
 * changing hands (who pays, how much, why).
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { type GameEvent, type PublicState } from '@hanoi-monopoly/engine';
import { labelSpot, TEAM_COLORS } from '../lib/board';
import { D } from '../lib/gameData';
import { Avatar, avatarGround, CardBack, TileIcon } from '../art/icons';
import { cardLook, lookOf } from '../art/looks';
import { Print } from '../art/Print';
import type { PrintName } from '../art/prints';
import { cardOutcome, characterWith, skillCues, type CardOutcome } from '../lib/fx';
import { cardName, charName, describeCard, money, sicboName, t, teamName, tileName, worksName } from '../i18n/vi';
import { pairAtWork } from '../lib/pair';
import { colorOf, nameOf } from '../lib/selectors';
import { announcements, type Announcement } from '../lib/skillSays';
import { spotsOf, type Spot } from '../lib/spots';
import { stageBusy, useOnStage, useStageBusy } from '../lib/stage';
import { act } from '../net/connection';
import { playCues } from './FxLayer';
import { Token } from './Token';
import type { RoomView } from '../net/protocol';
import { play } from '../sound/sound';
import { store, useAnimSettled, useStore, type MoneyChange } from '../store';
import { DICE_MS, HOP_MS, movementRoll, PULL_MS } from '../three/path';

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// ---------------------------------------------------------------- cards

const FACE_UP_MS = D.config.animation.cardMs;
/** On a card: so many sums, the rest is in the labels on the board. */
const MOST_CHANGES = 4;

export function CardDraw({ state, room }: { state: PublicState; room: RoomView }) {
  const settled = useAnimSettled();
  const game = useStore((s) => s.game);
  const lastCard = useStore((s) => s.lastCard);
  const [flipping, setFlipping] = useState(false);
  const [shownAt, setShownAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const pend = state.pending;
  /** What the card did, from the update that turned it over: the next ones come while it shows. */
  const [outcome, setOutcome] = useState<CardOutcome | null>(null);

  useEffect(() => setFlipping(false), [pend?.type]);
  // A freshly revealed card stays face up for a few seconds.
  useEffect(() => {
    if (!lastCard) return;
    setShownAt(lastCard.at);
    setOutcome(cardOutcome(store.get().game?.events ?? [], lastCard.cardId, lastCard.player, store.get().game?.state.players));
    const id = setTimeout(() => setNow(Date.now()), FACE_UP_MS + 50);
    return () => clearTimeout(id);
  }, [lastCard?.at]);
  // The next throw needs the middle of the board.
  useEffect(() => {
    const events = game?.events ?? [];
    if (movementRoll(events) && !events.some((e) => e.type === 'cardDrawn')) setShownAt(0);
  }, [game]);
  const faceDown = pend?.type === 'revealCard' && settled;
  const faceUp = pend?.type !== 'revealCard' && !!lastCard && shownAt === lastCard.at && Math.max(now, Date.now()) - shownAt <= FACE_UP_MS;
  useOnStage(faceDown || faceUp);

  if (pend?.type === 'revealCard') {
    if (!settled) return null;
    const mine = pend.player === room.you;
    return (
      <div className={`card-draw${flipping ? ' flipping' : ''}`} role="dialog" aria-label={t.cardDraw.title}>
        <CardRays deck={pend.deck} />
        <button
          data-coach="card"
          className={`card-big face-down deck-${pend.deck}`}
          disabled={!mine || flipping}
          onClick={() => {
            setFlipping(true);
            act({ type: 'revealCard' });
          }}
        >
          <CardBack deck={pend.deck} size={110} />
          <span className="card-deck">{t.board.deckNames[pend.deck]}</span>
        </button>
        <div className="card-draw-text">{mine ? t.cardDraw.flip : t.cardDraw.waiting(nameOf(room, pend.player))}</div>
      </div>
    );
  }

  if (!lastCard || !faceUp) return null;
  const deck = D.cards[lastCard.cardId]?.deck ?? 'chance';
  return (
    <div className="card-draw" role="status" onClick={() => setShownAt(0)}>
      <CardRays deck={deck} turning />
      <div className="card-turn" key={lastCard.at}>
        <div className={`card-big face-up deck-${deck}${outcome ? ` card-${outcome.tone}` : ''}`}>
          <span className="card-deck">{t.board.deckNames[deck]}</span>
          <CardPicture cardId={lastCard.cardId} />
          <strong className="card-title">{cardName(lastCard.cardId)}</strong>
          <span className="card-body">{describeCard(lastCard.cardId)}</span>
        </div>
        <div className={`card-big card-behind deck-${deck}`} aria-hidden>
          <CardBack deck={deck} size={110} />
        </div>
      </div>
      <div className="card-draw-text">{nameOf(room, lastCard.player)}</div>
      {!!outcome?.changes.length && (
        <div className="card-changes">
          {outcome.changes.slice(0, MOST_CHANGES).map((c) => (
            <span key={c.player} className={c.delta < 0 ? 'minus' : 'plus'} style={{ borderColor: purseColor(room, c) }}>
              {c.team === undefined && c.player === room.you ? t.you : purseName(room, c)} {c.delta < 0 ? '−' : '+'}
              {money(Math.abs(c.delta))}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** What the card is about, in its frame; the face of the character it is about in the corner. */
function CardPicture({ cardId }: { cardId: string }) {
  const { tile, print, character } = cardLook(cardId);
  return (
    <span className="card-picture" aria-hidden>
      {tile ? <TileIcon kind={tile} /> : <Print name={print} size="100%" />}
      {character && (
        <span className="card-whose">
          <Avatar character={character} size="100%" />
        </span>
      )}
    </span>
  );
}

/** The big word of a banner, between two pictures. */
const Headline = ({ print, print2, children }: { print: PrintName; print2?: PrintName; children: ReactNode }) => (
  <strong className="headline">
    <Print name={print} size={30} />
    {children}
    <Print name={print2 ?? print} size={30} />
  </strong>
);

const RAYS = Array.from({ length: 15 }, (_, i) => {
  const p = (deg: number) => `${(100 + 100 * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(100 + 100 * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  return `M100 100L${p(i * 24)}L${p(i * 24 + 9)}Z`;
}).join('');

/** Light behind a card that is up; it turns while the card is read. */
function CardRays({ deck, turning = false }: { deck: string; turning?: boolean }) {
  return (
    <svg className={`card-rays rays-${deck}${turning ? ' turning' : ''}`} viewBox="0 0 200 200" aria-hidden>
      <radialGradient id="card-rays-fade" gradientUnits="userSpaceOnUse" cx="100" cy="100" r="100">
        <stop offset="0.4" stopColor="currentColor" />
        <stop offset="0.95" stopColor="currentColor" stopOpacity="0" />
      </radialGradient>
      <path d={RAYS} fill="url(#card-rays-fade)" />
    </svg>
  );
}

// ---------------------------------------------------------------- arrest

const ARREST_SHOW_MS = 1700;

export function ArrestBanner({ room }: { room: RoomView }) {
  const arrest = useStore((s) => s.arrest);
  const [visible, setVisible] = useState<{ player: string; at: number; skill?: GameEvent } | null>(null);
  useOnStage(!!visible);

  // The pieces, 2D or 3D, say when one is caught.
  useEffect(() => {
    if (!arrest || Date.now() - arrest.at > ARREST_SHOW_MS) return;
    // Sent there by a skill: Cảnh sát's Bắt giữ, Tù nhân's own Tự thú. Kept: the next update may come while it shows.
    const skill = store.get().game?.events.find(
      (e) => e.type === 'skillUsed' && ((e.skill === 'arrest' && e.target === arrest.player) || (e.skill === 'self_jail' && e.player === arrest.player)),
    );
    setVisible({ ...arrest, skill });
    play('whistle');
    const id = setTimeout(() => setVisible(null), ARREST_SHOW_MS);
    return () => clearTimeout(id);
  }, [arrest?.at]);

  if (!visible) return null;
  const { skill } = visible;
  const name = nameOf(room, visible.player);
  return (
    <div className="arrest" role="alert" key={visible.at}>
      <div className="arrest-lights" aria-hidden />
      <Headline print={skill?.skill === 'self_jail' ? 'hand' : 'siren'} print2={skill?.skill === 'self_jail' ? 'cage' : 'whistle'}>
        {skill?.skill === 'self_jail' ? t.arrest.selfTitle : t.arrest.title}
      </Headline>
      <span>
        {skill?.skill === 'self_jail'
          ? t.arrest.self(name)
          : skill
            ? t.arrest.byPolice(nameOf(room, skill.player as string), name)
            : t.arrest.body(name)}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- Sốt đất

const LAND_RUSH_MS = 4000;

/** Rents have just gone up: said once, in big type. */
export function LandRushBanner() {
  const game = useStore((s) => s.game);
  const [shown, setShown] = useState<{ factor: number; at: number } | null>(null);
  useEffect(() => {
    const e = game?.events.find((x) => x.type === 'landRush');
    if (e) setShown({ factor: e.factor as number, at: Date.now() });
  }, [game]);
  useEffect(() => {
    if (!shown) return;
    const hide = setTimeout(() => setShown(null), LAND_RUSH_MS);
    return () => clearTimeout(hide);
  }, [shown?.at]);
  useOnStage(!!shown);
  if (!shown) return null;
  return (
    <div className="arrest land-rush" role="status" key={shown.at}>
      <Headline print="flame">{t.landRush.title(shown.factor)}</Headline>
      <span>{t.landRush.body}</span>
    </div>
  );
}

// ---------------------------------------------------------------- nội tại ẩn

const PAIR_MS = 6000;

/** The game starts with Phú thợ điện and Thủy Tinh on one side: the secret is out, for everybody. */
export function PairBanner({ room }: { room: RoomView }) {
  const game = useStore((s) => s.game);
  const pulled = useStore((s) => s.pulled);
  const [at, setAt] = useState(0);
  useEffect(() => setAt(0), [pulled]); // the same place on the board
  useEffect(() => {
    if (game?.events.some((e) => e.type === 'gameCreated') && pairAtWork(game.state)) setAt(Date.now());
  }, [game]);
  useEffect(() => {
    if (!at) return;
    const hide = setTimeout(() => setAt(0), PAIR_MS);
    return () => clearTimeout(hide);
  }, [at]);
  const pair = at && game ? pairAtWork(game.state) : null;
  useOnStage(!!pair);
  if (!pair) return null;
  return (
    <div className="arrest pair" role="status" key={at}>
      <Headline print="bolt" print2="wave">
        {t.pair.title}
      </Headline>
      <span>{t.pair.who(pair.players.map((id) => nameOf(room, id)))}</span>
      <span>{capital(t.pair.body(pair.properties.map(tileName).join(', '), pair.multiplier))}</span>
    </div>
  );
}

// ---------------------------------------------------------------- nâng đỡ, đưa đón sân bay

/** Said while the piece waits, and a moment longer once it has landed. */
const PULL_SHOW_MS = PULL_MS + HOP_MS + 900;

/** The tile at a board index, relative to a layer that covers the board. */
function spotOf(layer: Element, pos: number | undefined): Spot | null {
  const board = layer.closest('.board');
  return (board && pos !== undefined && spotsOf(board).tiles[pos]) || null;
}

/** Somebody takes a piece elsewhere (MC danh hài's Nâng đỡ, Tiếp viên's airport): who, from where to where and for how much, with an arrow between the tiles. */
export function PullFx({ room }: { room: RoomView }) {
  const pulled = useStore((s) => s.pulled);
  const layer = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<typeof pulled>(null);
  const [path, setPath] = useState<{ from: Spot; to: Spot; w: number; h: number } | null>(null);
  useEffect(() => {
    if (!pulled || Date.now() - pulled.at > PULL_SHOW_MS) return;
    setShown(pulled);
    play('drum');
    const hide = setTimeout(() => setShown(null), PULL_SHOW_MS);
    return () => clearTimeout(hide);
  }, [pulled]);
  useLayoutEffect(() => {
    const el = layer.current;
    if (!shown || !el) return setPath(null);
    const board = el.closest('.board');
    if (!board) return setPath(null);
    const box = spotsOf(board);
    // Nâng đỡ names its tiles, the shuttle gives board indexes.
    const at = (x: unknown) => (typeof x === 'number' ? x : D.ownables[String(x)]?.position);
    const [from, to] = [spotOf(el, at(shown.event.from)), spotOf(el, at(shown.event.propertyId ?? shown.event.to))];
    setPath(from && to ? { from, to, w: box.w, h: box.h } : null);
  }, [shown]);
  useOnStage(!!shown);
  if (!shown) return null;
  const { event: e, at } = shown;
  const host = nameOf(room, e.host as string | undefined);
  const color = colorOf(room, (e.host ?? e.player) as string);
  const whom = e.player === room.you ? t.you.toLowerCase() : nameOf(room, e.player as string);
  const mid = (s: Spot) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });
  let arrow: string | null = null;
  if (path) {
    const [a, b] = [mid(path.from), mid(path.to)];
    // Bent towards the middle of the board, so that it never runs along the row of tiles.
    const c = { x: (a.x + b.x) / 4 + path.w / 4, y: (a.y + b.y) / 4 + path.h / 4 };
    arrow = `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`;
  }
  return (
    <div className="pull" key={at}>
      <div className="pull-layer" ref={layer} aria-hidden>
        {path && arrow && (
          <svg width="100%" height="100%">
            <defs>
              <marker id="pull-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto">
                <path d="M0 0L10 5L0 10z" fill={color} />
              </marker>
            </defs>
            <rect className="pull-from" {...{ x: path.from.x, y: path.from.y, width: path.from.w, height: path.from.h }} />
            <rect className="pull-to" {...{ x: path.to.x, y: path.to.y, width: path.to.w, height: path.to.h }} stroke={color} />
            <path className="pull-halo" d={arrow} />
            <path className="pull-arrow" d={arrow} stroke={color} markerEnd="url(#pull-head)" />
          </svg>
        )}
      </div>
      <div className="arrest pull-banner" role="status" style={{ borderColor: color }}>
        <Headline print={e.type === 'shuttled' ? 'plane' : 'fan'} print2={e.type === 'shuttled' ? 'cloud' : 'mic'}>
          {e.type === 'shuttled' ? t.shuttle.title : t.pull.title}
        </Headline>
        <span>
          {e.type === 'shuttled'
            ? capital(t.shuttle.body(host, whom, D.board[e.to as number]?.name ?? ''))
            : t.pull.body(host, whom, tileName(e.from as string), tileName(e.propertyId as string))}
        </span>
        {typeof e.amount === 'number' && <span>{t.pull.rent(host, money(e.amount), money(e.was as number))}</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- skills

/** Gone just before the computers go on (server: pace.ts). */
const SKILL_MS = D.config.animation.readMs - 200;
/** Not said any more when the middle of the board was taken for this long. */
const SKILL_STALE_MS = 10_000;
const SKILL_QUEUE = 3;

/** The tiles a skill is about, lit up for as long as its banner shows: above the 3D board. */
function TileFlash({ tiles, color }: { tiles: number[]; color: string }) {
  const layer = useRef<HTMLDivElement>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  useLayoutEffect(() => {
    const el = layer.current;
    if (el) setSpots(tiles.map((pos) => spotOf(el, pos)).filter((s): s is Spot => !!s));
  }, [tiles]);
  return (
    <div className="pull-layer" ref={layer} aria-hidden>
      {spots.map((s, i) => (
        <span key={i} className="tile-flash" style={{ left: s.x, top: s.y, width: s.w, height: s.h, borderColor: color }} />
      ))}
    </div>
  );
}

type Queued = Announcement & { id: number; born: number };

/** Who used which skill on whom, where and for how much: one at a time, once the pieces stand and no other banner is up. */
export function SkillBanner({ room }: { room: RoomView }) {
  const settled = useAnimSettled();
  const busy = useStageBusy();
  const [queue, setQueue] = useState<Queued[]>([]);
  const [current, setCurrent] = useState<(Queued & { at: number }) | null>(null);
  const latest = useRef(room);
  latest.current = room;

  useEffect(() => {
    let seen = store.get().log.at(-1)?.id ?? 0;
    return store.subscribe(() => {
      const fresh = store.get().log.filter((l) => l.id > seen);
      if (!fresh.length) return;
      seen = fresh[fresh.length - 1].id;
      const r = latest.current;
      const said = announcements(fresh.map((l) => l.event), r.you, (id) => nameOf(r, id), (id) => store.get().game?.state.ownables[id]?.owner);
      if (said.length) setQueue((q) => [...q, ...said.map((a, i) => ({ ...a, id: fresh[0].id + i / 100, born: Date.now() }))].slice(-SKILL_QUEUE));
    });
  }, []);
  useEffect(() => {
    if (current || !queue.length || !settled || stageBusy()) return;
    const [next, ...rest] = queue.filter((a) => Date.now() - a.born < SKILL_STALE_MS);
    setQueue(rest);
    if (!next) return;
    setCurrent({ ...next, at: Date.now() });
    play(next.sound);
    // The pictures come with the words, not before them.
    const at = store.get().game?.state;
    if (at && next.event.type === 'skillUsed') playCues(skillCues(next.event, at));
  }, [current, queue, settled, busy]);
  useEffect(() => {
    if (!current) return;
    if (busy) {
      // Something bigger opened: make way, and say it again if hardly anybody can have read it.
      if (Date.now() - current.at < SKILL_MS / 2) setQueue((q) => [current, ...q]);
      return setCurrent(null);
    }
    const hide = setTimeout(() => setCurrent(null), current.at + SKILL_MS - Date.now());
    return () => clearTimeout(hide);
  }, [current, busy]);

  if (!current) return null;
  const color = colorOf(room, current.player);
  const face = characterWith(store.get().game?.state, current.player, current.event.skill);
  const look = lookOf(current.event);
  return (
    <div className="skill-said" key={current.id}>
      {current.tiles.length > 0 && <TileFlash tiles={current.tiles} color={color} />}
      <div
        className={`arrest skill-banner enter-${look.enter}${current.aimed ? ' at-me' : ''}`}
        role="status"
        style={{ '--who': color, '--ground': avatarGround(face) ?? color } as CSSProperties}
      >
        <div className="skill-art">
          <Print name={look.print} size="100%" />
          {face && (
            <span className="skill-face">
              <Token character={face} name={nameOf(room, current.player)} color={color} size={40} />
            </span>
          )}
        </div>
        <div className="skill-words">
          {face && <small>{charName(face)}</small>}
          <strong>{current.title}</strong>
          <span>{current.text}</span>
          {current.dice?.map((d, i) => (
            <span key={i} className="skill-dice">
              {d.name}
              {d.dice.map((v, j) => (
                <DieFace key={j} value={v} delay={j * 120} />
              ))}
            </span>
          ))}
        </div>
        <div className="skill-motif" aria-hidden>
          {[0, 1, 2].map((i) => (
            <Print key={i} name={look.motif} size={20} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- money

/** "Vé concert": a reason as the log has it, on its own. */
const said = (reason: string): string | undefined => t.reasons[reason] && capital(t.reasons[reason]);

/** A short "why" for a player's cash change, from this update's events (pure — tested). A team has one wallet: `mates` spend it too. */
export function moneyReason(events: GameEvent[], player: string, mates: string[] = []): string {
  const his = (id: unknown) => id === player || mates.includes(id as string);
  let best: { amount: number; text: string } | null = null;
  const consider = (amount: number, text: string) => {
    if (!best || amount > best.amount) best = { amount, text };
  };
  for (const e of events) {
    const amount = Math.abs((e.amount as number) ?? (e.price as number) ?? 0);
    switch (e.type) {
      case 'payment': {
        const to = e.to as { kind: string; id?: string };
        if (!his(e.from) && !his(to?.id)) break;
        const r = String(e.reason);
        if (e.kind === 'rent') consider(amount, t.money.rent(tileName(r)));
        else if (D.cards[r]) consider(amount, cardName(r));
        else if (r === 'TAX1' || r === 'TAX2') consider(amount, tileName(r));
        else if (r === 'pk' && his(to?.id)) consider(amount, t.money.pkWon);
        else if (r === 'jailFine') consider(amount, t.money.jailFine);
        else consider(amount, said(r) ?? t.money.fee);
        break;
      }
      case 'salary':
        if (his(e.player)) consider(amount, t.money.salary);
        break;
      case 'purchased':
        if (his(e.player)) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        break;
      case 'mortgageBought':
        if (his(e.player)) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        else if (his(e.from)) consider(e.toOwner as number, t.money.soldMortgaged(tileName(e.propertyId as string)));
        break;
      case 'auctionEnded':
        if (his(e.winner)) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        else if (his(e.seller)) consider(e.toSeller as number, t.money.foreclosed(tileName(e.propertyId as string)));
        break;
      case 'marketSold':
        if (his(e.player)) consider(amount, t.money.marketSold(tileName(e.propertyId as string)));
        break;
      case 'marketBought':
        if (his(e.player)) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        break;
      case 'forceBought':
        if (his(e.player)) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        else if (his(e.from)) consider(e.toOwner as number, t.money.forcedSale(tileName(e.propertyId as string)));
        break;
      case 'built':
        if (!his(e.player)) break;
        consider(Math.abs(e.cost as number), e.works ? t.money.works(worksName(e.propertyId as string, e.level as number)) : t.money.built);
        break;
      case 'gain':
        if (his(e.player)) consider(amount, D.cards[String(e.reason)] ? cardName(String(e.reason)) : (said(String(e.reason)) ?? t.money.bank));
        break;
      case 'fundCollected':
        if (his(e.player)) consider(amount, t.money.fund);
        break;
      case 'loan':
        if (his(e.player)) consider(amount, t.money.borrowed);
        else if (his(e.lender)) consider(amount, t.money.lent);
        break;
      case 'commission':
        if (his(e.player)) consider(amount, t.money.commission);
        break;
      case 'rentBonus':
        if (his(e.player)) consider(amount, t.money.rentBonus);
        break;
      case 'bailout':
        if (his(e.player)) consider(amount, t.money.bailout);
        break;
      case 'revived':
        if (his(e.player)) consider(amount, t.money.revived);
        break;
      case 'buildingSold':
        if (his(e.player)) consider(e.refund as number, t.money.soldBuilding);
        break;
      case 'skillUsed':
        if (e.skill === 'rewind') consider(0, t.money.rewind); // money goes back to anybody he dealt with
        else if (e.skill === 'scholarship' && his(e.player)) consider(amount, t.money.scholarship);
        else if (e.skill === 'buyout' && his(e.player)) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        else if (e.skill === 'buyout' && his(e.from)) consider(amount, t.money.boughtOut(tileName(e.propertyId as string)));
        break;
      // Nothing in these says how much went to whom: a reason when there is no better one.
      case 'tradeAccepted':
        consider(0, t.money.trade);
        break;
      case 'bankrupt':
        consider(0, t.money.bankrupt);
        break;
      case 'surrendered':
        consider(0, t.money.surrendered);
        break;
      case 'mortgaged':
      case 'unmortgaged':
        if (his(e.player)) consider(amount, t.money.mortgage);
        break;
    }
  }
  return (best as { text: string } | null)?.text ?? '';
}

/** Whose money a label is about: the team's in team games. */
const purseName = (room: RoomView, c: { player: string; team?: number }) => (c.team === undefined ? nameOf(room, c.player) : teamName(c.team));
const purseColor = (room: RoomView, c: { player: string; team?: number }) => (c.team === undefined ? colorOf(room, c.player) : TEAM_COLORS[c.team % TEAM_COLORS.length]);

/** What changed in every wallet: a team has one, so it gets one label, at the piece of the member it is about (pure — tested). */
export function cashChanges(before: Record<string, number>, state: PublicState, events: GameEvent[]): Omit<MoneyChange, 'id' | 'showAt'>[] {
  const out: Omit<MoneyChange, 'id' | 'showAt'>[] = [];
  const done = new Set<number>();
  for (const p of state.players) {
    const team = p.team ?? undefined;
    if (team === undefined) {
      const delta = p.cash - (before[p.id] ?? p.cash);
      if (delta) out.push({ player: p.id, delta, reason: moneyReason(events, p.id) });
      continue;
    }
    if (done.has(team)) continue;
    done.add(team);
    const members = state.players.filter((q) => q.team === team);
    // Somebody who went bankrupt has left the wallet to the others.
    const alive = members.filter((q) => !q.bankrupt);
    const holder = alive[0] ?? members[0];
    const delta = holder.cash - (before[holder.id] ?? holder.cash);
    if (!delta) continue;
    const about = (alive.length ? alive : members).find((q) => moneyReason(events, q.id)) ?? holder;
    out.push({ player: about.id, team, delta, reason: moneyReason(events, about.id, members.filter((q) => q !== about).map((q) => q.id)) });
  }
  return out;
}

/** Watches cash and records every change (shown once the pieces have arrived). */
export function useMoneyChanges(state: PublicState): void {
  const prev = useRef<Record<string, number> | null>(null);
  const next = useRef(1);
  useEffect(() => {
    const before = prev.current;
    prev.current = Object.fromEntries(state.players.map((p) => [p.id, p.cash]));
    if (!before) return;
    const events = store.get().game?.events ?? [];
    const showAt = Math.max(Date.now(), store.get().animUntil);
    const changes: MoneyChange[] = cashChanges(before, state, events).map((c) => ({ ...c, id: next.current++, showAt }));
    if (!changes.length) return;
    store.set((s) => ({ money: [...s.money, ...changes].slice(-12) }));
    for (const c of changes) {
      setTimeout(() => store.set((s) => ({ money: s.money.filter((m) => m.id !== c.id) })), c.showAt - Date.now() + 2600);
    }
  }, [state]);
}

/** From this share of the starting cash a label is written larger. */
const BIG_SUM = 0.1;

/** Floating "−200 tỷ" over the player's piece on the board. */
export function MoneyFloaters({ state, room }: { state: PublicState; room: RoomView }) {
  const changes = useStore((s) => s.money);
  const [, tick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  /** Where each label was put: it keeps its place when others come and go. */
  const places = useRef(new Map<number, { pos: number; slot: number }>());
  useEffect(() => {
    const pending = changes.filter((c) => c.showAt > Date.now());
    if (!pending.length) return;
    const id = setTimeout(() => tick((n) => n + 1), Math.min(...pending.map((c) => c.showAt)) - Date.now() + 10);
    return () => clearTimeout(id);
  }, [changes]);
  const board = box.current?.parentElement;
  const now = Date.now();
  const spots = board && changes.length ? spotsOf(board) : null;
  const placeFor = (id: number, pos: number) => {
    const all = places.current;
    for (const old of all.keys()) if (!changes.some((c) => c.id === old)) all.delete(old);
    let place = all.get(id);
    if (!place) {
      const used = [...all.values()].filter((x) => x.pos === pos).map((x) => x.slot);
      let slot = 0;
      while (used.includes(slot)) slot++;
      all.set(id, (place = { pos, slot }));
    }
    return place;
  };
  return (
    <div className="money-layer" ref={box} aria-live="polite">
      {changes
        .filter((c) => c.showAt <= now)
        .map((c) => {
          const p = state.players.find((x) => x.id === c.player);
          const place = placeFor(c.id, p?.position ?? -1);
          const r = spots?.tiles[place.pos];
          const style =
            r && spots
              ? labelSpot({ left: r.x, top: r.y, width: r.w, height: r.h }, { left: 0, top: 0, width: spots.w, height: spots.h }, place.slot)
              : { left: '50%', top: '45%' };
          return (
            <div key={c.id} className={`money-float ${c.delta < 0 ? 'minus' : 'plus'}${Math.abs(c.delta) >= D.economy.startingCash * BIG_SUM ? ' money-big' : ''}`} style={{ ...style, borderColor: purseColor(room, c) }}>
              <strong>
                {c.delta < 0 ? '−' : '+'}
                {money(Math.abs(c.delta))}
              </strong>
              <span>
                {purseName(room, c)}
                {c.reason ? ` · ${c.reason}` : ''}
              </span>
            </div>
          );
        })}
    </div>
  );
}

// ---------------------------------------------------------------- dice result

const RESULT_MS = 2600;
const SICBO_MS = 4200;

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]],
};

/** A flat die face (tài xỉu uses its own three dice, never the movement dice). */
function DieFace({ value, delay }: { value: number; delay: number }) {
  return (
    <span className={`die-face${value === 1 || value === 4 ? ' red-pips' : ''}`} style={{ animationDelay: `${delay}ms` }}>
      {PIPS[value].map(([r, c], i) => (
        <i key={i} style={{ gridRow: r + 1, gridColumn: c + 1 }} />
      ))}
    </span>
  );
}

/** Tài xỉu result: Con bạc's own bet (Liều ăn nhiều) or the Mở sòng table. */
export function SicboResult({ room }: { room: RoomView }) {
  const game = useStore((s) => s.game);
  const [shown, setShown] = useState<{ e: GameEvent; at: number } | null>(null);
  useEffect(() => {
    const e = [...(game?.events ?? [])].reverse().find((x) => x.type === 'sicbo' || x.type === 'sicboRolled');
    if (e) setShown({ e, at: Date.now() });
  }, [game]);
  useEffect(() => {
    if (!shown) return;
    const hide = setTimeout(() => setShown(null), SICBO_MS);
    return () => clearTimeout(hide);
  }, [shown?.at]);
  useOnStage(!!shown);
  if (!shown) return null;
  const { e } = shown;
  const dice = e.dice as number[];
  const own = e.type === 'sicbo';
  const outcome = own ? String(e.outcome) : null;
  return (
    <div className={`sicbo-result result-${String(e.result)}`} key={shown.at} role="status">
      <div className="sicbo-head">{own ? t.sicboGamble(nameOf(room, e.player as string)) : t.sicboTitle(nameOf(room, e.host as string))}</div>
      <div className="sicbo-dice">
        {dice.map((v, i) => (
          <DieFace key={i} value={v} delay={i * 120} />
        ))}
      </div>
      <div className="sicbo-total">
        {dice.join(' + ')} = {String(e.total)} → <strong>{sicboName(e.result)}</strong>
      </div>
      {own ? (
        <div className={`sicbo-outcome outcome-${outcome}`}>
          {t.sicboOutcome[outcome!]} {t.sicboPayout(money(e.from as number), money(e.to as number))}
        </div>
      ) : (
        <div className="sicbo-outcome">
          {(e.winners as string[]).map((id) => nameOf(room, id)).join(', ') || '—'} {t.sicboOutcome.win.toLowerCase()} ·{' '}
          {(e.losers as string[]).map((id) => nameOf(room, id)).join(', ') || '—'} {t.sicboOutcome.lose.toLowerCase()}
        </div>
      )}
    </div>
  );
}

/** "Lan tung 3 + 4 = 7" in big type once the dice have landed (no misreading the 3D dice). */
export function DiceResult({ room }: { room: RoomView }) {
  const game = useStore((s) => s.game);
  const [shown, setShown] = useState<{ player: string; dice: number[]; at: number; doubles: boolean; dropped?: number } | null>(null);
  const landing = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    const roll = movementRoll(game?.events ?? []);
    if (!roll) return; // not a throw: the dice still in the air land all the same
    clearTimeout(landing.current);
    // Bay nhanh throws one die on top of the two already lying there: read all three, also when
    // the two are thrown again after it (`extra`).
    const thrown = roll.extra === undefined ? (roll.dice as number[]) : [...(roll.dice as number[]), roll.extra as number];
    const dice = (roll.purpose === 'thirdDie' ? game?.state.turn.dice : null) ?? thrown;
    // Xe đua: the first two of its three dice make the double.
    const pair = roll.vehicle === undefined ? dice : (roll.dice as number[]);
    // A lone die and Bay nhanh's are no double either.
    const doubles = roll.purpose !== 'thirdDie' && pair.length === 2 && pair[0] === pair[1];
    const show = () => setShown({ player: roll.player as string, dice, at: Date.now(), doubles, dropped: roll.dropped as number | undefined });
    landing.current = setTimeout(show, store.get().board3d ? DICE_MS : 0);
  }, [game]);
  useEffect(() => () => clearTimeout(landing.current), []);
  useEffect(() => {
    if (!shown) return;
    const hide = setTimeout(() => setShown(null), RESULT_MS);
    return () => clearTimeout(hide);
  }, [shown?.at]);
  if (!shown) return null;
  const sum = shown.dice.reduce((a, b) => a + b, 0);
  return (
    <div className="dice-result" key={shown.at} role="status">
      <span>
        {t.diceResult(nameOf(room, shown.player), shown.dice, sum)}
        {shown.dropped !== undefined && ` ${t.diceDropped(shown.dropped)}`}
      </span>
      {shown.doubles && <strong>{t.doubles}</strong>}
    </div>
  );
}
