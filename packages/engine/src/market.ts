/**
 * Bà trùm chợ's Mở phiên chợ (`market`): everybody with loose land has to sell one tile of it to
 * the market at its list price, and the next player of another side in turn order picks which.
 * Then the players buy, whoever sold the dearest tile first: one tile that was not their side's,
 * at its list price, or none. What nobody wants goes back to the bank, unsold.
 *
 * Loose land: a tile of a colour group its side does not hold whole and has not built on. A
 * mortgaged one is sold like the others: the bank takes its loan back first.
 */
import { mortgageSplit } from './assets';
import { canOwn } from './characters';
import { activePlayers, emit, fail, getPlayer, groupProperties, ownedBy, ownsFullGroup, playersFrom, sideHasBuildings, syncTeamCash, teammates, type Ctx } from './ctx';
import { gain } from './money';
import { trait } from './roles';
import type { Pending, PlayerState } from './types';

type Picking = Extract<Pending, { type: 'marketPick' }>;

export function looseTiles(c: Ctx, playerId: string): string[] {
  return ownedBy(c, playerId).filter((id) => {
    const { group } = c.d.ownables[id];
    return !!group && groupProperties(c, group).length > 1 && !ownsFullGroup(c, playerId, group) && !sideHasBuildings(c, group, playerId);
  });
}

/** Players who would have to sell a tile now. */
export function marketSellers(c: Ctx): PlayerState[] {
  return activePlayers(c).filter((p) => looseTiles(c, p.id).length > 0);
}

/** A market needs sellers from two sides. */
export function marketBlock(c: Ctx): 'sellers' | null {
  const [first, ...rest] = marketSellers(c);
  return first && rest.some((q) => !teammates(c, first.id, q.id)) ? null : 'sellers';
}

export function openMarket(c: Ctx, host: PlayerState): void {
  const picks: Picking['picks'] = marketSellers(c).map((p) => ({
    seller: p.id,
    chooser: playersFrom(c, p.id).find((q) => q.id !== p.id && !teammates(c, p.id, q.id))!.id,
    options: looseTiles(c, p.id),
    tile: null,
  }));
  c.s.pending = { type: 'marketPick', host: host.id, picks, waiting: [...new Set(picks.map((x) => x.chooser))] };
  emit(c, 'marketOpened', { host: host.id, sellers: picks.map((x) => x.seller) });
  for (const id of c.s.pending.waiting) emit(c, 'decisionRequired', { decision: 'marketPick', player: id, host: host.id });
}

export function pickForMarket(c: Ctx, p: PlayerState, seller: string, id: string): void {
  const pend = c.s.pending;
  if (pend?.type !== 'marketPick') fail('No market is being set up');
  const pick = pend.picks.find((x) => x.seller === seller && x.chooser === p.id && !x.tile);
  if (!pick || !pick.options.includes(id)) fail('Not yours to choose');
  pick.tile = id;
  emit(c, 'marketPicked', { player: p.id, seller, propertyId: id });
  settlePicks(c);
}

/**
 * Whoever left the game sells and picks nothing any more; once everybody has picked, the tiles
 * are sold. Called after every action too: a player may surrender in the middle of it.
 */
export function settlePicks(c: Ctx): void {
  const pend = c.s.pending;
  if (pend?.type !== 'marketPick') return;
  const inGame = (id: string) => !getPlayer(c, id).bankrupt;
  pend.picks = pend.picks.filter((x) => inGame(x.seller));
  for (const x of pend.picks) if (!x.tile && !inGame(x.chooser)) x.tile = dearest(c, x.options);
  pend.waiting = pend.waiting.filter((id) => pend.picks.some((x) => x.chooser === id && !x.tile));
  if (pend.waiting.length > 0) return;
  const sold = pend.picks.map((x) => ({ id: x.tile!, from: x.seller })).sort((a, b) => c.d.ownables[b.id].price - c.d.ownables[a.id].price);
  for (const { id, from } of sold) {
    const { price, toBank, toOwner } = mortgageSplit(c, id, 1);
    const own = c.s.ownables[id];
    const paid = own.mortgaged ? toOwner : price;
    getPlayer(c, from).cash += paid;
    own.owner = null;
    own.mortgaged = false;
    emit(c, 'marketSold', { player: from, propertyId: id, price: paid, ...(paid === price ? {} : { toBank }) });
  }
  const sellers = [...new Set(sold.map((x) => x.from))];
  const others = playersFrom(c, pend.host).map((p) => p.id).filter((id) => !sellers.includes(id));
  c.s.pending = null;
  syncTeamCash(c);
  nextBuyer(c, pend.host, sold, [...sellers, ...others]);
}

