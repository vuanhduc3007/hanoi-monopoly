import { Component, lazy, memo, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { landRush, landRushOn, sideOfTile, type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { cardName, describeCard, money, t, worksName } from '../i18n/vi';
import { groupColor, sideLength, tileCell } from '../lib/board';
import { nameSize } from '../lib/tileFit';
import { colorOf, currentPlayer, forSale, hotelLevel, nameOf, ownerColorOf } from '../lib/selectors';
import type { RoomView } from '../net/protocol';
import { useStore } from '../store';
import { CardBack, Flag, Hotel, House, TileIcon, Works } from '../art/icons';
import { artFor } from '../art/tileArt';
import { ActiveEffects, anyActive } from './ActiveEffects';
import { Dice } from './Dice';
import { Pieces2D } from './Pieces2D';
import { useViewMode } from '../lib/viewPref';
import { hasWebGL } from '../three/webgl';

/** three.js comes with the 3D layer only: the 2D board never downloads it. */
const Board3D = lazy(() => import('../three/Board3D').then((m) => ({ default: m.Board3D })));
import { Celebration } from './Celebration';
import { ArrestBanner, CardDraw, DiceResult, LandRushBanner, MoneyFloaters, PairBanner, PullFx, SicboResult, useMoneyChanges } from './BoardFx';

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

interface TileProps {
  pos: number;
  /** Which board: the same index is another tile on another one. */
  board: string;
  onOpen: (pos: number) => void;
  owner?: string;
  color?: string;
  mortgaged?: boolean;
  sale?: boolean;
  level?: number;
  works?: number;
  /** The name of the player whose solar panel stands here. */
  solar?: string;
  /** A concert's ticket. */
  ticket?: number;
  flooded?: boolean;
  /** Sốt đất: what its rent is multiplied by. */
  rush?: number;
  /** A player row was clicked: whose piece stands here, and its colour. */
  spot?: string;
  spotColor?: string;
  /** Houses stand on the 3D layer instead. */
  bare: boolean;
}

/**
 * One tile. Plain values only, so an update redraws the tiles it changes and not all 40 to 56
 * (every message of a full board used to redraw some 1500 elements).
 */
const Tile = memo(function Tile(x: TileProps) {
  const tile = D.board[x.pos];
  const def = D.ownables[tile.ref];
  const { row, col, side } = tileCell(x.pos);
  const hotel = x.level === hotelLevel();
  const art = artFor(tile.ref);
  const size = nameSize({ name: tile.name, wide: side === 'left' || side === 'right', band: !!def?.group, price: !!def });
  return (
    <button
      data-pos={x.pos}
      className={`tile tile-${side} tile-${tile.type}${x.owner ? ' tile-owned' : ''}${x.spot ? ' tile-spotlight' : ''}${
        x.flooded ? ' tile-flooded' : ''
      }${def && !x.owner ? ' tile-priced' : ''}`}
      style={
        {
          gridRow: row + 1,
          gridColumn: col + 1,
          ...(x.owner ? { '--owner': x.color } : {}),
          ...(x.spot ? { '--spot': x.spotColor } : {}),
        } as CSSProperties
      }
      onClick={() => x.onOpen(x.pos)}
      title={tile.name}
    >
      {def?.group && <span className="tile-band" style={{ background: groupColor(def.group) }} />}
      {art && (
        <span className="tile-art">
          <TileIcon kind={art} />
        </span>
      )}
      <span className="tile-name" style={{ '--k': size } as CSSProperties}>
        {tile.name}
      </span>
      {x.spot && <span className="tile-spot-label">{t.board.here(x.spot)}</span>}
      {def && !x.owner && <span className="tile-price">{money(def.price)}</span>}
      {x.owner && (
        <span
          className={`tile-owner${x.mortgaged ? ' mortgaged' : ''}`}
          title={!x.mortgaged ? x.owner : x.sale ? t.tile.ownerForSale(x.owner) : t.tile.ownerMortgaged(x.owner)}
        >
          <Flag color={x.color!} mortgaged={x.mortgaged} />
        </span>
      )}
      {x.sale && <span className="tile-sale">{t.tile.saleSign}</span>}
      {!!x.level && !x.bare && (
        <span className="tile-buildings" aria-label={hotel ? t.tile.hotel : t.tile.house(x.level)}>
          {hotel ? <Hotel color={x.color!} /> : Array.from({ length: x.level }, (_, i) => <House key={i} color={x.color!} />)}
        </span>
      )}
      {!!x.works && (
        <span className="tile-works" title={worksName(tile.ref, x.works)} aria-label={worksName(tile.ref, x.works)}>
          <Works kind={art ?? ''} level={x.works} color={x.color} />
        </span>
      )}
      {(x.solar || x.ticket !== undefined || (x.rush ?? 1) > 1) && (
        <span className="tile-signs">
          {(x.rush ?? 1) > 1 && <span title={t.tile.landRushOn(x.rush!)}>🔥</span>}
          {x.solar && <span title={t.tile.solarSign(x.solar)}>☀️</span>}
          {x.ticket !== undefined && <span title={t.tile.concertSign(money(x.ticket))}>🎤</span>}
        </span>
      )}
    </button>
  );
});

/** S4 — the tiles around the centre panel (40, 48 or 56). */
export function Board({ state, room, onTile }: Props) {
  // The same function for the tiles whatever the screen around them does.
  const latest = useRef(onTile);
  latest.current = onTile;
  const open = useCallback((pos: number) => latest.current(pos), []);
  const floods = state.activeEffects.filter((e) => e.effect.type === 'flood').map((e) => e.effect.side as number);
  const concerts = state.activeEffects.filter((e) => e.effect.type === 'concert');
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
        const own = state.ownables[tile.ref];
        const here = spotted?.position === tile.position ? spotted : undefined;
        return (
          <Tile
            key={tile.position}
            pos={tile.position}
            board={D.id}
            onOpen={open}
            bare={threeD}
            owner={own?.owner ? nameOf(room, own.owner) : undefined}
            color={own?.owner ? ownerColorOf(room, state, own.owner) : undefined}
            mortgaged={own?.mortgaged}
            sale={forSale(state, tile.ref)}
            level={own?.level}
            works={own?.works}
            solar={own?.solar && nameOf(room, own.solar)}
            ticket={concerts.find((e) => e.effect.propertyId === tile.ref)?.effect.ticket as number | undefined}
            rush={own?.owner && !own.mortgaged ? landRushOn(state, tile.ref, D) : undefined}
            flooded={floods.length > 0 && floods.includes(sideOfTile(D, tile.position))}
            spot={here && nameOf(room, here.id)}
            spotColor={here && colorOf(room, here.id)}
          />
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
      <PairBanner room={room} />
      <PullFx room={room} />
      <MoneyFloaters state={state} room={room} />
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
        {!anyActive(state) && <div className="muted">{t.board.noEffects}</div>}
        <ActiveEffects state={state} room={room} />
      </div>
      <div className="decks muted">
        {t.board.decks}: {t.board.deckNames.chance} {state.deckSizes.chance} · {t.board.deckNames.community}{' '}
        {state.deckSizes.community} · {t.board.deckNames.event} {state.deckSizes.event}
      </div>
    </div>
  );
}
