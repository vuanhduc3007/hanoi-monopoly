import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActiveEffects, anyActive } from '../components/ActiveEffects';
import { Assets } from '../components/Assets';
import { Characters } from '../components/Characters';
import { Coach, TutorialButton } from '../components/Coach';
import { Board } from '../components/Board';
import { Decision } from '../components/Decision';
import { Bubbles, EmotePicker } from '../components/Emotes';
import { MoneyStrip } from '../components/MoneyStrip';
import { Chat, Clock, Log, PlayerList, Ticker } from '../components/Side';
import { TileDetail } from '../components/TileDetail';
import { OfferCard, Trade, useTradeAnswers, type TradeDraft } from '../components/Trade';
import { ConfirmButton } from '../components/Confirm';
import { useCopyInvitation } from '../components/Invite';
import { Modal } from '../components/Modal';
import { money, t, tileName } from '../i18n/vi';
import { D } from '../lib/gameData';
import { askingPrice, type PublicState } from '@hanoi-monopoly/engine';
import { keepInSight } from '../lib/inSight';
import { me, nameOf, offersFor, teammates } from '../lib/selectors';
import { act, leaveRoom, send, takeSeat } from '../net/connection';
import type { RoomView } from '../net/protocol';
import { endTheHold, store, useStore } from '../store';
import { GameOver } from './GameOver';
import { MuteButton } from '../sound/MuteButton';
import { useGameSounds } from '../sound/useSounds';
import { setViewMode, useViewMode } from '../lib/viewPref';
import { sideLength } from '../lib/board';
import { canPick, tileChoices, type PickMode } from '../lib/tilePick';
import type { CSSProperties } from 'react';

/** 2D / 3D switch: the player's choice, kept for the next games. */
function ViewToggle() {
  const view = useViewMode();
  const next = view === '3d' ? '2d' : '3d';
  return (
    <button className="view-toggle" onClick={() => setViewMode(next)} title={t.view.switchTo(next)} aria-label={t.view.switchTo(next)}>
      {view === '3d' ? '3D' : '2D'}
    </button>
  );
}

/** Room code for coming back later; a click copies the invitation. */
function RoomCode({ code }: { code: string }) {
  const [copied, copy] = useCopyInvitation(code);
  return (
    <button className="room-code" title={t.lobby.copyLink} onClick={copy}>
      {copied ? t.lobby.copied : (
        <>
          <span className="room-code-label">{t.board.roomCode} </span>
          <strong>{code}</strong>
        </>
      )}
    </button>
  );
}

/** Back after a computer played for me: what it did meanwhile. */
function AwayCard() {
  const away = useStore((s) => s.away);
  if (!away) return null;
  const close = () => store.set({ away: null });
  const list = (ids: string[]) => ids.map(tileName).join(', ');
  return (
    <Modal title={t.away.title} onClose={close}>
      <p>{t.away.rounds(away.rounds)}</p>
      <p>{t.away.cash(money(away.cashBefore), money(away.cash))}</p>
      {away.gained.length > 0 && <p>{t.away.gained(list(away.gained))}</p>}
      {away.lost.length > 0 && <p>{t.away.lost(list(away.lost))}</p>}
      <p className="muted">{t.away.noTrade}</p>
      <div className="buttons">
        <button className="primary" onClick={close}>
          {t.away.ok}
        </button>
      </div>
    </Modal>
  );
}

/** A friend who arrived during the game: sit down in a computer player's seat, or watch. */
function LateSeat({ state, room }: { state: PublicState; room: RoomView }) {
  const role = useStore((s) => s.role);
  const [watch, setWatch] = useState(false);
  if (role !== 'spectator' || watch || state.status !== 'playing') return null;
  const free = room.seats.filter((x) => x.bot && !state.players.find((p) => p.id === x.id)?.bankrupt);
  if (!free.length) return null;
  return (
    <section className="panel late-seat" role="group" aria-label={t.late.title}>
      <strong>{t.late.title}</strong>
      <p>{t.late.body}</p>
      <div className="buttons">
        {free.map((x) => (
          <button key={x.id} className="primary" onClick={() => takeSeat(x.id)}>
            {t.late.take(nameOf(room, x.id), money(state.players.find((p) => p.id === x.id)?.cash ?? 0))}
          </button>
        ))}
        <button onClick={() => setWatch(true)}>{t.late.watch}</button>
      </div>
    </section>
  );
}

