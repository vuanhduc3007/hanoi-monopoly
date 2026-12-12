import type { CSSProperties } from 'react';
import { landRush, type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { cardName, describeCard, money, t } from '../i18n/vi';
import { groupColor, hasLongWord, sideLength, tileCell } from '../lib/board';
import { colorOf, currentPlayer, forSale, hotelLevel, nameOf, ownerColorOf } from '../lib/selectors';
import type { RoomView } from '../net/protocol';
import { useStore } from '../store';
import { CardBack, Flag, Hotel, House, TileIcon } from '../art/icons';
import { artFor } from '../art/tileArt';
import { ActiveEffects } from './ActiveEffects';
import { Dice } from './Dice';
import { Pieces2D } from './Pieces2D';
import { useViewMode } from '../lib/viewPref';
import { hasWebGL } from '../three/webgl';
import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';
import { lazy, Suspense } from 'react';

/** three.js comes with the 3D layer only: the 2D board never downloads it. */
const Board3D = lazy(() => import('../three/Board3D').then((m) => ({ default: m.Board3D })));
import { Celebration } from './Celebration';
import { ArrestBanner, CardDraw, DiceResult, LandRushBanner, MoneyFloaters, SicboResult, useMoneyChanges } from './BoardFx';

interface Props {
  state: PublicState;
  room: RoomView;
  onTile: (pos: number) => void;
}

/**
 * A 3D layer that breaks (its file gone after a new release, an error in the scene) leaves the
 * 2D board in its place. Without this the whole game screen went blank.
 */
class ThreeGuard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** S4 — the tiles around the centre panel (40, 48 or 56). */
const SPOTLIGHT_MS = 3000;

/** The player whose row was just clicked, for SPOTLIGHT_MS. */
function useSpotlight(): string | null {
  const spot = useStore((s) => s.spotlight);
  const [, tick] = useState(0);
  const live = spot && Date.now() - spot.at < SPOTLIGHT_MS;
  useEffect(() => {
    if (!spot) return;
    const id = setTimeout(() => tick((n) => n + 1), Math.max(0, spot.at + SPOTLIGHT_MS - Date.now()));
    return () => clearTimeout(id);
  }, [spot]);
  return live ? spot.player : null;
}

export function Board({ state, room, onTile }: Props) {
  const current = currentPlayer(state).id;
  const spotId = useSpotlight();
  const spotted = spotId ? state.players.find((p) => p.id === spotId && !p.bankrupt) : undefined;
  const [threeD, setThreeD] = useState(false);
  const onActive = useCallback((on: boolean) => setThreeD(on), []);
  // 2D or 3D is the player's choice; 2D also when this device has no working WebGL.
  const view = useViewMode();
  const [noWebGL, setNoWebGL] = useState(false);
  const onFail = useCallback(() => setNoWebGL(true), []);
  // No WebGL at all: 2D straight away, without downloading the 3D layer.
  const use3d = view === '3d' && !noWebGL && hasWebGL();
  useMoneyChanges(state);
  return (
    <div
      className={`board board-${D.id}${threeD ? ' board-3d-on' : ' board-2d'}`}
      style={{ '--side': sideLength() } as CSSProperties}
      role="grid"
      aria-label={t.appTitle}
    >
      {D.board.map((tile) => {
        const { row, col, side } = tileCell(tile.position);
        const own = state.ownables[tile.ref];
        const def = D.ownables[tile.ref];
        const hotel = own && own.level === hotelLevel(state);
        return (
          <button
            key={tile.position}
            data-pos={tile.position}
            className={`tile tile-${side} tile-${tile.type}${own?.owner ? ' tile-owned' : ''}${
              spotted?.position === tile.position ? ' tile-spotlight' : ''
            }`}
            style={
              {
                gridRow: row + 1,
                gridColumn: col + 1,
                ...(own?.owner ? { '--owner': ownerColorOf(room, state, own.owner) } : {}),
                ...(spotted?.position === tile.position ? { '--spot': colorOf(room, spotted.id) } : {}),
              } as CSSProperties
            }
            onClick={() => onTile(tile.position)}
            title={tile.name}
          >
            {def?.group && <span className="tile-band" style={{ background: groupColor(def.group) }} />}
            {artFor(tile.ref) && (
              <span className="tile-art">
                <TileIcon kind={artFor(tile.ref)!} />
              </span>
            )}
            <span className={`tile-name${hasLongWord(tile.name) ? ' long' : ''}`}>{tile.name}</span>
            {spotted?.position === tile.position && (
              <span className="tile-spot-label" key={spotted.id}>
                {t.board.here(nameOf(room, spotted.id))}
              </span>
            )}
            {def && !own?.owner && <span className="tile-price">{money(def.price)}</span>}
            {own?.owner && (
              <span
                className={`tile-owner${own.mortgaged ? ' mortgaged' : ''}`}
                title={
                  !own.mortgaged
                    ? nameOf(room, own.owner)
                    : forSale(state, tile.ref)
                      ? t.tile.ownerForSale(nameOf(room, own.owner))
                      : t.tile.ownerMortgaged(nameOf(room, own.owner))
                }
              >
                <Flag color={ownerColorOf(room, state, own.owner)} mortgaged={own.mortgaged} />
              </span>
            )}
            {forSale(state, tile.ref) && <span className="tile-sale">{t.tile.saleSign}</span>}
            {own && own.level > 0 && (
              <span className="tile-buildings" aria-label={hotel ? t.tile.hotel : t.tile.house(own.level)}>
                {hotel ? (
                  <Hotel color={ownerColorOf(room, state, own.owner!)} />
                ) : (
                  Array.from({ length: own.level }, (_, i) => <House key={i} color={ownerColorOf(room, state, own.owner!)} />)
                )}
              </span>
            )}
          </button>
        );
      })}
      <Center state={state} room={room} />
      {use3d ? (
        <ThreeGuard onFail={onFail}>
          <Suspense fallback={null}>
            <Board3D state={state} room={room} onActive={onActive} onFail={onFail} />
          </Suspense>
        </ThreeGuard>
      ) : (
        <Pieces2D state={state} room={room} />
      )}
      <Celebration state={state} room={room} />
      <CardDraw state={state} room={room} />
      <ArrestBanner room={room} />
      <DiceResult room={room} />
      <SicboResult room={room} />
      <LandRushBanner />
      <MoneyFloaters state={state} room={room} />
    </div>
  );
}

/** Chế độ Nhanh: time left, and the other way the game ends. */
function QuickCountdown({ endsAt, teams }: { endsAt: number | null; teams: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (endsAt === null) return null;
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, '0');
  return (
    <div className={`quick-countdown${left <= 300 ? ' quick-low' : ''}`}>
      ⏳ {t.board.quickLeft(`${mm}:${ss}`)}
      <div className="muted">{t.board.quickEnd(D.config.quickMode.endWhenBankrupt, teams)}</div>
    </div>
  );
}

function Center({ state, room }: { state: PublicState; room: RoomView }) {
  const lastCard = useStore((s) => s.lastCard);
  const current = currentPlayer(state);
  const rush = landRush(state, D);
  return (
    <div className="board-center">
      <div className="center-title">{t.appTitle}</div>
      <div className="center-row">
        <div className="fund">
          <div className="label">{t.board.fund}</div>
          <div className="fund-amount">{state.config.scholarshipFund ? money(state.fund) : t.board.fundOff}</div>
        </div>
        <Dice dice={state.turn.dice} />
      </div>
      <div className="center-turn">
        {t.board.round(state.turn.round)} · {t.board.turnOf(nameOf(room, current.id))}
      </div>
      {rush && (
        <div className={`land-rush-line${rush.factor > 1 ? ' on' : ''}`}>
          🔥 {rush.factor > 1 ? t.board.landRush(rush.factor, rush.next) : t.board.landRushSoon(rush.next)}
        </div>
      )}
      {state.config.mode === 'quick' && (
        <QuickCountdown endsAt={room.quickEndsAt ?? null} teams={state.players.some((p) => p.team !== undefined && p.team !== null)} />
      )}
      {lastCard && (
        <div key={lastCard.at} className={`card-flip deck-${D.cards[lastCard.cardId]?.deck}`}>
          <CardBack deck={D.cards[lastCard.cardId].deck} size={34} />
          <div className="card-name">{cardName(lastCard.cardId)}</div>
          <div className="card-text">{describeCard(lastCard.cardId)}</div>
          <div className="card-who">{nameOf(room, lastCard.player)}</div>
        </div>
      )}
      <div className="effects">
        <div className="label">{t.board.active}</div>
        {state.activeEffects.length === 0 && <div className="muted">{t.board.noEffects}</div>}
        <ActiveEffects state={state} room={room} />
      </div>
      <div className="decks muted">
        {t.board.decks}: {t.board.deckNames.chance} {state.deckSizes.chance} · {t.board.deckNames.community}{' '}
        {state.deckSizes.community} · {t.board.deckNames.event} {state.deckSizes.event}
      </div>
    </div>
  );
}
