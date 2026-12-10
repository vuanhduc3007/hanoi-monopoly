import type { GameData, OwnableDef } from './data';
import {
  RuleError,
  type GameEvent,
  type GameState,
  type PlayerId,
  type PlayerState,
  type Task,
} from './types';

/** Mutable working context for one applyAction call (state is a private clone). */
export interface Ctx {
  s: GameState;
  ev: GameEvent[];
  d: GameData;
}

export function fail(message: string): never {
  throw new RuleError(message);
}

export function emit(c: Ctx, type: string, payload: Record<string, unknown> = {}): void {
  c.ev.push({ type, ...payload });
}

export function pushFront(c: Ctx, ...tasks: Task[]): void {
  c.s.queue.unshift(...tasks);
}

export function getPlayer(c: Ctx, id: PlayerId): PlayerState {
  const p = c.s.players.find((x) => x.id === id);
  if (!p) fail(`Unknown player ${id}`);
  return p;
}

export function activePlayers(c: Ctx): PlayerState[] {
  return c.s.players.filter((p) => !p.bankrupt);
}

/** Two different players on the same team (team games only). */
export function teammates(c: Ctx, a: PlayerId, b: PlayerId): boolean {
  if (a === b) return false;
  const ta = c.s.players.find((p) => p.id === a)?.team;
  return ta !== undefined && ta === c.s.players.find((p) => p.id === b)?.team;
}

/** Active players `p` plays against: everyone else, minus teammates in team games. */
export function opponentsOf(c: Ctx, p: PlayerState): PlayerState[] {
  return activePlayers(c).filter((q) => q.id !== p.id && !teammates(c, p.id, q.id));
}

/** Teams (or single players, outside team games) still in the game. */
export function aliveSides(c: Ctx): number {
  return new Set(activePlayers(c).map((p) => (p.team !== undefined ? `t${p.team}` : p.id))).size;
}

/** Active players in turn order starting from `fromId` (inclusive). */
export function playersFrom(c: Ctx, fromId: PlayerId): PlayerState[] {
  const idx = c.s.players.findIndex((p) => p.id === fromId);
  const ordered = [...c.s.players.slice(idx), ...c.s.players.slice(0, idx)];
  return ordered.filter((p) => !p.bankrupt);
}

export function currentPlayer(c: Ctx): PlayerState {
  return c.s.players[c.s.turn.current];
}

export function ownableDef(c: Ctx, id: string): OwnableDef {
  const def = c.d.ownables[id];
  if (!def) fail(`Unknown ownable ${id}`);
  return def;
}

export function ownedBy(c: Ctx, playerId: PlayerId): string[] {
  return Object.keys(c.s.ownables).filter((id) => c.s.ownables[id].owner === playerId);
}

export function groupProperties(c: Ctx, group: string): string[] {
  return c.d.groups[group]?.properties ?? [];
}

/** The tile's owner is this player or (team games) a teammate. */
export function ownedBySide(c: Ctx, id: string, playerId: PlayerId): boolean {
  const owner = c.s.ownables[id]?.owner;
  return !!owner && (owner === playerId || teammates(c, owner, playerId));
}

/** Tiles the player's side owns: his own, plus his teammates' in team games. */
export function sideTiles(c: Ctx, playerId: PlayerId): string[] {
  return Object.keys(c.s.ownables).filter((id) => ownedBySide(c, id, playerId));
}

/**
 * Team games share one wallet: every member's `cash` is the team's money. Engine code
 * changes one member's copy at a time; after each step the changes of all members are
 * added up into the wallet and every copy is set to it again.
 */
export function syncTeamCash(c: Ctx): void {
  const pools = c.s.teamCash;
  if (!pools) return;
  for (const key of Object.keys(pools)) {
    const alive = c.s.players.filter((p) => p.team === Number(key) && !p.bankrupt);
    const prev = pools[key];
    const pool = alive.reduce((sum, p) => sum + p.cash - prev, prev);
    for (const p of alive) p.cash = pool;
    pools[key] = alive.length > 0 ? pool : 0;
  }
}

