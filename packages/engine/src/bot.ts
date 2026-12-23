/**
 * Basic bot (GDD 7.4), shared by the simulator and, later, the server's
 * disconnect / AFK replacement. Pure: reads a state, returns one action.
 *
 * - Buys when it keeps ≥ `buyReserve` after paying.
 * - Builds a first house one tile short of a group, up to `maxHouses` per tile once it owns
 *   a full group, and on to a hotel when rich.
 * - Buys opponents' mortgaged tiles of groups it has started.
 * - Bids in auctions up to the list price (never more than its cash).
 * - Rejects trades unless they complete one of its colour groups.
 */
import { auctionFloor } from './movement';
import { forecloseBlock, forecloseFloor } from './idleLand';
import { looseTiles, marketBlock, marketChoices, marketSellers } from './market';
import { paradeCrowd, paradeStop, stallTakes } from './street';
import { drivenNow, vehicleAt, vehicleOdds, vehiclesOf } from './vehicle';
import { rewindBlock } from './timeRewind';
import { concertTicket, shuttleTo, tourGuests } from './detours';
import { boardSide, singleDieActive } from './effects';
import {
  buildError,
  mortgageBuyBlock,
  mortgageSplit,
  moveHouseBlock,
  freeBuildBlock,
  proposeBlock,
  tradePossible,
  unmortgageCost,
} from './assets';
import {
  adjustRule,
  buildCostFor,
  canOwn,
  flashSalePrice,
  postRollOptions,
  staysInJail,
  purchasePrice,
  salaryFor,
  taxAmount,
} from './characters';
import {
  activePlayers,
  type Ctx,
  getPlayer,
  sideHasBuildings,
  groupProperties,
  hotelLevel,
  opponentsOf,
  ownedBy,
  ownedBySide,
  ownsFullGroup,
  sideTiles,
  teammates,
} from './ctx';
import { dataFor, type GameData } from './data';
import { applyActionInPlace, buyoutBlock, buyoutPrice, closeBlock, closeFine, portalTargets, raiseBlock, solarBlock } from './engine';
import { loanOffer } from './loans';
import { listedRent, quoteRent } from './rent';
import { skillAvailable, skillsOf, trait, traits } from './roles';
import { gambleRule, gambleWorst, sicboStake } from './sicbo';
import type { Action, Effect, GameState, Pending, PlayerState, Trade } from './types';
import { forceBuyBlock, forceBuyPrice, forceBuyRule, nextWorksCost, worksRule } from './works';

export interface BotOptions {
  /** Cash to keep after buying at list price. */
  buyReserve: number;
  /** Cash to keep after building. */
  buildReserve: number;
  /** Stop building at this many houses per tile. */
  maxHouses: number;
  /** Past maxHouses (up to a hotel) only while this much cash is left after building. */
  richReserve: number;
  /** Cash to keep after unmortgaging. */
  unmortgageReserve: number;
  /** Same, for a tile opponents may buy once this turn ends. */
  redeemReserve: number;
  /** Cash to keep after buying an opponent's mortgaged tile. */
  mortgageBuyReserve: number;
  /** Ăn vạ is worth it from this rent upward (or when the rent exceeds cash). */
  rentDiscountFrom: number;
  /** Giải hạn is worth it when it saves at least this much. */
  eventCancelFrom: number;
  /** Tài xế Grab spends a ±1 only when it improves the landing by this much. */
  adjustMinGain: number;
  /** Cash to keep after buying a tile the character lives off (`keyTile`). */
  keyReserve: number;
}

export const BOT_DEFAULTS: BotOptions = {
  buyReserve: 200,
  buildReserve: 200,
  maxHouses: 3,
  richReserve: 1000,
  unmortgageReserve: 500,
  redeemReserve: 200,
  mortgageBuyReserve: 300,
  rentDiscountFrom: 100,
  eventCancelFrom: 60,
  adjustMinGain: 25,
  keyReserve: 50,
};

type SkillUse = Extract<Action, { type: 'useSkill' }>;

const clone = (s: GameState): GameState => JSON.parse(JSON.stringify(s));

/** Đại Ái Tiên Tôn turns a turn back when it cost at least this much. */
const REWIND_LOSS = 100;

/** A tile the character lives off is worth up to this much of its list price to the bot. */
const KEY_VALUE = 1.5;

/** Works, a claim or a better rent of the player's characters on this tile: worth stretching for. */
function keyTile(c: Ctx, p: PlayerState, id: string): boolean {
  const { kind } = c.d.ownables[id];
  return traits(c, p).some(
    (t) =>
      ['tile_works', 'forced_purchase', 'rent_bonus_properties'].includes(t.type) &&
      ((t.properties ?? []).includes(id) || (t.kinds ?? []).includes(kind)),
  );
}

/** What share of the tile's colour group the side would hold with it (0: none of the others yet). */
function groupShare(c: Ctx, p: PlayerState, id: string): number {
  const { group } = c.d.ownables[id];
  if (!group) return 0;
  const all = groupProperties(c, group);
  const others = all.filter((x) => x !== id && ownedBySide(c, x, p.id)).length;
  return others === 0 ? 0 : (others + 1) / all.length;
}

/** Cưỡng chế starts above the list price: only worth it for a tile that completes a group, or nearly. */
function forcedValue(c: Ctx, p: PlayerState, id: string): number {
  const share = groupShare(c, p, id);
  const { price } = c.d.ownables[id];
  return Math.min(share === 1 ? price * 2 : share > 0.5 ? price * 1.6 : 0, p.cash - BOT_DEFAULTS.keyReserve);
}

/** The most the bot pays for a tile at auction. */
function tileValue(c: Ctx, p: PlayerState, id: string): number {
  if (c.s.pending?.type === 'auction' && c.s.pending.seller) return forcedValue(c, p, id);
  return Math.min(c.d.ownables[id].price * (keyTile(c, p, id) ? KEY_VALUE : 1), p.cash);
}

/**
 * Who must act next: the player a pending decision belongs to, or the
 * current player. Null while a market is set up (everyone picks at once), during an auction (anyone eligible may bid; the
 * server's clock closes it), during Mở sòng (everyone bets at once) and
 * when the game is over.
 */
export function actorOf(s: GameState): string | null {
  if (s.status !== 'playing') return null;
  if (s.pending) return s.pending.type === 'auction' || s.pending.type === 'sicboBet' || s.pending.type === 'marketPick' ? null : s.pending.player;
  return s.players[s.turn.current].id;
}

/** The next action in an all-bot game (simulator). Null when the game is over. */
export function botAction(s: GameState, data?: GameData, opts: Partial<BotOptions> = {}): Action | null {
  if (s.status !== 'playing') return null;
  const d = data ?? dataFor(s.config.board);
  const offer = s.trades[0];
  if (offer) return botActionFor(s, offer.to, d, opts);
  if (s.pending?.type === 'auction') return auctionAction({ s, ev: [], d });
  if (s.pending?.type === 'sicboBet' || s.pending?.type === 'marketPick') return botActionFor(s, s.pending.waiting[0], d, opts);
  return botActionFor(s, actorOf(s)!, d, opts);
}

