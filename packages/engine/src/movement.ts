import { auctionPrice, canOwn, onJailed, onLand, onPassGo, onPurchase, purchasePrice, taxAmount } from './characters';
import type { GameData, TileDef } from './data';
import { deckOfTile } from './cards';
import { activePlayers, emit, fail, getPlayer, pushFront, teammates, type Ctx } from './ctx';
import { concertTickets, shuttle } from './detours';
import { effectsFor } from './effects';
import { cardPay, gain, payTask } from './money';
import { gambleAmount, gambleRule, gambleWorst, isPick } from './sicbo';
import { trait } from './roles';
import { mortgageSplit } from './assets';
import { visitStalls } from './street';
import { recordFund, rewindBlock } from './timeRewind';
import type { LandContext, PlayerState, SicboPick, Task } from './types';

export function execMove(c: Ctx, p: PlayerState, steps: number, ctx?: LandContext): void {
  const n = c.d.board.length;
  const from = p.position;
  const due = steps >= 0 && from + steps >= n ? onPassGo(c, p) : [];
  p.position = (((from + steps) % n) + n) % n;
  emit(c, 'moved', { player: p.id, from, to: p.position, steps });
  pushFront(c, ...due, ...concertTickets(c, p, from, steps), { t: 'land', player: p.id, ctx });
}

/** "Đi đến ô X": always forward, salary when passing or reaching GO. */
export function execMoveTo(c: Ctx, p: PlayerState, position: number, ctx?: LandContext): void {
  const n = c.d.board.length;
  const from = p.position;
  const steps = (position - from + n) % n;
  const due = steps > 0 && from + steps >= n ? onPassGo(c, p) : [];
  p.position = position;
  emit(c, 'moved', { player: p.id, from, to: position, steps, direct: true });
  pushFront(c, ...due, ...concertTickets(c, p, from, steps), { t: 'land', player: p.id, ctx });
}

/**
 * On the way to Bãi giữ xe. Cảnh sát (`jail_choice`) is asked first whether he goes at all;
 * `asked`: he said yes, or he is going of his own accord (Tự thú).
 */
export function execGoToJail(c: Ctx, p: PlayerState, asked = false): void {
  if (p.inJail) return; // already there: nothing happens
  if (!asked && trait(c, p, 'jail_choice')) {
    c.s.pending = { type: 'jailChoice', player: p.id };
    emit(c, 'decisionRequired', { decision: 'jailChoice', player: p.id });
    return;
  }
  p.position = c.d.board.findIndex((t) => t.ref === 'JAIL');
  p.inJail = true;
  p.jailTurns = 0;
  p.doublesCount = 0;
  if (c.s.players[c.s.turn.current].id === p.id) c.s.turn.extraRoll = false;
  emit(c, 'jailed', { player: p.id });
  pushFront(c, ...onJailed(c, p, asked));
}

/** Cảnh sát's answer: in, or on with the turn from where he stands. */
export function chooseJail(c: Ctx, p: PlayerState, go: boolean): void {
  const pend = c.s.pending;
  if (pend?.type !== 'jailChoice' || pend.player !== p.id) fail('Nobody asked');
  c.s.pending = null;
  if (go) pushFront(c, { t: 'goToJail', player: p.id, asked: true });
  else emit(c, 'goToJailIgnored', { player: p.id, choice: true });
}

export function leaveJail(c: Ctx, p: PlayerState, how: string): void {
  p.inJail = false;
  p.jailTurns = 0;
  emit(c, 'leftJail', { player: p.id, how });
}

/** Tăng ca's stop between two rolls: only what can do him good happens (unowned land, Văn Miếu). */
function worthStopping(c: Ctx, p: PlayerState, tile: TileDef): boolean {
  const own = c.s.ownables[tile.ref];
  return tile.ref === 'PARK' || (!!own && !own.owner && canOwn(c, p, tile.ref));
}