/** Team games: a teammate proposed to surrender as a team — agree, decline, or wait. */
function TeamSurrenderVote({ state, room, selfId }: { state: PublicState; room: RoomView; selfId: string }) {
  const self = state.players.find((p) => p.id === selfId);
  if (!self || self.bankrupt || self.team === undefined || self.team === null) return null;
  const votes = state.surrenderVotes?.[String(self.team)];
  if (!votes?.length) return null;
  const alive = state.players.filter((p) => !p.bankrupt && p.team === self.team);
  const agreed = votes.filter((id) => alive.some((p) => p.id === id));
  const mine = agreed.includes(selfId);
  return (
    <div className="panel team-surrender" role="status">
      <p>
        {mine
          ? agreed.length >= alive.length
            ? t.surrender.waitingDecision
            : t.surrender.waitingMates(agreed.length, alive.length)
          : t.surrender.proposed(agreed.map((id) => nameOf(room, id)).join(', '), agreed.length, alive.length)}
      </p>
      <div className="buttons">
        {!mine && (
          <button className="danger" onClick={() => act({ type: 'teamSurrender', agree: true })}>
            {t.surrender.agree}
          </button>
        )}
        <button onClick={() => act({ type: 'teamSurrender', agree: false })}>{mine ? t.surrender.withdraw : t.surrender.decline}</button>
      </div>
    </div>
  );
}

/** Rời phòng: asks first while there is a game to lose. */
function LeaveButton({ room, playing }: { room: RoomView; playing: boolean }) {
  const leave = () => void leaveRoom();
  if (!playing) {
    return (
      <button className="link" onClick={leave}>
        {t.lobby.leave}
      </button>
    );
  }
  const others = room.seats.some((x) => x.id !== room.you && !x.bot && x.botReason !== 'left');
  return (
    <ConfirmButton
      className="link"
      label={t.lobby.leave}
      title={t.leave.title}
      body={[others ? t.leave.body(room.code) : t.leave.bodyAlone]}
      yes={t.leave.confirm}
      no={t.leave.stay}
      onYes={leave}
    />
  );
}

