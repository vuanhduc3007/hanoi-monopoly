/**
 * Tutorial for new players: short tips that show up as the situations they
 * explain come up in a real game (first purchase, first rent, a full colour
 * group, low cash…). Pure — the Coach component renders the first tip that
 * applies and has not been seen yet; the texts live in i18n/vi.ts.
 */
import type { GameEvent, PlayerState, PublicState } from '@hanoi-monopoly/engine';
import { auctionFloor, charactersOf, idleTaxOf, landRush, mortgageOffer, salaryOf, speculationOf, whyCantBuild } from '@hanoi-monopoly/engine';
import { D } from './gameData';
import { forSale, hotelLevel, offersFor, ownedBySide, sideTiles, unmortgageCost } from './selectors';

/** Where a tip is shown: the side panel during play, or inside an open panel. */
export type TipScope = 'game' | 'assets' | 'trade';

export type TipParams = Record<string, string | number | boolean>;

export interface TipCtx {
  state: PublicState;
  self: PlayerState;
  myTurn: boolean;
  /** Game events so far (newest last). */
  events: GameEvent[];
  name: (id: string | null | undefined) => string;
}

export interface Tip {
  id: string;
  scope: TipScope;
  /** `data-coach` key(s) of the buttons to highlight, space-separated. */
  target?: string;
  /** Null when the tip does not apply now; otherwise the values its text needs. */
  when: (c: TipCtx) => TipParams | null;
}

const yes: TipParams = {};

function pendingMine(c: TipCtx, type: string) {
  const p = c.state.pending;
  return p && p.type === type && 'player' in p && p.player === c.self.id ? p : null;
}

const isTeam = (c: TipCtx) => c.self.team !== undefined && c.self.team !== null;

/** Sốt đất is explained this many rounds ahead, while there is still time to prepare. */
const LAND_RUSH_NOTICE = 3;

/** Nothing for the player to answer right now, during their own turn. */
function freeTurn(c: TipCtx): boolean {
  return c.myTurn && !c.state.pending;
}

/** Per colour group: its tiles and the ones my side holds (teammates count). */
function groupsOf(c: TipCtx) {
  return Object.entries(D.groups).map(([g, def]) => ({
    g,
    ids: def.properties,
    mine: def.properties.filter((id) => ownedBySide(c.state, id, c.self.id)),
  }));
}