function dearest(c: Ctx, ids: string[]): string {
  return ids.reduce((a, b) => (c.d.ownables[b].price > c.d.ownables[a].price ? b : a));
}

/** Time is up: the dearest tile goes to the market wherever nobody chose. */
export function timeoutPicks(c: Ctx): void {
  const pend = c.s.pending;
  if (pend?.type !== 'marketPick') return;
  for (const x of pend.picks) {
    if (x.tile) continue;
    x.tile = dearest(c, x.options);
    emit(c, 'marketPicked', { player: x.chooser, seller: x.seller, propertyId: x.tile, auto: true });
  }
  settlePicks(c);
}

/** What this player may buy from the stall: not his own side's, and only what he can pay for. */
export function marketChoices(c: Ctx, p: PlayerState, stall: { id: string; from: string }[]): string[] {
  return stall
    .filter((x) => x.from !== p.id && !teammates(c, x.from, p.id) && canOwn(c, p, x.id) && p.cash >= c.d.ownables[x.id].price)
    .map((x) => x.id);
}

/** The next in line who can buy something decides; with nobody left the market closes. */
function nextBuyer(c: Ctx, host: string, stall: { id: string; from: string }[], line: string[]): void {
  const at = line.findIndex((id) => {
    const p = getPlayer(c, id);
    return !p.bankrupt && marketChoices(c, p, stall).length > 0;
  });
  if (at < 0) {
    emit(c, 'marketClosed', { host, unsold: stall.map((x) => x.id) });
    return;
  }
  c.s.pending = { type: 'marketBuy', host, player: line[at], stall, line: line.slice(at + 1) };
  emit(c, 'decisionRequired', { decision: 'marketBuy', player: line[at], host });
}

/** `id` null: he wants none of it. */
export function buyAtMarket(c: Ctx, p: PlayerState, id: string | null): void {
  const pend = c.s.pending;
  if (pend?.type !== 'marketBuy' || pend.player !== p.id) fail('Not your turn at the market');
  if (id !== null && !marketChoices(c, p, pend.stall).includes(id)) fail('Not for sale to you');
  c.s.pending = null;
  let { stall } = pend;
  if (id === null) emit(c, 'marketPassed', { player: p.id });
  else {
    const { price } = c.d.ownables[id];
    p.cash -= price;
    c.s.ownables[id].owner = p.id;
    emit(c, 'marketBought', { player: p.id, propertyId: id, price, from: stall.find((x) => x.id === id)!.from });
    stall = stall.filter((x) => x.id !== id);
    const host = getPlayer(c, pend.host);
    const fee = trait(c, host, 'stall_fee');
    if (fee) gain(c, host, fee.amount as number, 'stallFee');
  }
  // The next in line may share his wallet.
  syncTeamCash(c);
  nextBuyer(c, pend.host, stall, pend.line);
}

/** Tiles nobody may trade away just now: any that may still go to the market (a trade could complete a group meanwhile), or the colour group of one under the hammer. */
export function tiedUp(c: Ctx, id: string): boolean {
  const pend = c.s.pending;
  if (pend?.type === 'marketPick') return pend.picks.some((x) => x.options.includes(id));
  if (pend?.type !== 'auction' || !pend.seller) return false;
  const { group } = c.d.ownables[pend.propertyId];
  return pend.propertyId === id || (!!group && c.d.ownables[id].group === group);
}