/**
 * What the bot playing `playerId` does now, or null if that player has
 * nothing to do (server: disconnected / AFK players). In auctions it raises
 * by the minimum step while the price is below its valuation.
 */
export function botActionFor(
  s: GameState,
  playerId: string,
  data?: GameData,
  opts: Partial<BotOptions> = {},
): Action | null {
  if (s.status !== 'playing') return null;
  const d = data ?? dataFor(s.config.board);
  const o = { ...BOT_DEFAULTS, ...opts };
  const c: Ctx = { s, ev: [], d };
  const me = getPlayer(c, playerId);
  if (me.bankrupt) return null;
  // A teammate wants the team to surrender: the bot standing in goes along.
  const votes = me.team !== undefined ? s.surrenderVotes?.[String(me.team)] : undefined;
  if (votes?.length && !votes.includes(playerId)) return { type: 'teamSurrender', player: playerId, agree: true };
  const offer = s.trades.find((t) => t.to === playerId);
  if (offer) {
    return { type: 'respondTrade', player: playerId, tradeId: offer.id, accept: botAcceptsTrade(s, playerId, offer, d) };
  }
  const pend = s.pending;
  if (pend?.type === 'auction') {
    if (!pend.eligible.includes(playerId) || pend.highBidder === playerId) return null;
    if (pend.highBidder && teammates(c, pend.highBidder, playerId)) return null;
    const { minIncrement, botStepRate } = d.economy.auction;
    const { price } = d.ownables[pend.propertyId];
    const minBid = pend.highBidder ? pend.highBid + minIncrement : auctionFloor(d, pend);
    const value = tileValue(c, me, pend.propertyId);
    if (value < minBid) return null;
    // In steps worth the wait: 10 tỷ at a time, computers took a dozen bids to agree on a price.
    const target = pend.highBidder ? Math.min(value, pend.highBid + price * botStepRate) : minBid;
    return { type: 'bid', player: playerId, amount: Math.max(minBid, Math.floor(target / minIncrement) * minIncrement) };
  }
  if (pend?.type === 'sicboBet') {
    return pend.waiting.includes(playerId) ? { type: 'placeBet', player: playerId, pick: botPick(s, playerId) } : null;
  }
  if (pend?.type === 'marketPick') {
    const pick = pend.picks.find((x) => x.chooser === playerId && !x.tile);
    if (!pick) return null;
    // What helps his own groups most; else the dearest.
    const worth = (id: string) => groupShare(c, me, id) * 10_000 + d.ownables[id].price;
    const tile = pick.options.reduce((a, b) => (worth(b) > worth(a) ? b : a));
    return { type: 'marketPick', player: playerId, seller: pick.seller, propertyId: tile };
  }
  if (actorOf(s) !== playerId) return null;
  if (pend) {
    switch (pend.type) {
      case 'buy': {
        const reserve = keyTile(c, me, pend.propertyId) ? o.keyReserve : o.buyReserve;
        if (me.cash - pend.price < reserve) return { type: 'declineBuy', player: playerId };
        // Con bạc bets when even a lost bet leaves the reserve.
        const rule = gambleRule(c, me, 'buy', pend.price);
        const bet = rule && me.cash - gambleWorst(rule, pend.price) >= o.buyReserve;
        return bet ? { type: 'buy', player: playerId, gamble: botPick(s, playerId) } : { type: 'buy', player: playerId };
      }
      case 'marketBuy':
        return { type: 'marketBuy', player: playerId, propertyId: marketWish(c, me, pend.stall) };
      case 'jailChoice':
        // Late in the game a turn in Bãi giữ xe is a turn without rent; before that, land is out there.
        return { type: 'jailChoice', player: playerId, go: unownedTiles(c) < 10 };
      case 'gamble': {
        const rule = gambleRule(c, me, pend.task.kind, pend.task.amount);
        const bet = rule && me.cash - gambleWorst(rule, pend.task.amount) >= o.buildReserve;
        return { type: 'gamble', player: playerId, pick: bet ? botPick(s, playerId) : null };
      }
      case 'postRoll':
        return postRollAction(c, me, pend, o);
      case 'chooseCard':
        return chooseCardAction(c, playerId, pend.options);
      case 'revealCard':
        return { type: 'revealCard', player: playerId };
      case 'payRent': {
        // Nghịch chuyển quang âm: turn back before paying a rent that costs a lot.
        if (pend.rewind && pend.task.amount >= REWIND_LOSS) return { type: 'useSkill', player: playerId, skill: 'rewind' };
        const worth = pend.discount && (pend.task.amount >= o.rentDiscountFrom || pend.task.amount > me.cash);
        return worth ? { type: 'useSkill', player: playerId, skill: 'rent_discount' } : { type: 'payRent', player: playerId };
      }
      case 'payTax':
        return pend.task.amount >= REWIND_LOSS
          ? { type: 'useSkill', player: playerId, skill: 'rewind' }
          : { type: 'payRent', player: playerId };
      case 'eventCancel':
        return eventCancelAction(c, playerId, pend.cardId, o);
      case 'liquidation':
        // Vay nóng beats selling houses and mortgaging (it is paid back from the next salary).
        if (loanOffer(c, playerId)) return { type: 'borrow', player: playerId };
        return { type: 'declareBankruptcy', player: playerId };
      case 'inheritMortgage': {
        const cost = unmortgageCost(c, me, pend.propertyId);
        return { type: 'resolveMortgage', player: playerId, unmortgage: me.cash - cost >= o.buildReserve };
      }
    }
  }
  return s.turn.phase === 'roll' ? beforeRoll(c, me) : endOfTurn(c, me, o);
}

// ---------------------------------------------------------------- own turn

const unownedTiles = (c: Ctx): number => Object.values(c.s.ownables).filter((x) => !x.owner).length;

function beforeRoll(c: Ctx, p: PlayerState): Action {
  if (p.inJail) {
    const unowned = unownedTiles(c);
    // Tù nhân: with the land gone, jail is where he earns.
    if (unowned < 10 && traits(c, p).some((t) => t.type === 'jail_rent_bonus' || t.type === 'jail_wage')) {
      return turnStartSkill(c, p, IN_JAIL) ?? { type: 'roll', player: p.id };
    }
    if (skillAvailable(c, p, 'free_jail_exit')) return { type: 'useSkill', player: p.id, skill: 'free_jail_exit' };
    if (p.jailCards.length > 0) return { type: 'useJailCard', player: p.id };
    if (unowned >= 10 && p.cash >= c.d.economy.jailFine + 300) return { type: 'payJailFine', player: p.id };
    return { type: 'roll', player: p.id };
  }
  if (c.s.turn.dice === null) {
    const skill = turnStartSkill(c, p);
    if (skill) return skill;
  }
  return { type: 'roll', player: p.id };
}