export function execLand(c: Ctx, p: PlayerState, ctx: LandContext = {}): void {
  const tile = c.d.board[p.position];
  emit(c, 'landed', { player: p.id, position: p.position, tile: tile.ref });
  if (ctx.freeStop && !worthStopping(c, p, tile)) {
    emit(c, 'freeStop', { player: p.id, position: p.position });
    return;
  }
  if (!ctx.freeStop && shuttle(c, p)) return;
  if (!ctx.freeStop) visitStalls(c, p);
  const hook = onLand(c, p, tile);
  // Tăng ca's stop costs nothing: no fees, but Văn Miếu's bonus still counts.
  const tasks: Task[] = hook.tasks.filter((t) => !ctx.freeStop || t.t !== 'pay');

  switch (tile.type) {
    case 'corner':
      if (tile.ref === 'PARK' && c.s.config.scholarshipFund && c.s.fund > 0) {
        const amount = c.s.fund;
        c.s.fund = 0;
        p.cash += amount;
        recordFund(c, p.id, -amount);
        emit(c, 'fundCollected', { player: p.id, amount });
      } else if (tile.ref === 'GOTOJAIL') {
        if (hook.ignoreGoToJail) emit(c, 'goToJailIgnored', { player: p.id });
        else tasks.push({ t: 'goToJail', player: p.id });
      }
      break;
    case 'tax':
      tasks.push({ t: 'tax', player: p.id, ref: tile.ref });
      break;
    case 'card':
      tasks.push({ t: 'drawCard', player: p.id, deck: deckOfTile(tile.ref) });
      break;
    default: {
      // EV18-style landing fees (⏳ card payments).
      for (const e of ctx.freeStop ? [] : effectsFor(c, 'landing_fee', p)) {
        if ((e.effect.properties as string[]).includes(tile.ref)) {
          const to = e.effect.to === 'fund' ? { kind: 'fund' as const } : { kind: 'bank' as const };
          tasks.push(cardPay(c, p, to, e.effect.amount, e.source.kind === 'card' ? e.source.cardId : 'landingFee'));
        }
      }
      const own = c.s.ownables[tile.ref];
      if (!own.owner) {
        if (canOwn(c, p, tile.ref)) tasks.push({ t: 'offerBuy', player: p.id, propertyId: tile.ref });
        else tasks.push({ t: 'auction', propertyId: tile.ref });
      } else if (own.owner !== p.id) {
        tasks.push({ t: 'rent', player: p.id, propertyId: tile.ref, ctx });
      }
    }
  }
  pushFront(c, ...tasks);
}

/** A tax tile: paid at once, unless Đại Ái Tiên Tôn can still turn the turn back first. */
export function execTax(c: Ctx, p: PlayerState, ref: string): void {
  const task = payTask(p.id, { kind: 'fund' }, taxAmount(c, p, ref), 'tax', ref);
  if (task.amount > 0 && rewindBlock(c, p) === null) {
    c.s.pending = { type: 'payTax', player: p.id, task, rewind: true };
    emit(c, 'decisionRequired', { decision: 'payTax', player: p.id, amount: task.amount, tax: ref });
    return;
  }
  pushFront(c, task);
}

// ---------------------------------------------------------------- buying / auctions

export function execOfferBuy(c: Ctx, p: PlayerState, id: string): void {
  const price = purchasePrice(c, p, id);
  c.s.pending = { type: 'buy', player: p.id, propertyId: id, price };
  emit(c, 'decisionRequired', { decision: 'buy', player: p.id, propertyId: id, price });
}

export function buy(c: Ctx, p: PlayerState, bet?: SicboPick): void {
  const pend = c.s.pending;
  if (pend?.type !== 'buy' || pend.player !== p.id) fail('No purchase pending');
  let price = pend.price;
  if (bet !== undefined) {
    // Con bạc: buy on a bet, only when the losing price is affordable.
    const rule = gambleRule(c, p, 'buy', price);
    if (!rule || !isPick(bet)) fail('Cannot gamble on this purchase');
    if (p.cash < gambleWorst(rule, price)) fail('Not enough cash to cover a lost bet');
    price = gambleAmount(c, p, rule, price, bet, 'buy', pend.propertyId);
  }
  if (p.cash < price) fail('Not enough cash');
  c.s.pending = null;
  p.cash -= price;
  c.s.ownables[pend.propertyId].owner = p.id;
  emit(c, 'purchased', { player: p.id, propertyId: pend.propertyId, price });
  onPurchase(c, p.id);
}

export function declineBuy(c: Ctx, p: PlayerState): void {
  const pend = c.s.pending;
  if (pend?.type !== 'buy' || pend.player !== p.id) fail('No purchase pending');
  c.s.pending = null;
  emit(c, 'purchaseDeclined', { player: p.id, propertyId: pend.propertyId });
  pushFront(c, { t: 'auction', propertyId: pend.propertyId });
}