/** In priority order: things to answer right now first, then general advice. */
export const TIPS: Tip[] = [
  // ------------------------------------------------ answer now
  {
    id: 'liquidation',
    scope: 'game',
    target: 'assets',
    when: (c) => {
      const p = pendingMine(c, 'liquidation');
      return p && p.type === 'liquidation' ? { amount: p.task.amount, cash: c.self.cash } : null;
    },
  },
  {
    id: 'buy',
    scope: 'game',
    target: 'buy',
    when: (c) => {
      const p = pendingMine(c, 'buy');
      if (!p || p.type !== 'buy') return null;
      return { tile: p.propertyId, price: p.price, afford: c.self.cash >= p.price, land: D.ownables[p.propertyId].kind === 'property' };
    },
  },
  {
    id: 'auction',
    scope: 'game',
    target: 'auction',
    when: (c) => {
      const p = c.state.pending;
      return p?.type === 'auction' && p.eligible.includes(c.self.id) ? { tile: p.propertyId, ...(p.seller ? { seller: c.name(p.seller), floor: auctionFloor(D, p) } : {}) } : null;
    },
  },
  {
    id: 'payRent',
    scope: 'game',
    target: 'pay',
    when: (c) => {
      const p = pendingMine(c, 'payRent');
      if (!p || p.type !== 'payRent') return null;
      return { tile: p.propertyId, owner: c.name(c.state.ownables[p.propertyId]?.owner), amount: p.task.amount };
    },
  },
  { id: 'revealCard', scope: 'game', target: 'card', when: (c) => (pendingMine(c, 'revealCard') ? yes : null) },
  { id: 'chooseCard', scope: 'game', when: (c) => (pendingMine(c, 'chooseCard') ? yes : null) },
  {
    id: 'sicbo',
    scope: 'game',
    target: 'bet',
    when: (c) => {
      const p = c.state.pending;
      return p?.type === 'sicboBet' && p.waiting.includes(c.self.id) ? { host: c.name(p.host) } : null;
    },
  },
  { id: 'gamble', scope: 'game', target: 'bet', when: (c) => (pendingMine(c, 'gamble') ? yes : null) },
  { id: 'postRoll', scope: 'game', when: (c) => (pendingMine(c, 'postRoll') ? yes : null) },
  {
    id: 'inheritMortgage',
    scope: 'game',
    when: (c) => {
      const p = pendingMine(c, 'inheritMortgage');
      return p && p.type === 'inheritMortgage' ? { tile: p.propertyId } : null;
    },
  },
  {
    id: 'incomingTrade',
    scope: 'game',
    target: 'trade',
    when: (c) => {
      const x = offersFor(c.state, c.self.id)[0];
      return x ? { from: c.name(x.from), team: isTeam(c) } : null;
    },
  },
  // ------------------------------------------------ start of the game
  {
    id: 'welcome',
    scope: 'game',
    when: (c) => ({
      salary: salaryOf(c.state, c.self.id, D),
      start: D.board[0].name,
      team: isTeam(c),
    }),
  },
  { id: 'team', scope: 'game', when: (c) => (c.self.team !== undefined && c.self.team !== null ? yes : null) },
  {
    id: 'jail',
    scope: 'game',
    target: 'roll',
    when: (c) =>
      freeTurn(c) && c.self.inJail && c.state.turn.phase === 'roll'
        ? { fine: D.economy.jailFine, turns: D.economy.jailMaxTurns }
        : null,
  },
  {
    id: 'doubles',
    scope: 'game',
    target: 'roll',
    when: (c) => (freeTurn(c) && c.state.turn.extraRoll && c.state.turn.phase === 'roll' && !c.self.inJail ? yes : null),
  },
  { id: 'roll', scope: 'game', target: 'roll', when: (c) => (freeTurn(c) && c.state.turn.phase === 'roll' ? yes : null) },
  // ------------------------------------------------ growing
  {
    id: 'fullGroup',
    scope: 'game',
    target: 'assets',
    when: (c) => {
      if (!freeTurn(c)) return null;
      const full = groupsOf(c).find(
        ({ ids, mine }) =>
          mine.length === ids.length && ids.every((id) => c.state.ownables[id].level === 0 && !c.state.ownables[id].mortgaged),
      );
      if (!full) return null;
      const cost = D.ownables[full.ids[0]].buildCost ?? 0;
      return c.self.cash >= cost ? { group: full.g, cost } : null;
    },
  },
  {
    id: 'earlyBuild',
    scope: 'game',
    target: 'assets',
    when: (c) => {
      if (!freeTurn(c)) return null;
      for (const { g, ids, mine } of groupsOf(c)) {
        if (mine.length === ids.length) continue;
        const id = mine.find((x) => whyCantBuild(c.state, c.self.id, x, D) === null);
        if (id) return { group: g, tile: id, cost: D.ownables[id].buildCost ?? 0, held: mine.length, size: ids.length };
      }
      return null;
    },
  },
  {
    id: 'mortgageSale',
    scope: 'game',
    target: 'assets',
    when: (c) => {
      if (!freeTurn(c)) return null;
      const id = Object.keys(c.state.ownables).find(
        (x) => forSale(c.state, x) && mortgageOffer(c.state, c.self.id, x, false, D).block === null,
      );
      if (!id) return null;
      const o = mortgageOffer(c.state, c.self.id, id, false, D);
      return { tile: id, owner: c.name(c.state.ownables[id].owner!), price: o.price, toBank: o.toBank, toOwner: o.toOwner };
    },
  },
  {
    id: 'landRush',
    scope: 'game',
    when: (c) => {
      const rush = landRush(c.state, D);
      if (!rush || (rush.factor === 1 && rush.next.round - c.state.turn.round > LAND_RUSH_NOTICE)) return null;
      return {
        started: rush.factor > 1,
        factor: rush.factor > 1 ? rush.factor : rush.next.factor,
        round: rush.next.round,
        every: D.economy.landRush!.everyRounds,
        idle: !!idleTaxOf(c.state, c.self.id, D),
      };
    },
  },
  {
    id: 'idleTax',
    scope: 'game',
    target: 'trade',
    when: (c) => {
      const due = idleTaxOf(c.state, c.self.id, D);
      return due?.amount ? { count: due.tiles.length, amount: due.amount, rising: due.rising } : null;
    },
  },
  {
    id: 'market',
    scope: 'game',
    when: (c) => {
      const p = c.state.pending;
      return p?.type === 'marketPick' && p.waiting.includes(c.self.id) ? { host: c.name(p.host) } : null;
    },
  },
  {
    id: 'speculation',
    scope: 'game',
    target: 'trade',
    when: (c) => {
      const tax = speculationOf(c.state, c.self.id, D);
      return tax.now && tax.amount > 0 ? { count: tax.tiles.length, amount: tax.amount } : null;
    },
  },
  {
    id: 'built',
    scope: 'game',
    target: 'assets',
    when: (c) =>
      freeTurn(c) && sideTiles(c.state, c.self.id).some((id) => c.state.ownables[id].level > 0)
        ? { hotelAt: hotelLevel() - 1 }
        : null,
  },
  {
    id: 'nearGroup',
    scope: 'game',
    target: 'trade',
    when: (c) => {
      if (c.state.pending) return null;
      for (const { g, ids, mine } of groupsOf(c)) {
        if (ids.length < 2 || mine.length !== ids.length - 1) continue;
        const missing = ids.find((id) => !mine.includes(id))!;
        const owner = c.state.ownables[missing].owner;
        if (owner && owner !== c.self.id) return { group: g, tile: missing, owner: c.name(owner) };
      }
      return null;
    },
  },
  {
    id: 'lowCash',
    scope: 'game',
    target: 'assets',
    when: (c) => {
      if (c.self.cash >= salaryOf(c.state, c.self.id, D)) return null;
      const canMortgage = sideTiles(c.state, c.self.id).some((id) => !c.state.ownables[id].mortgaged && c.state.ownables[id].level === 0);
      return canMortgage ? { rate: Math.round(D.economy.mortgageRate * 100) } : null;
    },
  },
  {
    id: 'mortgaged',
    scope: 'game',
    target: 'assets',
    when: (c) => {
      if (!freeTurn(c)) return null;
      const id = sideTiles(c.state, c.self.id).find(
        (x) => c.state.ownables[x].mortgaged && c.self.cash >= unmortgageCost(c.state, c.self.id, x) + salaryOf(c.state, c.self.id, D),
      );
      return id ? { tile: id, interest: Math.round(D.economy.unmortgageInterest * 100) } : null;
    },
  },
  {
    id: 'rentIncome',
    scope: 'game',
    when: (c) => {
      for (let i = c.events.length - 1; i >= 0; i--) {
        const e = c.events[i];
        if (e.type === 'payment' && e.kind === 'rent' && (e.to as { id?: string } | undefined)?.id === c.self.id) {
          return { from: c.name(e.from as string), amount: e.amount as number };
        }
      }
      return null;
    },
  },
  {
    id: 'skill',
    scope: 'game',
    target: 'chars skill',
    when: (c) =>
      charactersOf(c.self).length > 0 && freeTurn(c) && c.state.turn.phase === 'end' ? { characters: charactersOf(c.self).join(',') } : null,
  },
  {
    id: 'endTurn',
    scope: 'game',
    target: 'endTurn',
    when: (c) => (freeTurn(c) && c.state.turn.phase === 'end' ? yes : null),
  },
  { id: 'tileInfo', scope: 'game', target: 'board', when: (c) => (sideTiles(c.state, c.self.id).length > 0 ? yes : null) },
  { id: 'waiting', scope: 'game', target: 'actions', when: (c) => (!c.myTurn && !c.state.pending ? yes : null) },
  // ------------------------------------------------ inside the panels
  {
    id: 'assetsIntro',
    scope: 'assets',
    when: (c) => ({
      hotelAt: hotelLevel() - 1,
      rate: Math.round(D.economy.mortgageRate * 100),
      interest: Math.round(D.economy.unmortgageInterest * 100),
      sellRate: Math.round(D.economy.buildingSellRate * 100),
      stock: c.state.config.buildingLimit,
      minutes: Math.round((D.config.timers.assetsExtraSec ?? 120) / 60),
    }),
  },
  { id: 'tradeIntro', scope: 'trade', when: (c) => ({ sec: D.config.timers.tradeOfferSec, team: isTeam(c) }) },
];

export const TIP_IDS = TIPS.map((x) => x.id);

export function tipById(id: string): Tip | undefined {
  return TIPS.find((x) => x.id === id);
}

/** The tip to show now in this scope: the first one that applies and has not been seen. */
export function nextTip(
  c: TipCtx,
  scope: TipScope,
  seen: ReadonlySet<string>,
  only?: (id: string) => boolean,
): { tip: Tip; params: TipParams } | null {
  if (c.self.bankrupt || c.state.status !== 'playing') return null;
  for (const tip of TIPS) {
    if (tip.scope !== scope || seen.has(tip.id) || (only && !only(tip.id))) continue;
    const params = tip.when(c);
    if (params) return { tip, params };
  }
  return null;
}