/** Tài or Xỉu: equal odds, so any deterministic choice will do. */
function botPick(s: GameState, playerId: string): 'tai' | 'xiu' {
  const seat = s.players.findIndex((x) => x.id === playerId);
  return (s.turn.number + seat + s.nextUid) % 2 === 0 ? 'tai' : 'xiu';
}

/** The tile of the stall the bot buys: what helps its groups most, else a cheap start of a new one when rich. */
function marketWish(c: Ctx, p: PlayerState, stall: { id: string; from: string }[]): string | null {
  let best: { id: string; worth: number } | null = null;
  for (const id of marketChoices(c, p, stall)) {
    const share = groupShare(c, p, id);
    const left = p.cash - c.d.ownables[id].price;
    if (left < (share === 1 ? BOT_DEFAULTS.keyReserve : share > 0 ? BOT_DEFAULTS.buyReserve : 600)) continue;
    const worth = share * 10_000 + c.d.ownables[id].price;
    if (!best || worth > best.worth) best = { id, worth };
  }
  return best?.id ?? null;
}

/** Skills that replace or change a roll: not from jail. */
const NOT_IN_JAIL = ['parade', 'gear_down', 'travel', 'stroll', 'sail', 'tour', 'overtime', 'self_jail', 'portal'];
const IN_JAIL = (type: string): boolean => !NOT_IN_JAIL.includes(type);

/** The first of the bot's skills that is ready and worth using at the start of the turn. */
function turnStartSkill(c: Ctx, p: PlayerState, may: (type: string) => boolean = () => true): Action | null {
  for (const { skill, slot } of skillsOf(c, p)) {
    const use = slot.skillUsed || !may(skill.type) ? null : startWith(c, p, skill);
    if (use) return { type: 'useSkill', player: p.id, skill: skill.type, ...use };
  }
  return null;
}

/** How to use this skill before rolling (target, tile…), or null when it is not worth it now. */
function startWith(c: Ctx, p: PlayerState, sk: Effect): Pick<SkillUse, 'target' | 'group' | 'propertyId' | 'position' | 'side' | 'stage'> | null {
  const opponents = opponentsOf(c, p);
  switch (sk.type) {
    case 'collect_contribution':
    // Lên sóng gây quỹ: a round of everyone's taxes and fines — on whenever it is ready.
    case 'stream_fundraiser':
      return opponents.length > 0 ? {} : null;
    case 'scholarship':
      return {};
    case 'host_sicbo':
      return opponents.length > 0 && p.cash >= sicboStake(sk, opponents.length) * opponents.length ? {} : null;
    case 'forced_loan': {
      // Giải ngân: to whoever has the longest way to the start (the debt, and the dearer rent, last longest).
      const n = c.d.board.length;
      const far = opponents.slice().sort((a, b) => (a.position || n) - (b.position || n) || b.cash - a.cash)[0];
      return far && p.cash - (sk.amount as number) >= 300 ? { target: far.id } : null;
    }
    case 'pk_live': {
      // PK trực tiếp: nothing to lose; the opponent nearest to the lead.
      const rich = opponents.slice().sort((a, b) => b.cash - a.cash)[0];
      return rich ? { target: rich.id } : null;
    }
    case 'close_tile': {
      const pick = bestClose(c, p, sk);
      return pick ? { propertyId: pick } : null;
    }
    case 'stroll': {
      const to = bestStroll(c, p, sk);
      return to === null ? null : { position: to };
    }
    case 'arrest': {
      // Bắt giữ: whoever would have had the best turns.
      const free = opponents.filter((q) => !q.inJail).map((q) => ({ q, worth: rollWorth(c, q) }));
      const pick = free.sort((a, b) => b.worth - a.worth)[0];
      return pick ? { target: pick.q.id } : null;
    }
    case 'tour': {
      const guests = tourGuests(c, p).length;
      const early = p.position > 0 && p.position <= c.d.board.length * 0.6;
      const value = salaryFor(c, p) + guests * (sk.ticket as number);
      return p.position > 0 && (early || guests > 0) && value >= rollWorth(c, p) + 60 ? {} : null;
    }
    case 'overtime':
      return {};
    case 'self_jail':
      return unownedTiles(c) < 8 || rollWorth(c, p) < -40 ? {} : null;
    case 'solar_panel': {
      const pick = bestSolar(c, p);
      return pick ? { propertyId: pick } : null;
    }
    case 'flood': {
      const side = bestFlood(c, p, sk);
      return side === null ? null : { side };
    }
    case 'promote':
      return !c.s.activeEffects.some((e) => e.effect.type === 'promote' && e.activator === p.id) &&
        ownedBy(c, p.id).some((id) => !c.s.ownables[id].mortgaged)
        ? {}
        : null;
    case 'sail': {
      const to = bestHarbour(c, p);
      return to === null ? null : { position: to };
    }
    case 'concert': {
      const pick = bestStage(c, p, sk);
      return pick ? { propertyId: pick } : null;
    }
    case 'buy_mortgaged': {
      const pick = bestMortgagedBuy(c, p, 300, { priceRate: sk.priceRate as number });
      return pick ? { propertyId: pick } : null;
    }
    case 'travel': {
      const to = bestTravel(c, p);
      return to === null ? null : { position: to };
    }
    case 'flash_sale': {
      const pick = bestUnowned(c, p, (id) => flashSalePrice(c, sk, id), undefined, sk.completesGroup === false);
      return pick ? { propertyId: c.d.board[pick.pos].ref } : null;
    }
    case 'raise_rent': {
      const pick = bestRaise(c, p);
      return pick ? { propertyId: pick } : null;
    }
    case 'buyout': {
      const pick = bestBuyout(c, p, (id) => buyoutPrice(c, sk, id));
      return pick ? { propertyId: pick } : null;
    }
    case 'foreclose': {
      const pick = bestForeclosure(c, p, sk);
      return pick ? { propertyId: pick } : null;
    }
    case 'market': {
      // Mở phiên chợ: when somebody's loose land would help her own groups and she can pay for it.
      if (marketBlock(c)) return null;
      const wanted = marketSellers(c)
        .filter((q) => q.id !== p.id && !teammates(c, q.id, p.id))
        .flatMap((q) => looseTiles(c, q.id))
        .some((id) => groupShare(c, p, id) > 0 && p.cash - c.d.ownables[id].price >= BOT_DEFAULTS.buyReserve);
      return wanted ? {} : null;
    }
    case 'parade':
      return paradeWorth(c, p, sk) >= (sk.perHead as number) * 0.8 ? {} : null;
    case 'burn_luck':
      return (p.luck ?? 0) >= 3 ? {} : null;
    case 'move_stall': {
      const to = bestCorner(c, p);
      return to === null ? null : { position: to };
    }
    case 'gear_down': {
      if (singleDieActive(c, p)) return null;
      const now = rollWorth(c, p);
      let best: { stage: number; value: number } | null = null;
      for (let stage = 0; stage < vehicleAt(c, p); stage++) {
        const value = rollWorth(c, p, stage);
        if (!best || value > best.value) best = { stage, value };
      }
      return best && best.value >= now + 40 ? { stage: best.stage } : null;
    }
    case 'portal': {
      // Mở cổng gives up the roll (and its trip round the board): only for a clearly better tile.
      const pick = bestPortal(c, p);
      return pick && pick.value >= rollWorth(c, p) + 60 ? { target: pick.target } : null;
    }
    case 'block_rent': {
      let best: { id: string; levels: number } | null = null;
      for (const opp of opponents) {
        const levels = ownedBy(c, opp.id).reduce((a, id) => a + c.s.ownables[id].level, 0);
        if (levels >= 6 && (!best || levels > best.levels)) best = { id: opp.id, levels };
      }
      return best && { target: best.id };
    }
    case 'rent_multiplier': {
      let best: { group: string; rent: number } | null = null;
      for (const [group, g] of Object.entries(c.d.groups)) {
        if (!ownsFullGroup(c, p.id, group)) continue;
        const levels = g.properties.map((id) => c.s.ownables[id].level);
        if (Math.min(...levels) < 2) continue;
        const rent = g.properties.reduce((a, id) => a + rentAtLevel(c, id), 0);
        if (!best || rent > best.rent) best = { group, rent };
      }
      return best && { group: best.group };
    }
    default:
      return null;
  }
}