/** Đầu hàng: leave the game for good, after a confirmation (team games: or propose it for the team). */
function SurrenderButton({ state, selfId }: { state: PublicState; selfId: string }) {
  const [asking, setAsking] = useState(false);
  const self = state.players.find((p) => p.id === selfId)!;
  const pend = state.pending;
  // Another decision of his is waiting (owing money is fine: the creditor takes everything).
  const busy =
    (!!pend && 'player' in pend && pend.player === selfId && pend.type !== 'liquidation') ||
    (pend?.type === 'sicboBet' && (pend.host === selfId || pend.waiting.includes(selfId))) ||
    (pend?.type === 'marketPick' && pend.waiting.includes(selfId));
  const mates = state.players.some((p) => p.id !== selfId && !p.bankrupt && p.team !== undefined && p.team === self.team);
  return (
    <>
      <button
        className="mute surrender"
        disabled={busy}
        aria-label={t.surrender.button}
        title={busy ? t.surrender.busy : t.surrender.button}
        onClick={() => setAsking(true)}
      >
        🏳
      </button>
      {asking && (
        <Modal title={t.surrender.title} onClose={() => setAsking(false)}>
          <p>{mates ? t.surrender.bodyTeamChoice : t.surrender.body}</p>
          {busy && <p className="muted">{t.surrender.busy}</p>}
          <div className="buttons">
            <button onClick={() => setAsking(false)}>{t.surrender.cancel}</button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => {
                setAsking(false);
                act({ type: 'surrender' });
              }}
            >
              {mates ? t.surrender.alone : t.surrender.confirm}
            </button>
            {mates && (
              <button
                className="danger"
                onClick={() => {
                  setAsking(false);
                  act({ type: 'teamSurrender', agree: true });
                }}
              >
                {t.surrender.team}
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

/** What the game asks, with the tip about it: scrolled into view on small screens. */
function Asking({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => keepInSight(box.current!), []);
  return (
    <div className="asking" ref={box}>
      {children}
    </div>
  );
}

/** S4 layout: board on the left, panels on the right (drawer on mobile). */
export function Game({ room }: { room: RoomView }) {
  const game = useStore((s) => s.game);
  const clock = useStore((s) => s.clock);
  const over = useStore((s) => s.gameOver);
  const offline = useStore((s) => s.conn === 'reconnecting');
  const holding = useStore((s) => s.endHold > 0);
  const [tile, setTile] = useState<number | null>(null);
  const [pick, setPick] = useState<PickMode>(null);
  const [panel, setPanel] = useState<'assets' | 'trade' | null>(null);
  /** Giao dịch opened to ask for a tile (Hỏi mua ô này). */
  const [tradeDraft, setTradeDraft] = useState<TradeDraft | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [chars, setChars] = useState(false);
  const [zoom, setZoom] = useState(1);
  useGameSounds(room.you);
  useTradeAnswers(room, game?.state ?? null);
  // Tài sản → +2 minutes on your clock; Giao dịch → your clock waits (server side).
  useEffect(() => {
    send('thinking', { mode: panel });
    // A Hỏi mua draft is for that one opening of Giao dịch only.
    if (panel !== 'trade') setTradeDraft(null);
  }, [panel]);
  // Choosing a tile for a skill ends with the moment it was for: the turn is over, a decision
  // came up, a bot took the seat. (Left on, it came back next turn and the first press bought.)
  const picking = pick !== null && !!game && canPick(room, game.state, pick.skill);
  const boardBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pick && !picking) setPick(null);
  }, [pick, picking]);
  const choices = picking ? tileChoices(game.state, room, me(room, game.state)!, pick) : undefined;
  // No tile will do any more (Dời nhà: the houses of the chosen source are gone): choose the
  // source again, or back to the skill's button, which says why it is off.
  const stuck = choices?.size === 0;
  useEffect(() => {
    if (stuck) setPick(pick?.from ? { skill: pick.skill } : null);
  }, [stuck, pick]);
  useEffect(() => {
    if (!picking) return;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    boardBox.current?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    // A dialog on top takes Escape first. (Capture: asked before the dialog closes itself.)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.modal-backdrop') && setPick(null);
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [picking]);
  if (!game) return null;
  const state = game.state;
  const self = me(room, state);
  const offers = self ? offersFor(state, self.id) : [];
  const incoming = offers.length;
  const playing = !!self && !self.bankrupt;
  // An opponent's tile (not a teammate's): Hỏi mua opens Giao dịch asking for it.
  const askBuyFor = (pos: number) => {
    const ref = D.board[pos].ref;
    const owner = state.ownables[ref]?.owner;
    if (!playing || state.status !== 'playing' || !owner || owner === self!.id || teammates(state, self!.id, owner)) return undefined;
    // A computer player says its price up front: the offer starts there.
    const computer = room.seats.find((x) => x.id === owner && x.bot && x.control === 'bot');
    const ask = computer ? askingPrice(state, owner, self!.id, { cash: 0 }, { properties: [ref] }, D) : null;
    const cash = ask !== null && ask <= self!.cash ? ask : 0;
    return () => {
      setTile(null);
      setTradeDraft({ to: owner, get: { properties: [ref] }, ...(cash ? { give: { cash } } : {}) });
      setPanel('trade');
    };
  };
  const onTile = (pos: number) => {
    if (!picking || !choices) return setTile(pos);
    const choice = choices.get(pos);
    if (!choice) return setPick({ ...pick, at: undefined, no: pos });
    if (choice.then) return setPick(choice.then);
    // The first press chooses and says what it means, the second one does it.
    const now = pick.at === undefined ? undefined : choices.get(pick.at);
    if (pick.at !== pos && !(now?.area && now.area === choice.area)) return setPick({ ...pick, at: pos, no: undefined });
    // Nothing can be sent while the connection is being restored: the choice waits.
    if (offline) return;
    setPick(null);
    act({ type: 'useSkill', skill: pick.skill, ...choice.how });
  };
  return (
    <main className="game">
      <div ref={boardBox} className={`board-wrap${picking ? ' picking' : ''}`} data-coach="board" style={{ '--side': sideLength() } as CSSProperties}>
        <div className="board-scroll">
          <div className="board-scale" style={{ width: `${zoom * 100}%` }}>
            <Board state={state} room={room} onTile={onTile} choices={choices} chosen={pick?.at} />
          </div>
        </div>
        {/* Inside the centre square's corner, so it never covers a tile at normal size. */}
        <div className="board-tools">
          <ViewToggle />
          <button className="zoom" onClick={() => setZoom(Math.max(1, zoom - 0.5))} disabled={zoom <= 1} aria-label={t.mobile.zoomOut}>
            −
          </button>
          <button className="zoom" onClick={() => setZoom(Math.min(2.5, zoom + 0.5))} disabled={zoom >= 2.5} aria-label={t.mobile.zoomIn}>
            +
          </button>
        </div>
        <EmotePicker />
        <Bubbles room={room} />
      </div>
      <aside className={`side${offline ? ' offline' : ''}`}>
        <MoneyStrip state={state} room={room} />
        <div className="side-top">
          <div className="side-status">
            <RoomCode code={room.code} />
            <div className="side-clock">
              <Clock clock={clock} />
            </div>
            <TutorialButton state={state} room={room} />
            <MuteButton />
            {playing && state.status === 'playing' && <SurrenderButton state={state} selfId={self!.id} />}
            <LeaveButton room={room} playing={playing && state.status === 'playing'} />
          </div>
          {/* Fixed three-column row: the buttons never move, whatever the clock says. */}
          <div className="side-actions" data-coach="actions">
            <button data-coach="assets" onClick={() => setPanel('assets')} disabled={!playing}>
              {t.board.assets}
            </button>
            <button data-coach="trade" onClick={() => setPanel('trade')} disabled={!playing}>
              {t.board.trade}
              {incoming > 0 && <span className="badge">{incoming}</span>}
            </button>
            <button data-coach="chars" onClick={() => setChars(true)}>
              {t.characters.button}
            </button>
          </div>
        </div>
        <Asking>
          <LateSeat state={state} room={room} />
          {playing && <TeamSurrenderVote state={state} room={room} selfId={self!.id} />}
          {playing && panel !== 'trade' && offers[0] && (
            <OfferCard
              key={offers[0].id}
              trade={offers[0]}
              state={state}
              room={room}
              onCounter={() => {
                const x = offers[0];
                setTradeDraft({ to: x.from, give: x.request, get: x.offer, replaces: x.id });
                setPanel('trade');
              }}
            />
          )}
          {playing && <Coach state={state} room={room} scope="game" />}
          <Decision
            state={state}
            room={room}
            openAssets={() => setPanel('assets')}
            openTrade={() => setPanel('trade')}
            pick={picking ? pick : null}
            setPick={setPick}
          />
        </Asking>
        {anyActive(state) && (
          <div className="effects-strip">
            <span className="label">{t.board.active}</span>
            <ActiveEffects state={state} room={room} />
          </div>
        )}
        {!drawer && <Ticker state={state} room={room} onOpen={() => setDrawer(true)} />}
        <button className="drawer-toggle" onClick={() => setDrawer(!drawer)} aria-expanded={drawer}>
          {drawer ? t.mobile.less : t.mobile.more}
        </button>
        <div className={`drawer${drawer ? ' open' : ''}`}>
          <PlayerList state={state} room={room} />
          <Log state={state} room={room} shown={drawer} />
          <Chat room={room} shown={drawer} />
        </div>
      </aside>
      {tile !== null && (
        <TileDetail
          pos={tile}
          state={state}
          room={room}
          onClose={() => setTile(null)}
          onAskBuy={askBuyFor(tile)}
        />
      )}
      {chars && <Characters state={state} room={room} onClose={() => setChars(false)} />}
      {panel === 'assets' && <Assets state={state} room={room} onClose={() => setPanel(null)} />}
      {panel === 'trade' && (
        <Trade
          state={state}
          room={room}
          draft={tradeDraft}
          onClose={() => {
            setPanel(null);
            setTradeDraft(null);
          }}
        />
      )}
      {holding ? (
        <button className="end-hold" onClick={endTheHold}>
          {t.over.title} · {t.over.seeResults}
        </button>
      ) : (
        (state.status === 'over' || over) && <GameOver room={room} />
      )}
      <AwayCard />
    </main>
  );
}
