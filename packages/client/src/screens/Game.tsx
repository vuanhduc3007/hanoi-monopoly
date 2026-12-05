import { useEffect, useState } from 'react';
import { Assets } from '../components/Assets';
import { Characters } from '../components/Characters';
import { Coach, TutorialButton } from '../components/Coach';
import { Board } from '../components/Board';
import { Decision, type PickMode } from '../components/Decision';
import { Chat, Clock, Log, PlayerList } from '../components/Side';
import { TileDetail } from '../components/TileDetail';
import { Trade, type TradeDraft } from '../components/Trade';
import { Modal } from '../components/Modal';
import { t } from '../i18n/vi';
import { D } from '../lib/gameData';
import { whyCantFlashSale, type PublicState } from '@hanoi-monopoly/engine';
import { isMyTurn, me, nameOf, offersFor, teammates } from '../lib/selectors';
import { act, copyText, inviteLink, leaveRoom, send } from '../net/connection';
import type { RoomView } from '../net/protocol';
import { useStore } from '../store';
import { GameOver } from './GameOver';
import { MuteButton } from '../sound/MuteButton';
import { useGameSounds } from '../sound/useSounds';
import { setViewMode, useViewMode } from '../lib/viewPref';
import { sideLength } from '../lib/board';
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

/** Room code for coming back later; a click copies the invite link. */
function RoomCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="room-code"
      title={t.lobby.copyLink}
      onClick={() => {
        void copyText(inviteLink(code));
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? t.lobby.copied : (
        <>
          <span className="room-code-label">{t.board.roomCode} </span>
          <strong>{code}</strong>
        </>
      )}
    </button>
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

/** Đầu hàng: leave the game for good, after a confirmation (team games: or propose it for the team). */
function SurrenderButton({ state, selfId }: { state: PublicState; selfId: string }) {
  const [asking, setAsking] = useState(false);
  const self = state.players.find((p) => p.id === selfId)!;
  const pend = state.pending;
  // Another decision of his is waiting (owing money is fine: the creditor takes everything).
  const busy =
    (!!pend && 'player' in pend && pend.player === selfId && pend.type !== 'liquidation') ||
    (pend?.type === 'sicboBet' && (pend.host === selfId || pend.waiting.includes(selfId)));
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

/** S4 layout: board on the left, panels on the right (drawer on mobile). */
export function Game({ room }: { room: RoomView }) {
  const game = useStore((s) => s.game);
  const clock = useStore((s) => s.clock);
  const over = useStore((s) => s.gameOver);
  const [tile, setTile] = useState<number | null>(null);
  const [pick, setPick] = useState<PickMode>(null);
  const [panel, setPanel] = useState<'assets' | 'trade' | null>(null);
  /** Giao dịch opened to ask for a tile (Hỏi mua ô này). */
  const [tradeDraft, setTradeDraft] = useState<TradeDraft | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [chars, setChars] = useState(false);
  const [zoom, setZoom] = useState(1);
  useGameSounds(room.you);
  // Tài sản → +2 minutes on your clock; Giao dịch → your clock waits (server side).
  useEffect(() => {
    send('thinking', { mode: panel });
    // A Hỏi mua draft is for that one opening of Giao dịch only.
    if (panel !== 'trade') setTradeDraft(null);
  }, [panel]);
  if (!game) return null;
  const state = game.state;
  const self = me(room, state);
  const incoming = self ? offersFor(state, self.id).length : 0;
  const playing = !!self && !self.bankrupt;
  // Choosing a tile on the board: Du lịch (only while it is still this player's roll) or
  // Flash sale (an unowned tile, any time in the turn).
  const picking =
    pick !== null && !!self && isMyTurn(room, state) && !state.pending && (pick === 'flash' || state.turn.phase === 'roll');
  // An opponent's tile (not a teammate's): Hỏi mua opens Giao dịch asking for it.
  const askBuyFor = (pos: number) => {
    const ref = D.board[pos].ref;
    const owner = state.ownables[ref]?.owner;
    if (!playing || state.status !== 'playing' || !owner || owner === self!.id || teammates(state, self!.id, owner)) return undefined;
    return () => {
      setTile(null);
      setTradeDraft({ to: owner, get: { properties: [ref] } });
      setPanel('trade');
    };
  };
  const onTile = (pos: number) => {
    if (!picking) return setTile(pos);
    if (pick === 'travel') {
      if (pos === self!.position) return;
      setPick(null);
      return act({ type: 'useSkill', position: pos });
    }
    const ref = D.board[pos].ref;
    if (!ref || whyCantFlashSale(state, self!.id, ref, D) !== null) return setTile(pos);
    setPick(null);
    act({ type: 'useSkill', propertyId: ref });
  };
  return (
    <main className="game">
      <div className={`board-wrap${picking ? ' picking' : ''}`} data-coach="board" style={{ '--side': sideLength() } as CSSProperties}>
        <div className="board-scroll">
          <div className="board-scale" style={{ width: `${zoom * 100}%` }}>
            <Board state={state} room={room} onTile={onTile} />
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
      </div>
      <aside className="side">
        <div className="side-top">
          <div className="side-status">
            <RoomCode code={room.code} />
            <div className="side-clock">
              <Clock clock={clock} />
            </div>
            <TutorialButton />
            <MuteButton />
            {playing && state.status === 'playing' && <SurrenderButton state={state} selfId={self!.id} />}
            <button className="link" onClick={() => void leaveRoom()}>
              {t.lobby.leave}
            </button>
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
        {playing && <TeamSurrenderVote state={state} room={room} selfId={self!.id} />}
        {playing && <Coach state={state} room={room} scope="game" />}
        <Decision
          state={state}
          room={room}
          openAssets={() => setPanel('assets')}
          openTrade={() => setPanel('trade')}
          pick={picking ? pick : null}
          setPick={setPick}
        />
        <button className="drawer-toggle" onClick={() => setDrawer(!drawer)} aria-expanded={drawer}>
          {drawer ? t.mobile.less : t.mobile.more}
        </button>
        <div className={`drawer${drawer ? ' open' : ''}`}>
          <PlayerList state={state} room={room} />
          <Log state={state} room={room} />
          <Chat room={room} />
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
      {(state.status === 'over' || over) && <GameOver room={room} />}
    </main>
  );
}