/**
 * Lắp điện mặt trời: the tile that earns the most, counting what a full group can still grow
 * to. On an opponent's the share also costs them, so it goes first.
 */
function bestSolar(c: Ctx, p: PlayerState): string | null {
  let best: { id: string; worth: number } | null = null;
  for (const [id, own] of Object.entries(c.s.ownables)) {
    if (!own.owner || solarBlock(c, id) !== null) continue;
    const def = c.d.ownables[id];
    const grows = def.group && def.rent && ownsFullGroup(c, own.owner, def.group) ? def.rent.h3 / 2 : 0;
    const worth = Math.max(listedRent(c, own.owner, id, {}, 7), grows) * (ownedBySide(c, id, p.id) ? 1 : 1.3);
    if (!best || worth > best.worth) best = { id, worth };
  }
  return best && best.worth >= 120 ? best.id : null;
}

/** Cưỡng chế: the stamped tile that does the most for his own groups, when he can pay for it. */
function bestForeclosure(c: Ctx, p: PlayerState, sk: Effect): string | null {
  let best: { id: string; worth: number } | null = null;
  for (const id of Object.keys(c.s.ownables)) {
    if (!c.s.ownables[id].stamps || forecloseBlock(c, p, id) !== null || forcedValue(c, p, id) < forecloseFloor(c, sk, id)) continue;
    const worth = groupShare(c, p, id) * 10_000 + c.d.ownables[id].price;
    if (!best || worth > best.worth) best = { id, worth };
  }
  return best?.id ?? null;
}

/** Đi bão: what it brings on average: so much a head, rent on his side's land, less the salaries it hands out. */
function paradeWorth(c: Ctx, p: PlayerState, sk: Effect): number {
  let sum = 0;
  for (let die = 1; die <= 6; die++) {
    const to = paradeStop(c, p.position, die);
    const { ref } = c.d.board[to];
    const rents = ownedBySide(c, ref, p.id);
    for (const q of paradeCrowd(c, p, die)) {
      sum += (sk.perHead as number) + (rents ? quoteRent(c, q, ref, {}, 7).amount : 0) - (to === 0 ? 20 : 0);
    }
  }
  return sum / 6;
}

/** Dọn hàng: where the most guests are about to stop, when clearly more than where the stall stands. */
function bestCorner(c: Ctx, p: PlayerState): number | null {
  const t = traits(c, p).find((x) => x.type === 'tea_stall');
  if (!t || !p.stall) return null;
  const n = c.d.board.length;
  const reach = t.reach as number;
  const crowd = opponentsOf(c, p).filter((q) => !q.inJail);
  const ahead = Array.from({ length: n }, (_, d) => stopChance(d, 1));
  const guests = (pos: number) =>
    crowd.reduce((sum, q) => {
      for (let d = -reach; d <= reach; d++) sum += ahead[(pos + d - q.position + 2 * n) % n];
      return sum;
    }, 0);
  const takes = (pos: number, chairs: number) => Math.min(t.maxGuests as number, guests(pos)) * stallTakes(t, chairs);
  let best = { pos: -1, value: 0 };
  for (let pos = 0; pos < n; pos++) {
    if (pos === p.stall.position) continue;
    const value = takes(pos, 0);
    if (value > best.value) best = { pos, value };
  }
  return best.value >= takes(p.stall.position, p.stall.shut ? 0 : p.stall.chairs) + 12 ? best.pos : null;
}

/** Chance to stop exactly `ahead` tiles on within the next `rolls` rolls of two dice (one roll a turn). */
function stopChance(ahead: number, rolls: number): number {
  let at = [1];
  let chance = 0;
  for (let r = 0; r < rolls; r++) {
    const next = new Array<number>(at.length + 12).fill(0);
    at.forEach((x, d) => {
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) next[d + a + b] += x / 36;
    });
    at = next;
    chance += at[ahead] ?? 0;
  }
  return chance;
}

/** Dâng nước: the side of the board where he is about to save the most on rent, and to earn the most on his own tiles. */
function bestFlood(c: Ctx, p: PlayerState, sk: Effect): number | null {
  const n = c.d.board.length;
  const turns = sk.turns as number;
  const sides = [0, 0, 0, 0];
  for (const [id, own] of Object.entries(c.s.ownables)) {
    if (!own.owner || own.mortgaged) continue;
    const { position } = c.d.ownables[id];
    const visit = (q: PlayerState) => (q.inJail ? 0 : stopChance((position - q.position + n) % n, turns));
    const worth = ownedBySide(c, id, p.id)
      ? ((sk.ownBonus as number | undefined) ?? 0) * opponentsOf(c, p).reduce((a, q) => a + visit(q), 0)
      : (sk.rate as number) * visit(p);
    if (worth) sides[boardSide(c.d, position)] += worth * listedRent(c, own.owner, id, {}, 7);
  }
  const best = sides.indexOf(Math.max(...sides));
  return sides[best] >= 40 ? best : null;
}

