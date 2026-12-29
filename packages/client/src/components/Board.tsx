import { Component, lazy, memo, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { landRush, landRushOn, listedRentOf, sideOfTile, stallOf, type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { cardName, describeCard, money, t, worksName } from '../i18n/vi';
import { groupColor, sideLength, tileCell } from '../lib/board';
import { nameSize } from '../lib/tileFit';
import { colorOf, currentPlayer, forSale, hotelLevel, nameOf, ownerColorOf } from '../lib/selectors';
import type { TileChoice } from '../lib/tilePick';
import type { RoomView } from '../net/protocol';
import { Print } from '../art/Print';
import type { PrintName } from '../art/prints';
import { SIGN, tileSigns } from '../lib/tileEffects';
import { useSettled, useStore } from '../store';
import { CardBack, Flag, Hotel, House, TeaStall, TileIcon, Works } from '../art/icons';
import { artFor } from '../art/tileArt';
import { ActiveEffects, anyActive } from './ActiveEffects';
import { Dice } from './Dice';
import { Pieces2D } from './Pieces2D';
import { useViewMode } from '../lib/viewPref';
import { hasWebGL } from '../three/webgl';

/** three.js comes with the 3D layer only: the 2D board never downloads it. */
const Board3D = lazy(() => import('../three/Board3D').then((m) => ({ default: m.Board3D })));
import { BigMoment, Celebration } from './Celebration';
import { FxLayer } from './FxLayer';
import { ArrestBanner, CardDraw, DiceResult, LandRushBanner, MoneyFloaters, PairBanner, PullFx, SicboResult, SkillBanner, useMoneyChanges } from './BoardFx';

interface Props {
  state: PublicState;
  room: RoomView;
  onTile: (pos: number) => void;
  /** A tile is being chosen for a skill: the ones that will do, and the one chosen so far. */
  choices?: Map<number, TileChoice>;
  chosen?: number;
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
  /** What ⏳ cards and skills in force multiply its rent by, when they do. */
  rent?: number;
  /** Bóc phốt: no rent here. */
  blocked?: boolean;
  closed?: boolean;
  /** Tăng giá phòng: how many times. */
  raises?: number;
  /** Cán bộ thuế: red stamps on idle land. */
  stamps?: number;
  /** A tea stall stands here: whose, how it does, and her colour. */
  stall?: string;
  stallColor?: string;
  stallChairs?: number;
  stallOpen?: boolean;
  /** Sốt đất: what its rent is multiplied by. */
  rush?: number;
  /** A player row was clicked: whose piece stands here, and its colour. */
  spot?: string;
  spotColor?: string;
  /** Đủ bộ just now: the group glows gold. */
  glow?: boolean;
  /** While a tile is being chosen: this one will do, will not, or is the chosen one. */
  pick?: 'on' | 'off' | 'chosen';
  pickTag?: string;
  /** Houses stand on the 3D layer instead. */
  bare: boolean;
}

const MAX_SIGNS = 3;

/** What the tile would cost or bring; the unit goes where the tile is too narrow for it. */
function PickTag({ tag }: { tag: string }) {
  if (tag.length > 5 && !/\d/.test(tag)) {
    return (
      <span className="tile-pick-tag">
        <span className="pick-unit">{tag}</span>
        <span className="pick-short">✓</span>
      </span>
    );
  }
  const unit = ` ${D.economy.currency}`;
  const bare = tag.endsWith(unit) ? tag.slice(0, -unit.length) : tag;
  return (
    <span className="tile-pick-tag">
      {bare}
      {bare !== tag && <span className="pick-unit">{unit}</span>}
    </span>
  );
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
  // What matters most first: a tile has room for a few.
  const signs = (
    [
      x.closed && [SIGN.closed, t.tile.closedSign],
      x.blocked && [SIGN.blocked, t.tile.blockedSign],
      x.rent !== undefined && [x.rent > 1 ? SIGN.up : SIGN.down, t.tile.rentSign(x.rent)],
      x.ticket !== undefined && ['mic', t.tile.concertSign(money(x.ticket))],
      x.solar && ['sun', t.tile.solarSign(x.solar)],
      (x.rush ?? 1) > 1 && ['flame', t.tile.landRushOn(x.rush!)],
      !!x.raises && ['key', t.tile.raisedSign(x.raises)],
    ] as (false | undefined | '' | [PrintName, string])[]
  )
    .filter((s): s is [PrintName, string] => !!s)
    .slice(0, MAX_SIGNS);
  const size = nameSize({ name: tile.name, wide: side === 'left' || side === 'right', band: !!def?.group, price: !!def });
  return (
    <button
      data-pos={x.pos}
      className={`tile tile-${side} tile-${tile.type}${x.owner ? ' tile-owned' : ''}${x.spot ? ' tile-spotlight' : ''}${
        x.flooded ? ' tile-flooded' : ''
      }${x.glow ? ' tile-glow' : ''}${def && !x.owner ? ' tile-priced' : ''}${x.pick ? ` tile-pick-${x.pick}` : ''}`}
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
      aria-disabled={x.pick === 'off' || undefined}
      aria-pressed={x.pick && x.pick !== 'off' ? x.pick === 'chosen' : undefined}
      aria-label={x.pickTag && `${tile.name}, ${x.pickTag}`}
    >
      {x.pickTag && <PickTag tag={x.pickTag} />}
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
      {(signs.length > 0 || !!x.stamps || x.stall) && (
        <span className="tile-signs">
          {!!x.stamps && (
            <span className="tile-stamp" title={t.tile.stampSign(x.stamps)} aria-label={t.tile.stampSign(x.stamps)}>
              {x.stamps}
            </span>
          )}
          {x.stall && (
            <span className="tile-stall" title={x.stall} aria-label={x.stall}>
              <TeaStall color={x.stallColor} chairs={x.stallChairs} open={x.stallOpen} />
            </span>
          )}
          {signs.map(([icon, title]) => (
            <span key={icon} title={title}>
              <Print name={icon} size="1em" />
            </span>
          ))}
        </span>
      )}
    </button>
  );
});

/** "Quán trà đá của An: …" for the sign and the tile's card. */
export function stallSaid(state: PublicState, room: RoomView, host: string): string {
  const stall = stallOf(state, host, D);
  return stall ? t.tile.stall(nameOf(room, host), money(stall.takes), stall.seats, stall.reach) : '';
}

/** S4 — the tiles around the centre panel (40, 48 or 56). */
export function Board({ state, room, onTile, choices, chosen }: Props) {
  const area = chosen === undefined ? undefined : choices?.get(chosen)?.area;
  // The same function for the tiles whatever the screen around them does.
  const latest = useRef(onTile);
  latest.current = onTile;
  const [tapped, setTapped] = useState<number | null>(null);
  const open = useCallback((pos: number) => {
    setTapped(pos);
    latest.current(pos);
  }, []);
  const floods = state.activeEffects.filter((e) => e.effect.type === 'flood').map((e) => e.effect.side as number);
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
  const glow = useStore((s) => s.glow);
  const glowing = glow && glow.until > Date.now() ? glow.group : null;
  return (
    <div
      className={`board board-${D.id}${threeD ? ' board-3d-on' : ' board-2d'}`}
      style={{ '--side': sideLength() } as CSSProperties}
      role="grid"
      aria-label={t.appTitle}
    >
      {D.board.map((tile) => {
        const own = state.ownables[tile.ref];
        const choice = choices?.get(tile.position);
        const host = state.players.find((p) => p.stall?.position === tile.position && !p.bankrupt);
        const here = spotted?.position === tile.position ? spotted : undefined;
        return (
          <Tile
            key={tile.position}
            pos={tile.position}
            board={D.id}
            onOpen={open}
            bare={threeD}
            pick={choices && (!choice ? 'off' : chosen === tile.position || (area && area === choice.area) ? 'chosen' : 'on')}
            pickTag={choice?.tag}
            owner={own?.owner ? nameOf(room, own.owner) : undefined}
            color={own?.owner ? ownerColorOf(room, state, own.owner) : undefined}
            mortgaged={own?.mortgaged}
            sale={forSale(state, tile.ref)}
            level={own?.level}
            works={own?.works}
            solar={own?.solar && nameOf(room, own.solar)}
            {...tileSigns(state, tile.ref)}
            rush={own?.owner && !own.mortgaged ? landRushOn(state, tile.ref, D) : undefined}
            flooded={floods.length > 0 && floods.includes(sideOfTile(D, tile.position))}
            stall={host && stallSaid(state, room, host.id)}
            stallColor={host && colorOf(room, host.id)}
            stallChairs={host?.stall?.chairs}
            stallOpen={host ? (stallOf(state, host.id, D)?.seats ?? 0) > 0 : undefined}
            spot={here && nameOf(room, here.id)}
            spotColor={here && colorOf(room, here.id)}
            glow={!!glowing && D.ownables[tile.ref]?.group === glowing}
          />
        );
      })}
      <Center state={state} room={room} />
      {use3d ? (
        <ThreeGuard onFail={onFail}>
          <Suspense fallback={<Pieces2D state={state} room={room} />}>
            <Board3D state={state} room={room} onActive={onActive} onFail={onFail} />
          </Suspense>
        </ThreeGuard>
      ) : (
        <Pieces2D state={state} room={room} />
      )}
      <FxLayer room={room} />
      <TileLine state={state} room={room} tapped={tapped} />
      <Celebration state={state} room={room} />
      <BigMoment state={state} room={room} />
      <CardDraw state={state} room={room} />
      <ArrestBanner room={room} />
      <DiceResult room={room} />
      <SicboResult room={room} />
      <LandRushBanner />
      <PairBanner room={room} />
      <PullFx room={room} />
      <SkillBanner room={room} />
      <MoneyFloaters state={state} room={room} />
    </div>
  );
}

/**
 * Phones: one big line in the middle of the board naming the tile just reached or tapped,
 * its price or owner and rent (the tiles there are too small to read).
 */
function TileLine({ state, room, tapped }: { state: PublicState; room: RoomView; tapped: number | null }) {
  const mover = currentPlayer(state);
  const landed = useSettled(mover ? mover.position : null);
  const [pos, setPos] = useState<number | null>(null);
  useEffect(() => setPos(landed), [landed]);
  useEffect(() => {
    if (tapped !== null) setPos(tapped);
  }, [tapped]);
  if (pos === null) return null;
  const tile = D.board[pos];
  if (!tile) return null;
  const def = D.ownables[tile.ref];
  const own = state.ownables[tile.ref];
  let text = t.tileLine.plain(tile.name);
  if (def && own) {
    if (!own.owner) text = t.tileLine.free(tile.name, money(def.price));
    else if (own.mortgaged) text = t.tileLine.mortgaged(tile.name, nameOf(room, own.owner));
    else {
      const rent = listedRentOf(state, tile.ref, D);
      const shown = def.kind === 'utility' ? t.tileLine.perPoint(money(rent)) : money(rent);
      text = own.owner === room.you ? t.tileLine.mine(tile.name, shown) : t.tileLine.owned(tile.name, nameOf(room, own.owner), shown);
    }
  }
  return (
    <div className="tile-line" aria-live="polite" style={def?.group ? ({ '--band': groupColor(def.group) } as CSSProperties) : undefined}>
      {text}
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
