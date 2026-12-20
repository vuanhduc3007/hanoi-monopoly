/**
 * Board overlays that make the important moments readable: drawing a card
 * (face down → the drawer flips it), being arrested by CSGT, and money
 * changing hands (who pays, how much, why).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { type GameEvent, type PublicState } from '@hanoi-monopoly/engine';
import { labelSpot } from '../lib/board';
import { D } from '../lib/gameData';
import { CardBack } from '../art/icons';
import { cardName, describeCard, money, sicboName, t, tileName, worksName } from '../i18n/vi';
import { pairAtWork } from '../lib/pair';
import { colorOf, nameOf } from '../lib/selectors';
import { act } from '../net/connection';
import type { RoomView } from '../net/protocol';
import { play } from '../sound/sound';
import { store, useAnimSettled, useStore, type MoneyChange } from '../store';
import { DICE_MS, HOP_MS, movementRoll, PULL_MS } from '../three/path';

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// ---------------------------------------------------------------- cards

const FACE_UP_MS = 3600;

export function CardDraw({ state, room }: { state: PublicState; room: RoomView }) {
  const settled = useAnimSettled();
  const game = useStore((s) => s.game);
  const lastCard = useStore((s) => s.lastCard);
  const [flipping, setFlipping] = useState(false);
  const [shownAt, setShownAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const pend = state.pending;

  useEffect(() => setFlipping(false), [pend?.type]);
  // A freshly revealed card stays face up for a few seconds.
  useEffect(() => {
    if (!lastCard) return;
    setShownAt(lastCard.at);
    const id = setTimeout(() => setNow(Date.now()), FACE_UP_MS + 50);
    return () => clearTimeout(id);
  }, [lastCard?.at]);
  // The next throw needs the middle of the board.
  useEffect(() => {
    const events = game?.events ?? [];
    if (movementRoll(events) && !events.some((e) => e.type === 'cardDrawn')) setShownAt(0);
  }, [game]);

  if (pend?.type === 'revealCard') {
    if (!settled) return null;
    const mine = pend.player === room.you;
    return (
      <div className={`card-draw${flipping ? ' flipping' : ''}`} role="dialog" aria-label={t.cardDraw.title}>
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

  if (!lastCard || Math.max(now, Date.now()) - shownAt > FACE_UP_MS || shownAt !== lastCard.at) return null;
  const deck = D.cards[lastCard.cardId]?.deck ?? 'chance';
  return (
    <div className="card-draw" role="status" onClick={() => setShownAt(0)}>
      <div className={`card-big face-up deck-${deck}`}>
        <span className="card-deck">{t.board.deckNames[deck]}</span>
        <strong className="card-title">{cardName(lastCard.cardId)}</strong>
        <span className="card-body">{describeCard(lastCard.cardId)}</span>
      </div>
      <div className="card-draw-text">{nameOf(room, lastCard.player)}</div>
    </div>
  );
}

// ---------------------------------------------------------------- arrest

const ARREST_SHOW_MS = 1700;

export function ArrestBanner({ room }: { room: RoomView }) {
  const arrest = useStore((s) => s.arrest);
  const board3d = useStore((s) => s.board3d);
  const [visible, setVisible] = useState<{ player: string; at: number } | null>(null);

  // Without the 3D layer, arrests come straight from the log.
  useEffect(() => {
    if (board3d) return;
    let seen = store.get().log.at(-1)?.id ?? 0;
    return store.subscribe(() => {
      const fresh = store.get().log.filter((l) => l.id > seen);
      if (!fresh.length) return;
      seen = fresh[fresh.length - 1].id;
      const jailed = fresh.find((l) => l.event.type === 'jailed');
      if (jailed) store.set({ arrest: { player: jailed.event.player as string, at: Date.now() } });
    });
  }, [board3d]);

  useEffect(() => {
    if (!arrest) return;
    setVisible(arrest);
    play('whistle');
    const id = setTimeout(() => setVisible(null), ARREST_SHOW_MS);
    return () => clearTimeout(id);
  }, [arrest?.at]);

  if (!visible) return null;
  // Sent there by a skill: Cảnh sát's Bắt giữ, Tù nhân's own Tự thú.
  const skill = store.get().game?.events.find(
    (e) => e.type === 'skillUsed' && ((e.skill === 'arrest' && e.target === visible.player) || (e.skill === 'self_jail' && e.player === visible.player)),
  );
  const name = nameOf(room, visible.player);
  return (
    <div className="arrest" role="alert" key={visible.at}>
      <div className="arrest-lights" aria-hidden />
      <strong>{skill?.skill === 'self_jail' ? t.arrest.selfTitle : t.arrest.title}</strong>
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
  if (!shown) return null;
  return (
    <div className="arrest land-rush" role="status" key={shown.at}>
      <strong>{t.landRush.title(shown.factor)}</strong>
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
  if (!pair) return null;
  return (
    <div className="arrest pair" role="status" key={at}>
      <strong>{t.pair.title}</strong>
      <span>{t.pair.who(pair.players.map((id) => nameOf(room, id)))}</span>
      <span>{capital(t.pair.body(pair.properties.map(tileName).join(', '), pair.multiplier))}</span>
    </div>
  );
}

// ---------------------------------------------------------------- nâng đỡ

/** Said while the piece waits, and a moment longer once it has landed on the MC's tile. */
const PULL_SHOW_MS = PULL_MS + HOP_MS + 900;

interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** MC danh hài pulls a piece to his tile: who, from where to where and for how much, with an arrow between the tiles. */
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
    const box = el.getBoundingClientRect();
    const spot = (id: unknown): Spot | null => {
      const r = el.closest('.board')?.querySelector(`.tile[data-pos="${D.ownables[String(id)]?.position}"]`)?.getBoundingClientRect();
      return r ? { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height } : null;
    };
    const [from, to] = [spot(shown.event.from), spot(shown.event.propertyId)];
    setPath(from && to ? { from, to, w: box.width, h: box.height } : null);
  }, [shown]);
  if (!shown) return null;
  const { event: e, at } = shown;
  const host = nameOf(room, e.host as string);
  const color = colorOf(room, e.host as string);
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
        <strong>{t.pull.title}</strong>
        <span>{t.pull.body(host, nameOf(room, e.player as string), tileName(e.from as string), tileName(e.propertyId as string))}</span>
        {typeof e.amount === 'number' && <span>{t.pull.rent(host, money(e.amount), money(e.was as number))}</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- money

/** "Vé concert": a reason as the log has it, on its own. */
const said = (reason: string): string | undefined => t.reasons[reason] && capital(t.reasons[reason]);

/** A short "why" for a player's cash change, from this update's events (pure — tested). */
export function moneyReason(events: GameEvent[], player: string): string {
  let best: { amount: number; text: string } | null = null;
  const consider = (amount: number, text: string) => {
    if (!best || amount > best.amount) best = { amount, text };
  };
  for (const e of events) {
    const amount = Math.abs((e.amount as number) ?? (e.price as number) ?? 0);
    switch (e.type) {
      case 'payment': {
        const to = e.to as { kind: string; id?: string };
        if (e.from !== player && to?.id !== player) break;
        const r = String(e.reason);
        if (e.kind === 'rent') consider(amount, t.money.rent(tileName(r)));
        else if (D.cards[r]) consider(amount, cardName(r));
        else if (r === 'TAX1' || r === 'TAX2') consider(amount, tileName(r));
        else if (r === 'jailFine') consider(amount, t.money.jailFine);
        else consider(amount, said(r) ?? t.money.fee);
        break;
      }
      case 'salary':
        if (e.player === player) consider(amount, t.money.salary);
        break;
      case 'purchased':
        if (e.player === player) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        break;
      case 'mortgageBought':
        if (e.player === player) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        else if (e.from === player) consider(e.toOwner as number, t.money.soldMortgaged(tileName(e.propertyId as string)));
        break;
      case 'auctionEnded':
        if (e.winner === player) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        break;
      case 'forceBought':
        if (e.player === player) consider(amount, t.money.bought(tileName(e.propertyId as string)));
        else if (e.from === player) consider(e.toOwner as number, t.money.forcedSale(tileName(e.propertyId as string)));
        break;
      case 'built':
        if (e.player !== player) break;
        consider(Math.abs(e.cost as number), e.works ? t.money.works(worksName(e.propertyId as string, e.level as number)) : t.money.built);
        break;
      case 'gain':
        if (e.player === player) consider(amount, D.cards[String(e.reason)] ? cardName(String(e.reason)) : (said(String(e.reason)) ?? t.money.bank));
        break;
      case 'fundCollected':
        if (e.player === player) consider(amount, t.money.fund);
        break;
      case 'mortgaged':
      case 'unmortgaged':
        if (e.player === player) consider(amount, t.money.mortgage);
        break;
    }
  }
  return (best as { text: string } | null)?.text ?? '';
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
    const changes: MoneyChange[] = [];
    for (const p of state.players) {
      const delta = p.cash - (before[p.id] ?? p.cash);
      if (delta !== 0) changes.push({ id: next.current++, player: p.id, delta, reason: moneyReason(events, p.id), showAt });
    }
    if (!changes.length) return;
    store.set((s) => ({ money: [...s.money, ...changes].slice(-12) }));
    for (const c of changes) {
      setTimeout(() => store.set((s) => ({ money: s.money.filter((m) => m.id !== c.id) })), c.showAt - Date.now() + 2600);
    }
  }, [state]);
}