/** Lập biên bản: the opponents' tile with the most to lose: the fine, and the rent his side may be about to pay there. */
function bestClose(c: Ctx, p: PlayerState, sk: Effect): string | null {
  const n = c.d.board.length;
  const crowd = c.s.players.filter((q) => !q.bankrupt && !q.inJail);
  let best: { id: string; worth: number } | null = null;
  for (const [id, own] of Object.entries(c.s.ownables)) {
    if (closeBlock(c, p, id) !== null) continue;
    const { position } = c.d.ownables[id];
    const visits = crowd.reduce((a, q) => a + (ownedBySide(c, id, q.id) ? 0 : stopChance((position - q.position + n) % n, 1) * (q.id === p.id ? 1 : 0.3)), 0);
    const worth = closeFine(c, sk, id) + visits * listedRent(c, own.owner!, id, {}, 7);
    if (!best || worth > best.worth) best = { id, worth };
  }
  return best?.id ?? null;
}

/** Đi xích lô: a tile a few steps ahead clearly better than an ordinary roll. */
function bestStroll(c: Ctx, p: PlayerState, sk: Effect): number | null {
  const n = c.d.board.length;
  let best: { pos: number; value: number } | null = null;
  for (let step = 1; step <= (sk.maxSteps as number); step++) {
    const fare = step * (sk.farePerStep as number);
    if (p.cash - fare < BOT_DEFAULTS.buyReserve) break;
    const pos = (p.position + step) % n;
    const value = landingValue(c, p, pos, 7) - fare;
    if (!best || value > best.value) best = { pos, value };
  }
  return best && best.value >= rollWorth(c, p) + 40 ? best.pos : null;
}

/** Ra khơi: the station worth more than an ordinary roll; an unowned one he can pay for above all. */
function bestHarbour(c: Ctx, p: PlayerState): number | null {
  let best: { pos: number; value: number } | null = null;
  c.d.board.forEach((tile, pos) => {
    if (tile.type !== 'transport' || pos === p.position) return;
    const free = !c.s.ownables[tile.ref].owner && p.cash - purchasePrice(c, p, tile.ref) >= BOT_DEFAULTS.keyReserve;
    const value = landingValue(c, p, pos, 7) + (free ? 150 : 0);
    if (!best || value > best.value) best = { pos, value };
  });
  const pick = best as { pos: number; value: number } | null;
  return pick && pick.value >= rollWorth(c, p) + 60 ? pick.pos : null;
}

/** Chance that two dice show at least `n`. */
const atLeast = (n: number): number => {
  let hits = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= n) hits += 1;
  return hits / 36;
};

/** Mở concert: the tile that sells the most tickets over the opponents' next rolls. */
function bestStage(c: Ctx, p: PlayerState, sk: Effect): string | null {
  const n = c.d.board.length;
  const crowd = opponentsOf(c, p).filter((q) => !q.inJail);
  let best: { id: string; people: number; worth: number } | null = null;
  for (const id of sideTiles(c, p.id)) {
    const own = c.s.ownables[id];
    if (own.mortgaged) continue;
    const pos = c.d.ownables[id].position;
    const people = crowd.reduce((sum, q) => sum + atLeast((pos - q.position + n) % n || n), 0);
    const worth = people * concertTicket(c, sk, getPlayer(c, own.owner!), id);
    if (!best || worth > best.worth) best = { id, people, worth };
  }
  return best && best.people >= 0.5 ? best.id : null;
}

/**
 * Du lịch: go and buy the unowned tile that does the most for the bot's colour groups
 * (completing one first), when it can pay and keep its reserve. Otherwise just roll.
 */
function bestTravel(c: Ctx, p: PlayerState): number | null {
  return bestUnowned(c, p, (id) => c.d.ownables[id].price, p.position)?.pos ?? null;
}

/**
 * The unowned tile (by board index) that does the most for the bot's colour groups at
 * `priceOf`, when it keeps its reserve; null below a useful score.
 */
function bestUnowned(
  c: Ctx,
  p: PlayerState,
  priceOf: (id: string) => number,
  skipPos?: number,
  noCompleting = false,
): { pos: number; score: number } | null {
  let best: { pos: number; score: number } | null = null;
  c.d.board.forEach((tile, pos) => {
    const id = tile.ref;
    if (!id || pos === skipPos || !c.s.ownables[id] || c.s.ownables[id].owner || !canOwn(c, p, id)) return;
    const def = c.d.ownables[id];
    if (p.cash - priceOf(id) < BOT_DEFAULTS.buyReserve) return;
    let score = 0;
    if (def.group) {
      const group = groupProperties(c, def.group);
      const held = group.filter((g) => ownedBySide(c, g, p.id)).length;
      if (held === 0 || (noCompleting && held === group.length - 1)) return;
      score = held === group.length - 1 ? 1000 + def.price : held * 100 + def.price / 10;
    } else {
      const kind = def.kind;
      const held = ownedBy(c, p.id).filter((x) => c.d.ownables[x].kind === kind).length;
      if (keyTile(c, p, id)) score = 400;
      if (held === 0 && score === 0) return;
      score += held * 80;
    }
    if (!best || score > best.score) best = { pos, score };
  });
  const pick = best as { pos: number; score: number } | null;
  // Flash sale that may not complete a group: any tile joining a group already started.
  return pick && pick.score >= (noCompleting ? 100 : 200) ? pick : null;
}

/** Thiếu gia Vin: the lone opponent tile that does the most for his groups (completion first). */
function bestBuyout(c: Ctx, p: PlayerState, priceOf: (id: string) => number): string | null {
  let best: { id: string; score: number } | null = null;
  for (const id of Object.keys(c.s.ownables)) {
    if (buyoutBlock(c, p, id) !== null || p.cash - priceOf(id) < 300) continue;
    const def = c.d.ownables[id];
    let score: number;
    if (def.group) {
      const group = groupProperties(c, def.group);
      const held = group.filter((g) => ownedBySide(c, g, p.id)).length;
      if (held === 0) continue;
      score = held === group.length - 1 ? 1000 + def.price : held * 100;
    } else {
      const held = ownedBy(c, p.id).filter((x) => c.d.ownables[x].kind === def.kind).length;
      if (held === 0) continue;
      score = held * 80;
    }
    if (!best || score > best.score) best = { id, score };
  }
  // Paying 150%+ for a tile only pays off when it nearly completes a set (or completes one,
  // where allowed): a bot that bought every lone tile lost 6–13 points in Đội games.
  return best && best.score >= 200 ? best.id : null;
}

/** Chủ trọ: raise the tile that already earns the most. */
function bestRaise(c: Ctx, p: PlayerState): string | null {
  let best: { id: string; rent: number } | null = null;
  for (const id of ownedBy(c, p.id)) {
    const def = c.d.ownables[id];
    if (c.s.ownables[id].mortgaged || raiseBlock(c, p, id) !== null) continue;
    const full = def.group ? ownsFullGroup(c, p.id, def.group) : false;
    const rent = rentAtLevel(c, id) * (full && c.s.ownables[id].level === 0 ? 2 : 1);
    if (!best || rent > best.rent) best = { id, rent };
  }
  return best && best.rent >= 20 ? best.id : null;
}

