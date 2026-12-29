import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { charactersOf, garageOf, idleTaxOf, landRush, netWorth, speculationOf, stallOf, type PublicState } from '@hanoi-monopoly/engine';
import { charNames, formatEvent, money, t, tileName } from '../i18n/vi';
import { colorOf, currentPlayer, nameOf, salaryRise, traitOf, vehicleOf, who } from '../lib/selectors';
import { D } from '../lib/gameData';
import { teamName } from '../i18n/vi';
import { TEAM_COLORS } from '../lib/board';
import { Token } from './Token';
import { TeamTag } from './TeamTag';
import { send } from '../net/connection';
import type { ClockInfo, RoomView } from '../net/protocol';
import { store, useSettled, useStore } from '../store';
import { money as fmtMoney } from '../i18n/vi';

/** Drawn when the shown state changes: once an update, not again when the board learns of it first. */
export function PlayerList({ state, room }: { state: PublicState; room: RoomView }) {
  return <Players state={useSettled(state)} room={room} />;
}

const Players = memo(function Players({ state, room }: { state: PublicState; room: RoomView }) {
  const current = currentPlayer(state).id;
  const worth = (id: string) => netWorth(state as never, id, D);
  const teams = [...new Set(state.players.map((p) => p.team).filter((x): x is number => x !== undefined && x !== null))];
  return (
    <section className="panel players">
      <h3>{t.board.players}</h3>
      {teams.length > 0 && (
        <div className="team-totals">
          {teams
            .map((team) => {
              const members = state.players.filter((p) => p.team === team);
              const left = members.filter((p) => !p.bankrupt);
              // Teammates share one wallet: each member's worth includes it, so count it once.
              const wallet = left[0]?.cash ?? 0;
              const total = left.reduce((a, p) => a + worth(p.id), 0) - wallet * Math.max(0, left.length - 1);
              return { team, left: left.length, size: members.length, total, wallet };
            })
            .sort((a, b) => Number(b.left > 0) - Number(a.left > 0) || b.total - a.total)
            .map((x) => (
              <div key={x.team} className={`team-total${x.left === 0 ? ' player-out' : ''}`} style={{ borderColor: TEAM_COLORS[x.team % TEAM_COLORS.length] }}>
                <span className="team-total-name" style={{ color: TEAM_COLORS[x.team % TEAM_COLORS.length] }}>
                  {teamName(x.team)}
                </span>
                <span className="muted">{t.teams.alive(x.left, x.size)}</span>
                {x.left > 0 && (
                  <span className="team-total-wallet" title={t.teams.walletTitle}>
                    {t.teams.wallet(money(x.wallet))}
                  </span>
                )}
                <span className="team-total-worth" title={t.board.worthTitle}>
                  {x.left === 0 ? t.board.bankrupt : money(x.total)}
                </span>
              </div>
            ))}
        </div>
      )}
      {state.players.map((p) => {
        const seat = room.seats.find((s) => s.id === p.id);
        return (
          <div
            key={p.id}
            className={`player${p.id === current ? ' player-current' : ''}${p.bankrupt ? ' player-out' : ''}`}
            role={p.bankrupt ? undefined : 'button'}
            tabIndex={p.bankrupt ? undefined : 0}
            title={p.bankrupt ? undefined : t.board.showWhere}
            onClick={() => !p.bankrupt && spotlight(p.id, p.position)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !p.bankrupt && spotlight(p.id, p.position)}
          >
            <Token character={p.character} second={p.second?.character} variant={vehicleOf(state, p)} name={nameOf(room, p.id)} color={colorOf(room, p.id)} size={34} />
            <div className="player-main">
              <div className="player-name">
                <span className="pname" title={nameOf(room, p.id)}>
                  {nameOf(room, p.id)}
                </span>
                <TeamTag team={p.team} short />
                {p.id === room.you && <span className="tag">{t.you}</span>}
                {seat?.control === 'bot' && (
                  <span className="tag tag-bot" title={seat.bot ? undefined : (t.botReason[seat.botReason ?? ''] ?? '')}>
                    {seat.bot ? t.level.tag(room.settings.botLevel ?? 'normal') : t.board.botPlaying}
                  </span>
                )}
                {seat && !seat.connected && seat.control === 'human' && <span className="tag">{t.board.disconnected}</span>}
                {seat?.learner && seat.control === 'human' && (
                  <span className="tag tag-learner" title={t.tutorial.learnerTitle}>
                    🎓
                  </span>
                )}
              </div>
              <div className="muted">
                {state.config.characters ? charNames(charactersOf(p)) : ''}
                {p.inJail && ` · ${t.board.inJail}`}
                {p.bankrupt && ` · ${t.board.bankrupt}`}
                {p.jailCards.length > 0 && ' · 🪪'}
              </div>
              <Extras state={state} player={p} />
              {(p.debts ?? []).map((d) => (
                <div key={d.to} className="muted player-debt" title={t.board.owesTitle}>
                  💸 {t.board.owes(nameOf(room, d.to), money(d.amount))}
                </div>
              ))}
            </div>
            <div className="player-cash">
              {p.bankrupt ? '—' : money(p.cash)}
              <CashDelta player={p.id} />
              {teams.length > 0 && !p.bankrupt && (
                <div className="player-worth muted" title={t.board.worthTitle}>
                  {t.board.worth(money(worth(p.id)))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
});

/** Told this many rounds before the Sốt đất starts, while there is time to trade. */
const SPECULATION_NOTICE = 3;

/** What his character or his land changes at the next pass through the start: a raised salary, thuế đầu cơ. */
function Extras({ state, player }: { state: PublicState; player: PublicState['players'][number] }) {
  if (player.bankrupt) return null;
  const rise = salaryRise(state, player);
  const tax = speculationOf(state, player.id, D);
  const idle = idleTaxOf(state, player.id, D);
  const garage = garageOf(state, player.id, D);
  const luck = traitOf(player, 'bad_luck');
  const stall = stallOf(state, player.id, D);
  const start = landRush(state, D)?.next.round ?? Infinity;
  const told = tax.amount > 0 && (tax.now || start - state.turn.round <= SPECULATION_NOTICE);
  return (
    <>
      {rise && <div className="muted player-extra">{t.board.salaryUp(money(rise.salary), rise.up ? money(rise.up) : '')}</div>}
      {!!idle?.amount && (
        <div className="muted player-extra" title={idle.tiles.map((x) => tileName(x.id)).join(', ')}>
          {t.board.idleTax(money(idle.amount), idle.tiles.length)}
        </div>
      )}
      {garage && (
        <div className="muted player-extra">
          {t.board.vehicle(garage.best, garage.stages[garage.best + 1]?.fromRound)}
        </div>
      )}
      {luck && <div className="muted player-extra">{t.board.luck(player.luck ?? 0, luck.max as number)}</div>}
      {stall && player.stall && (
        <div className="muted player-extra">{t.board.stall(D.board[player.stall.position].name, player.stall.chairs, stall.seats)}</div>
      )}
      {told && (
        <div className="muted player-extra" title={tax.tiles.map(tileName).join(', ')}>
          {tax.now
            ? t.board.speculation(money(tax.amount), tax.tiles.length)
            : t.board.speculationSoon(money(tax.amount), tax.tiles.length, start)}
        </div>
      )}
    </>
  );
}

/** Light up the player's tile and bring it into view (the board may be zoomed or scrolled away). */
export function spotlight(player: string, position: number): void {
  store.set({ spotlight: { player, at: Date.now() } });
  document.querySelector(`.tile[data-pos="${position}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}

/** A reader this close to the end is at the end. */
const NEAR_END_PX = 24;

/**
 * Keeps a scrolling list at its newest line, except while the reader has scrolled up.
 * `newest` is the last line itself, not the number of lines: full lists keep their length.
 * `shown`: false while the list sits in a closed drawer, where it cannot be scrolled.
 */
function useNewest(newest: unknown, shown: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const reading = useRef(false);
  const toEnd = () => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  };
  // Before the browser paints: no scroll event can come between the new line and the move.
  useLayoutEffect(() => {
    if (!reading.current) toEnd();
  }, [newest]);
  useLayoutEffect(() => {
    if (!shown) return;
    reading.current = false;
    toEnd();
  }, [shown]);
  const onScroll = () => {
    const el = box.current;
    if (el) reading.current = el.scrollHeight - el.clientHeight - el.scrollTop > NEAR_END_PX;
  };
  return { ref: box, onScroll };
}

export function Log({ state, room, shown = true }: { state: PublicState; room: RoomView; shown?: boolean }) {
  const log = useSettled(useStore((s) => s.log));
  const scroll = useNewest(log[log.length - 1]?.id, shown);
  const w = who(room);
  // A line never changes once logged: made once (until names change), and React passes over
  // the very same element, instead of looking at all 300 on every game update.
  const lines = useMemo(() => new Map<number, ReactNode>(), [room]);
  return (
    <section className="panel log">
      <h3>{t.board.log}</h3>
      <div className="scroll" {...scroll}>
        {log.map((l) => {
          if (!lines.has(l.id)) {
            const text = formatEvent(l.event, w);
            lines.set(
              l.id,
              text ? (
                <div key={l.id} className={`log-line log-${l.event.type}`}>
                  {text}
                </div>
              ) : null,
            );
          }
          return lines.get(l.id);
        })}
      </div>
    </section>
  );
}

const TICKER_LINES = 3;

/** Phones: the last few lines of the log, so the closed drawer does not hide what just happened. */
export function Ticker({ state, room, onOpen }: { state: PublicState; room: RoomView; onOpen: () => void }) {
  const log = useSettled(useStore((s) => s.log));
  const w = who(room);
  const lines: { id: number; text: string }[] = [];
  for (let i = log.length - 1; i >= 0 && lines.length < TICKER_LINES; i--) {
    const text = formatEvent(log[i].event, w);
    if (text) lines.unshift({ id: log[i].id, text });
  }
  if (!lines.length) return null;
  return (
    <button className="ticker" onClick={onOpen} aria-label={t.board.log}>
      {lines.map((l) => (
        <span key={l.id}>{l.text}</span>
      ))}
    </button>
  );
}

export function Chat({ room, shown = true }: { room: RoomView; shown?: boolean }) {
  const chat = useStore((s) => s.chat);
  const [text, setText] = useState('');
  const scroll = useNewest(chat[chat.length - 1], shown);
  return (
    <section className="panel chat">
      <h3>{t.board.chat}</h3>
      <div className="scroll" {...scroll}>
        {chat.map((m, i) => (
          <div key={m.id ?? i} className="chat-line">
            <strong>{m.name ?? (m.spectator ? t.spectator : nameOf(room, m.from))}:</strong> {m.text ?? m.emote}
          </div>
        ))}
      </div>
      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          send('chat', { text });
          setText('');
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t.board.chatPlaceholder} maxLength={200} />
        <button type="submit">{t.board.send}</button>
      </form>
    </section>
  );
}

/** Countdown to a server deadline. */
export function Clock({ clock }: { clock: ClockInfo | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  if (!clock) return null;
  if (clock.paused) return <div className="clock clock-paused">⏸ {t.board.clockPaused}</div>;
  const left = Math.max(0, Math.ceil((clock.deadline - now) / 1000));
  return (
    <div className={`clock${left <= 5 ? ' clock-low' : ''}`}>
      <span className="clock-kind">⏱ {t.clockKind[clock.kind] ?? ''}</span>
      <span className="clock-time">{t.board.seconds(left)}</span>
      {clock.extended && <span className="clock-extra">{t.board.clockExtended}</span>}
    </div>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((x) => (
        <div key={x.id} className="toast">
          {t.errors[x.code] ?? x.message ?? x.code}
          {x.code === 'RULE' && x.message ? <span className="muted"> ({x.message})</span> : null}
        </div>
      ))}
    </div>
  );
}

/** "−200 tỷ" / "+200 tỷ" next to a player's cash while the change is fresh. */
function CashDelta({ player }: { player: string }) {
  const changes = useStore((s) => s.money);
  const c = [...changes].reverse().find((x) => x.player === player && x.showAt <= Date.now());
  if (!c) return null;
  return (
    <span key={c.id} className={`cash-delta ${c.delta < 0 ? 'minus' : 'plus'}`}>
      {c.delta < 0 ? '−' : '+'}
      {fmtMoney(Math.abs(c.delta))}
    </span>
  );
}