/** Floating "−200 tỷ" over the player's piece on the board. */
export function MoneyFloaters({ state, room }: { state: PublicState; room: RoomView }) {
  const changes = useStore((s) => s.money);
  const [, tick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const pending = changes.filter((c) => c.showAt > Date.now());
    if (!pending.length) return;
    const id = setTimeout(() => tick((n) => n + 1), Math.min(...pending.map((c) => c.showAt)) - Date.now() + 10);
    return () => clearTimeout(id);
  }, [changes]);
  const board = box.current?.parentElement;
  const now = Date.now();
  return (
    <div className="money-layer" ref={box} aria-live="polite">
      {changes
        .filter((c) => c.showAt <= now)
        .map((c) => {
          const p = state.players.find((x) => x.id === c.player);
          const tile = p && board?.querySelector<HTMLElement>(`.tile[data-pos="${p.position}"]`);
          const b = board?.getBoundingClientRect();
          const r = tile?.getBoundingClientRect();
          const style = r && b ? labelSpot(r, b) : { left: '50%', top: '45%' };
          return (
            <div key={c.id} className={`money-float ${c.delta < 0 ? 'minus' : 'plus'}`} style={{ ...style, borderColor: colorOf(room, c.player) }}>
              <strong>
                {c.delta < 0 ? '−' : '+'}
                {money(Math.abs(c.delta))}
              </strong>
              <span>
                {nameOf(room, c.player)}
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
  const [shown, setShown] = useState<{ player: string; dice: number[]; at: number } | null>(null);
  const landing = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    const roll = movementRoll(game?.events ?? []);
    if (!roll) return; // not a throw: the dice still in the air land all the same
    clearTimeout(landing.current);
    // Bay nhanh throws one die on top of the two already lying there: read all three.
    const dice = (roll.purpose === 'thirdDie' ? game?.state.turn.dice : null) ?? (roll.dice as number[]);
    const show = () => setShown({ player: roll.player as string, dice, at: Date.now() });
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
  const doubles = shown.dice.length === 2 && shown.dice[0] === shown.dice[1];
  return (
    <div className="dice-result" key={shown.at} role="status">
      <span>{t.diceResult(nameOf(room, shown.player), shown.dice, sum)}</span>
      {doubles && <strong>{t.doubles}</strong>}
    </div>
  );
}