/** The lowest first bid for a tile: `floorRate` of its list price (rounded up to tens), at least `startBid`. */
export function auctionStartBid(d: GameData, propertyId: string): number {
  const { startBid, floorRate } = d.economy.auction;
  const floor = Math.ceil(((d.ownables[propertyId]?.price ?? 0) * (floorRate ?? 0)) / 10 - 1e-9) * 10;
  return Math.max(startBid, floor);
}

/** The lowest first bid in this auction: a forced sale has a floor of its own. */
export function auctionFloor(d: GameData, sale: { propertyId: string; floor?: number }): number {
  return sale.floor ?? auctionStartBid(d, sale.propertyId);
}

export function execAuction(c: Ctx, id: string, seller?: string, floor?: number): void {
  // Of the bank's tiles, or (Cưỡng chế) of the one who still has to own it.
  if ((c.s.ownables[id].owner ?? undefined) !== seller) return;
  const eligible = activePlayers(c)
    .filter((p) => canOwn(c, p, id) && p.id !== seller && !(seller && teammates(c, p.id, seller)))
    .map((p) => p.id);
  if (eligible.length === 0) {
    emit(c, 'auctionEnded', { propertyId: id, winner: null });
    return;
  }
  c.s.pending = { type: 'auction', propertyId: id, highBid: 0, highBidder: null, eligible, ...(seller ? { seller, floor } : {}) };
  emit(c, 'auctionStarted', { propertyId: id, eligible, startBid: auctionFloor(c.d, { propertyId: id, floor }), ...(seller ? { seller } : {}) });
}

export function bid(c: Ctx, p: PlayerState, amount: number): void {
  const pend = c.s.pending;
  if (pend?.type !== 'auction') fail('No auction running');
  if (!pend.eligible.includes(p.id) || p.bankrupt) fail('Not eligible to bid');
  // Nobody bids against himself — nor, with one shared wallet, against a teammate.
  if (pend.highBidder === p.id || (pend.highBidder && teammates(c, pend.highBidder, p.id))) {
    fail('Your side already has the highest bid');
  }
  const { minIncrement } = c.d.economy.auction;
  const min = pend.highBidder ? pend.highBid + minIncrement : auctionFloor(c.d, pend);
  if (!Number.isInteger(amount) || amount < min) fail(`Bid must be at least ${min}`);
  if (amount > p.cash) fail('Cannot bid more than your cash');
  pend.highBid = amount;
  pend.highBidder = p.id;
  emit(c, 'bid', { player: p.id, amount, propertyId: pend.propertyId });
}

export function closeAuction(c: Ctx): void {
  const pend = c.s.pending;
  if (pend?.type !== 'auction') fail('No auction running');
  c.s.pending = null;
  const winner = pend.highBidder ? getPlayer(c, pend.highBidder) : null;
  const own = c.s.ownables[pend.propertyId];
  // The seller may have left the game meanwhile: his land goes its own way.
  if ((own.owner ?? undefined) !== pend.seller || !winner || winner.bankrupt || winner.cash < pend.highBid) {
    emit(c, 'auctionEnded', { propertyId: pend.propertyId, winner: null });
    return;
  }
  // Thánh săn sale pays less than the winning bid.
  const price = auctionPrice(c, winner, pend.highBid);
  winner.cash -= price;
  if (pend.seller) {
    // Cưỡng chế: the owner gets what was really paid, after the bank's loan on a mortgaged tile.
    const debt = own.mortgaged ? mortgageSplit(c, pend.propertyId, 1).toBank : 0;
    const toSeller = Math.max(0, price - debt);
    getPlayer(c, pend.seller).cash += toSeller;
    own.mortgaged = false;
    delete own.stamps;
    own.owner = winner.id;
    emit(c, 'auctionEnded', { propertyId: pend.propertyId, winner: winner.id, price, seller: pend.seller, toSeller, ...(price !== pend.highBid ? { bid: pend.highBid } : {}) });
    return;
  }
  own.owner = winner.id;
  emit(c, 'auctionEnded', {
    propertyId: pend.propertyId,
    winner: winner.id,
    price,
    ...(price !== pend.highBid ? { bid: pend.highBid } : {}),
  });
  onPurchase(c, winner.id);
}

export function execGain(c: Ctx, p: PlayerState, amount: number, reason: string): void {
  gain(c, p, amount, reason);
}