/** Start the team wallets: each holds the members' starting money added together. */
export function openTeamWallets(c: Ctx): void {
  if (!c.s.players.some((p) => p.team !== undefined)) return;
  const pools: Record<string, number> = {};
  for (const p of c.s.players) pools[p.team!] = (pools[p.team!] ?? 0) + p.cash;
  for (const p of c.s.players) p.cash = pools[p.team!];
  c.s.teamCash = pools;
}

/**
 * The player's side holds every tile of the colour group. In team games the
 * teammates' tiles count together: any member builds, sells, mortgages and
 * unmortgages any of them, the group's rent doubles and building is even across it.
 */
export function ownsFullGroup(c: Ctx, playerId: PlayerId, group: string): boolean {
  const props = groupProperties(c, group);
  return props.length > 0 && props.every((id) => ownedBySide(c, id, playerId));
}

/**
 * Xây sớm: the side lacks only a tile or so of a big enough group (economy `earlyBuild`),
 * so it may already put up a first house on the tiles it holds.
 */
export function earlyGroup(c: Ctx, playerId: PlayerId, group: string): boolean {
  const rule = c.d.economy.earlyBuild;
  const props = groupProperties(c, group);
  if (!rule || props.length < rule.minGroupSize) return false;
  const missing = props.filter((id) => !ownedBySide(c, id, playerId)).length;
  return missing > 0 && missing <= rule.missing;
}

/**
 * Keeps each mortgaged tile's time to redeem in step with the board after every action: it
 * starts when the tile is mortgaged or changes hands and is dropped once it is redeemed.
 */
export function syncRedeem(c: Ctx): void {
  for (const id in c.s.ownables) {
    const own = c.s.ownables[id];
    if (!own.mortgaged || !own.owner) {
      if (own.redeem) delete own.redeem;
    } else if (own.redeem?.owner !== own.owner) {
      own.redeem = { owner: own.owner, since: c.s.turn.number, turns: 0 };
    }
  }
}

export function housesForHotel(c: Ctx): number {
  return c.d.economy.housesForHotel[c.s.config.mode];
}

export function hotelLevel(c: Ctx): number {
  return housesForHotel(c) + 1;
}

export function jailMaxTurns(c: Ctx): number {
  return c.d.economy.jailMaxTurns[c.s.config.mode];
}

/** Houses and hotels standing on a property. */
export function buildingsOn(c: Ctx, id: string): { houses: number; hotels: number } {
  const level = c.s.ownables[id].level;
  if (level === hotelLevel(c)) return { houses: 0, hotels: 1 };
  return { houses: level, hotels: 0 };
}

export function countBuildings(c: Ctx, playerId: PlayerId): { houses: number; hotels: number } {
  let houses = 0;
  let hotels = 0;
  for (const id of ownedBy(c, playerId)) {
    const b = buildingsOn(c, id);
    houses += b.houses;
    hotels += b.hotels;
  }
  return { houses, hotels };
}

/**
 * Buildings anywhere in the colour group — or, with `owner`, on that owner's tiles of it
 * (a group can be shared when Thợ xây builds without the full group).
 */
/** Buildings anywhere on the tiles of this player's side in the group (a team's shared group). */
export function sideHasBuildings(c: Ctx, group: string | undefined, playerId: PlayerId): boolean {
  if (!group) return false;
  return groupProperties(c, group).some((id) => c.s.ownables[id].level > 0 && ownedBySide(c, id, playerId));
}

export function groupHasBuildings(c: Ctx, group: string | undefined, owner?: PlayerId): boolean {
  if (!group) return false;
  return groupProperties(c, group).some(
    (id) => c.s.ownables[id].level > 0 && (owner === undefined || c.s.ownables[id].owner === owner),
  );
}

export function isMyTurn(c: Ctx, playerId: PlayerId): boolean {
  return currentPlayer(c).id === playerId;
}

export function nextUid(c: Ctx): number {
  return c.s.nextUid++;
}