/** Thầy phong thủy: the house move that raises rent the most (at least `minGain`). */
function bestHouseMove(c: Ctx, p: PlayerState, minGain: number): { from: string; to: string } | null {
  const mine = sideTiles(c, p.id).filter((id) => c.d.ownables[id].kind === 'property');
  let best: { from: string; to: string; gain: number } | null = null;
  for (const from of mine) {
    if (c.s.ownables[from].level === 0) continue;
    for (const to of mine) {
      if (moveHouseBlock(c, p, from, to) !== null) continue;
      const before = rentAtLevel(c, from) + rentAtLevel(c, to);
      c.s.ownables[from].level -= 1;
      c.s.ownables[to].level += 1;
      const after = rentAtLevel(c, from) + rentAtLevel(c, to);
      c.s.ownables[from].level += 1;
      c.s.ownables[to].level -= 1;
      const gain = after - before;
      if (gain >= minGain && (!best || gain > best.gain)) best = { from, to, gain };
    }
  }
  return best;
}

/**
 * Bác sĩ lạ: the best opponent to swap with — the tile he reaches (no salary on a swap)
 * plus what the opponent pays landing on his old tile (rent to his side).
 */
function bestPortal(c: Ctx, p: PlayerState): { target: string; value: number } | null {
  const salary = salaryFor(c, p);
  let best: { target: string; value: number } | null = null;
  for (const q of portalTargets(c, p)) {
    // landingValue counts the salary for a tile behind us; a swap never pays it.
    let value = landingValue(c, p, q.position, 7) - (q.position < p.position ? salary : 0);
    const ref = c.d.board[p.position].ref;
    const own = c.s.ownables[ref];
    if (own?.owner && ownedBySide(c, ref, p.id)) value += quoteRent(c, q, ref, {}, 7).amount;
    if (!best || value > best.value) best = { target: q.id, value };
  }
  return best;
}

/** Average worth of an ordinary roll's landing (his own dice, salary included); `vehicle`: with that one. */
function rollWorth(c: Ctx, p: PlayerState, vehicle = drivenNow(c, p)): number {
  const n = c.d.board.length;
  let total = 0;
  if (vehicle >= 0) {
    for (const [steps, chance] of vehicleOdds(vehiclesOf(c, p)[vehicle])) total += chance * landingValue(c, p, (p.position + steps) % n, steps);
    return total;
  }
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) total += landingValue(c, p, (p.position + a + b) % n, a + b);
  }
  return total / 36;
}

/**
 * The opponents' mortgaged tile most worth buying, group completion first: at F0's price
 * (`skill`) any tile, at the list price only one of a group the side has started.
 */
function bestMortgagedBuy(c: Ctx, p: PlayerState, reserve: number, skill?: { priceRate: number }): string | null {
  let best: { id: string; score: number } | null = null;
  const rate = skill?.priceRate ?? c.d.economy.mortgageSale?.priceRate ?? 1;
  for (const [id, own] of Object.entries(c.s.ownables)) {
    if (!own.mortgaged || mortgageBuyBlock(c, p, id, skill) !== null) continue;
    const def = c.d.ownables[id];
    if (p.cash - mortgageSplit(c, id, rate).price < reserve) continue;
    const group = def.group ? groupProperties(c, def.group) : [];
    const mine = group.filter((g) => ownedBySide(c, g, p.id)).length;
    if (!skill && mine === 0) continue;
    let score = def.price;
    if (def.group) score += mine * 400 + (mine === group.length - 1 ? 1000 : 0);
    if (!best || score > best.score) best = { id, score };
  }
  return best?.id ?? null;
}

function rentAtLevel(c: Ctx, id: string): number {
  const def = c.d.ownables[id];
  const lvl = c.s.ownables[id].level;
  if (!def.rent) return 0;
  if (lvl === 0) return def.rent.base;
  if (lvl === hotelLevel(c)) return def.rent.hotel;
  return def.rent[`h${lvl}` as 'h1'];
}

function endOfTurn(c: Ctx, p: PlayerState, o: BotOptions): Action {
  // Nghịch chuyển quang âm: undo a turn that cost a lot (a big rent, a tax) and roll again.
  if (p.turnStart && rewindBlock(c, p) === null && p.turnStart.cash - p.cash >= REWIND_LOSS) {
    return { type: 'useSkill', player: p.id, skill: 'rewind' };
  }
  // Mở cổng after the roll: a free second landing, worth it for a clearly good swap.
  if (skillAvailable(c, p, 'portal') && !p.inJail) {
    const pick = bestPortal(c, p);
    if (pick && pick.value >= 120) return { type: 'useSkill', player: p.id, skill: 'portal', target: pick.target };
  }
  // Unmortgage what opponents could buy after this turn first, then what completes a group,
  // then the cheapest.
  const grace = c.d.economy.mortgageSale?.graceTurns ?? Infinity;
  const expiring = (id: string) => (c.s.ownables[id].redeem?.turns ?? 0) + 1 >= grace;
  const mortgaged = ownedBy(c, p.id)
    .filter((id) => c.s.ownables[id].mortgaged)
    .sort((a, b) => {
      const e = Number(expiring(b)) - Number(expiring(a));
      if (e) return e;
      const ga = c.d.ownables[a].group;
      const gb = c.d.ownables[b].group;
      const fa = ga && ownsFullGroup(c, p.id, ga) ? 0 : 1;
      const fb = gb && ownsFullGroup(c, p.id, gb) ? 0 : 1;
      return fa - fb || c.d.ownables[a].price - c.d.ownables[b].price;
    });
  for (const id of mortgaged) {
    const keep = expiring(id) ? o.redeemReserve : o.unmortgageReserve;
    if (p.cash - unmortgageCost(c, p, id) >= keep) return { type: 'unmortgage', player: p.id, propertyId: id };
  }
  // Ép mua lại, then works: what the character lives off comes before houses.
  for (const id of Object.keys(c.s.ownables)) {
    const rule = forceBuyRule(c, p, id);
    if (rule && forceBuyBlock(c, p, id) === null && p.cash - forceBuyPrice(c, rule, id) >= o.buyReserve) {
      return { type: 'forceBuy', player: p.id, propertyId: id };
    }
  }
  for (const id of sideTiles(c, p.id)) {
    if (c.d.ownables[id].kind === 'property' || !worksRule(c, p.id, id) || buildError(c, p, id) !== null) continue;
    if (p.cash - nextWorksCost(c, p, id)! >= o.buildReserve) return { type: 'build', player: p.id, propertyId: id };
  }
  const bargain = bestMortgagedBuy(c, p, o.mortgageBuyReserve);
  if (bargain) return { type: 'buyMortgaged', player: p.id, propertyId: bargain };
  // One offer at a time, and at most one per partner each turn: an unanswered or refused
  // offer must not be sent again and again (the server asks bots in seat order).
  const swap = c.s.trades.some((t) => t.from === p.id) ? null : findSwap(c, p);
  if (swap && swap.type === 'proposeTrade' && !(c.s.turn.offeredTo ?? []).includes(swap.to) && !proposeBlock(c, p.id, swap.to)) return swap;
  // Build evenly, most valuable group first, up to maxHouses.
  const byPrice = (ids: string[]) =>
    ids.filter((id) => c.d.ownables[id].kind === 'property').sort((a, b) => c.d.ownables[b].price - c.d.ownables[a].price);
  const candidates = byPrice(ownedBy(c, p.id));
  // Thầy phong thủy: move a house where it earns more.
  if (skillAvailable(c, p, 'move_house')) {
    const mv = bestHouseMove(c, p, 30);
    if (mv) return { type: 'useSkill', player: p.id, skill: 'move_house', from: mv.from, propertyId: mv.to };
  }
  // Thợ xây: the free house goes on the priciest tile of his side that may take one.
  if (skillAvailable(c, p, 'free_build')) {
    for (const id of byPrice(sideTiles(c, p.id))) {
      if (c.s.ownables[id].level < o.maxHouses && freeBuildBlock(c, p, id) === null) {
        return { type: 'useSkill', player: p.id, skill: 'free_build', propertyId: id };
      }
    }
  }
  for (const id of candidates) {
    const level = c.s.ownables[id].level;
    // Up to maxHouses with a small reserve; with money to spare, on to a hotel — which puts
    // its houses back in the bank (a bot holding at 3 houses everywhere starves the stock).
    const reserve = level >= o.maxHouses ? o.richReserve : o.buildReserve;
    if (p.cash - buildCostFor(c, p, id) < reserve) continue;
    if (buildError(c, p, id) === null) return { type: 'build', player: p.id, propertyId: id };
  }
  return { type: 'endTurn', player: p.id };
}

// ---------------------------------------------------------------- auctions

/**
 * English-auction shortcut: the bidder with the highest valuation bids just
 * above the runner-up's valuation, so an auction takes 1–2 actions.
 */
function auctionAction(c: Ctx): Action {
  const pend = c.s.pending;
  if (pend?.type !== 'auction') return { type: 'closeAuction' };
  const { minIncrement } = c.d.economy.auction;
  const startBid = auctionFloor(c.d, pend);
  const value = (p: PlayerState) => tileValue(c, p, pend.propertyId);
  const bidders = c.s.players.filter((p) => pend.eligible.includes(p.id) && !p.bankrupt);
  const minBid = pend.highBidder ? pend.highBid + minIncrement : startBid;
  const challengers = bidders.filter((p) => p.id !== pend.highBidder && value(p) >= minBid);
  if (challengers.length === 0) return { type: 'closeAuction' };
  const top = challengers.reduce((a, b) => (value(b) > value(a) ? b : a));
  const others = bidders.filter((p) => p.id !== top.id).map(value);
  const runnerUp = Math.max(0, ...others);
  const target = Math.min(value(top), Math.max(minBid, runnerUp + minIncrement));
  const amount = Math.max(minBid, Math.floor(target / minIncrement) * minIncrement);
  return { type: 'bid', player: top.id, amount };
}

// ---------------------------------------------------------------- Tài xế Grab

/** Rough value of stopping on `pos` (positive = good). */
export function landingValue(c: Ctx, p: PlayerState, pos: number, diceSum: number): number {
  const n = c.d.board.length;
  let v = p.position + ((pos - p.position + n) % n) >= n && pos !== p.position ? salaryFor(c, p) : 0;
  // Next to Tiếp viên hàng không's airport he plays the airport instead.
  const tile = c.d.board[shuttleTo(c, p, pos)?.to ?? pos];
  switch (tile.type) {
    case 'property':
    case 'transport':
    case 'utility': {
      const own = c.s.ownables[tile.ref];
      if (!own.owner) {
        const price = purchasePrice(c, p, tile.ref);
        const key = keyTile(c, p, tile.ref);
        if (canOwn(c, p, tile.ref) && p.cash - price >= (key ? BOT_DEFAULTS.keyReserve : BOT_DEFAULTS.buyReserve)) {
          v += Math.round(price * (key ? 0.6 : 0.3));
        }
      } else if (own.owner !== p.id) {
        v -= quoteRent(c, p, tile.ref, {}, diceSum).amount;
      }
      break;
    }
    case 'tax':
      v -= taxAmount(c, p, tile.ref);
      break;
    case 'corner':
      if (tile.ref === 'GOTOJAIL' && !trait(c, p, 'ignore_go_to_jail_tile') && !trait(c, p, 'jail_choice')) v -= 100;
      if (tile.ref === 'PARK' && c.s.config.scholarshipFund) v += c.s.fund;
      break;
    default:
      v -= 10;
  }
  return v;
}

function postRollAction(
  c: Ctx,
  p: PlayerState,
  roll: Extract<Pending, { type: 'postRoll' }>,
  o: BotOptions,
): Action {
  const { dice, extra = 0 } = roll;
  const sum = dice.reduce((a, b) => a + b, 0) + extra;
  const n = c.d.board.length;
  if (staysInJail(c, p, roll)) {
    return skillAvailable(c, p, 'reroll') && p.cash < 200
      ? { type: 'useSkill', player: p.id, skill: 'reroll' }
      : { type: 'confirmRoll', player: p.id };
  }
  const rule = adjustRule(c, p);
  const may = postRollOptions(c, p, roll);
  const deltas = rule && may.adjust ? [0, ...rule.directions] : [0];
  const stay = landingValue(c, p, (p.position + sum + n) % n, sum);
  if (may.thirdDie) {
    // Bay nhanh: when the tiles beyond are better on average than the one ahead.
    let beyond = 0;
    for (let k = 1; k <= 6; k++) beyond += landingValue(c, p, (p.position + sum + k) % n, sum + k) / 6;
    if (beyond >= stay + o.adjustMinGain) return { type: 'useSkill', player: p.id, skill: 'third_die' };
  }
  let best = { delta: 0, value: stay };
  for (const delta of deltas) {
    if (delta === 0) continue;
    const value = landingValue(c, p, (p.position + sum + delta + n) % n, sum) - rule!.cost;
    if (value - stay >= o.adjustMinGain && value > best.value) best = { delta, value };
  }
  if (best.value <= -200 && skillAvailable(c, p, 'reroll')) return { type: 'useSkill', player: p.id, skill: 'reroll' };
  if (best.delta !== 0) return { type: 'adjustStep', player: p.id, delta: best.delta };
  return { type: 'confirmRoll', player: p.id };
}

// ---------------------------------------------------------------- Nghiện Tarot

function outcomeValue(s: GameState, playerId: string): number {
  const p = s.players.find((x) => x.id === playerId)!;
  return p.cash - (p.inJail ? 100 : 0) - (p.bankrupt ? 10_000 : 0);
}

/** Try each card on a throwaway copy and keep the better one. */
function chooseCardAction(c: Ctx, playerId: string, options: string[]): Action {
  let best = { card: options[0], value: -Infinity };
  for (const card of options) {
    const sim = clone(c.s);
    applyActionInPlace(sim, { type: 'chooseCard', player: playerId, cardId: card }, c.d);
    const value = outcomeValue(sim, playerId);
    if (value > best.value) best = { card, value };
  }
  return { type: 'chooseCard', player: playerId, cardId: best.card };
}

function eventCancelAction(c: Ctx, playerId: string, cardId: string, o: BotOptions): Action {
  const p = getPlayer(c, playerId);
  const card = c.d.cards[cardId];
  const useIt: Action = { type: 'useSkill', player: playerId, skill: 'cancel_event_for_self' };
  let saved: number;
  if (card.kind === 'duration') {
    // Only the build freeze clearly hurts a bot that is about to build.
    const canBuild = Object.keys(c.d.groups).some(
      (g) => ownsFullGroup(c, p.id, g) && groupProperties(c, g).some((id) => c.s.ownables[id].level < o.maxHouses),
    );
    saved = card.effect.type === 'build_freeze' && canBuild ? o.eventCancelFrom : 0;
  } else {
    const use = clone(c.s);
    applyActionInPlace(use, useIt, c.d);
    const decline = clone(c.s);
    applyActionInPlace(decline, { type: 'declineSkill', player: playerId }, c.d);
    saved = outcomeValue(use, playerId) - outcomeValue(decline, playerId);
  }
  return saved >= o.eventCancelFrom ? useIt : { type: 'declineSkill', player: playerId };
}

// ---------------------------------------------------------------- trades

/** Tiles of `group` not held by `playerId`'s side (teammates' tiles count as held). */
function missing(c: Ctx, playerId: string, group: string): string[] {
  return groupProperties(c, group).filter((id) => !ownedBySide(c, id, playerId));
}

function tradable(c: Ctx, group: string, giver: string): boolean {
  return !sideHasBuildings(c, group, giver);
}

/** A trade worth proposing: a swap that completes a group for both sides, or buying the last tiles of one. */
export interface TradeSuggestion {
  kind: 'swap' | 'buy';
  /** Who to send it to (in team games: the member holding the tiles). */
  to: string;
  offer: { properties: string[]; cash: number };
  request: { properties: string[] };
  /** The group it completes for the player (and, for a swap, the one it completes for the partner). */
  group: string;
  partnerGroup?: string;
}

/** The other side holds every tile `p` lacks in group `g`, all tradable: who (else null). */
function holderOfMissing(c: Ctx, p: PlayerState, g: string): { need: string[]; q: PlayerState } | null {
  const need = missing(c, p.id, g);
  if (need.length === 0 || need.length === groupProperties(c, g).length) return null;
  // One other side holds them all (in team games: any of its members).
  const qId = c.s.ownables[need[0]].owner;
  if (!qId || !tradable(c, g, qId) || need.some((id) => !ownedBySide(c, id, qId) || c.s.ownables[id].mortgaged || !canOwn(c, p, id))) return null;
  return { need, q: getPlayer(c, qId) };
}

/** Every swap that completes a colour group for both sides (GDD 7.4). */
function swapCandidates(c: Ctx, p: PlayerState): TradeSuggestion[] {
  const out: TradeSuggestion[] = [];
  const groups = Object.keys(c.d.groups);
  for (const g of groups) {
    const hold = holderOfMissing(c, p, g);
    if (!hold) continue;
    const { need, q } = hold;
    for (const h of groups) {
      if (h === g || !tradable(c, h, p.id)) continue;
      const give = missing(c, q.id, h);
      if (give.length === 0 || give.length === groupProperties(c, h).length) continue;
      if (!give.every((id) => ownedBySide(c, id, p.id) && !c.s.ownables[id].mortgaged && canOwn(c, q, id))) continue;
      out.push({ kind: 'swap', to: q.id, offer: { properties: give, cash: 0 }, request: { properties: need }, group: g, partnerGroup: h });
    }
  }
  return out;
}

/**
 * Propose a swap that completes a group for both sides — the only kind of
 * offer another bot accepts (GDD 7.4), so bot games still form monopolies.
 */
function findSwap(c: Ctx, p: PlayerState): Action | null {
  const s = swapCandidates(c, p)[0];
  return s ? { type: 'proposeTrade', player: p.id, to: s.to, offer: { properties: s.offer.properties }, request: { properties: s.request.properties } } : null;
}

/** What a buy suggestion offers for tiles: 1.5× their list price, rounded up to tens. */
export const SUGGEST_BUY_RATE = 1.5;

/**
 * Trades worth proposing for `playerId` (the Gợi ý button): swaps that complete a group
 * for both sides first, then offers to buy the last tiles of a group for cash he has.
 */
export function tradeSuggestions(s: GameState | PublicLikeTrade, playerId: string, data?: GameData, limit = 5): TradeSuggestion[] {
  const d = data ?? dataFor(s.config.board);
  const c: Ctx = { s: s as GameState, ev: [], d };
  const p = getPlayer(c, playerId);
  if (p.bankrupt || s.status !== 'playing') return [];
  const swaps = swapCandidates(c, p);
  const buys: TradeSuggestion[] = [];
  for (const g of Object.keys(d.groups)) {
    const hold = holderOfMissing(c, p, g);
    if (!hold) continue;
    const list = hold.need.reduce((a, id) => a + d.ownables[id].price, 0);
    const cash = Math.ceil((list * SUGGEST_BUY_RATE) / 10 - 1e-9) * 10;
    if (cash > p.cash) continue;
    buys.push({ kind: 'buy', to: hold.q.id, offer: { properties: [], cash }, request: { properties: hold.need }, group: g });
  }
  return [...swaps, ...buys].slice(0, limit);
}

type PublicLikeTrade = Pick<GameState, 'players' | 'ownables' | 'config' | 'status'>;

/**
 * GDD 7.4: accept only if the trade completes one of the bot's colour groups (in team
 * games: its team's — teammates' tiles count together).
 */
export function botAcceptsTrade(s: GameState, playerId: string, trade: Trade, data?: GameData): boolean {
  const d = data ?? dataFor(s.config.board);
  const c: Ctx = { s, ev: [], d };
  if (trade.to !== playerId || !tradePossible(c, trade)) return false;
  const side = Object.keys(c.s.ownables).filter((id) => ownedBySide(c, id, playerId));
  const after = new Set([...side.filter((id) => !trade.request.properties.includes(id)), ...trade.offer.properties]);
  return Object.entries(d.groups).some(
    ([g, def]) => !ownsFullGroup(c, playerId, g) && def.properties.every((id) => after.has(id)),
  );
}

