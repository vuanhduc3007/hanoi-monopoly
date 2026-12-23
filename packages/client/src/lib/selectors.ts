import { charactersOf, garageOf, salaryOf, type CharacterDef, type Effect, type PlayerState, type PublicState } from '@hanoi-monopoly/engine';
import { charOf, D } from './gameData';
import { t, type Who } from '../i18n/vi';
import type { RoomView } from '../net/protocol';
import { PLAYER_COLORS, TEAM_COLORS } from './board';

export function nameOf(room: RoomView | null, id: string | null | undefined): string {
  if (!id) return '';
  const i = room?.seats.findIndex((s) => s.id === id) ?? -1;
  if (i < 0) return id;
  const { name, bot } = room!.seats[i];
  return name ?? (bot ? t.botName(bot) : t.defaultName(i + 1));
}

export function colorOf(room: RoomView | null, id: string): string {
  const i = room?.seats.findIndex((s) => s.id === id) ?? 0;
  return PLAYER_COLORS[Math.max(0, i) % PLAYER_COLORS.length];
}

/**
 * Colour of an owner's flags and buildings: in team games the team colour, so a colour
 * group held by teammates together reads as one; otherwise the player's own colour.
 */
export function ownerColorOf(room: RoomView | null, state: PublicState | null, id: string): string {
  const team = state?.players.find((p) => p.id === id)?.team;
  return team !== undefined && team !== null ? TEAM_COLORS[team % TEAM_COLORS.length] : colorOf(room, id);
}

/** Tile is owned by this player or a teammate. */
export function ownedBySide(state: PublicState, id: string, playerId: string): boolean {
  const owner = state.ownables[id]?.owner;
  return !!owner && (owner === playerId || teammates(state, owner, playerId));
}

export function who(room: RoomView | null): Who {
  return { name: (id) => nameOf(room, id) };
}

export function me(room: RoomView | null, state: PublicState | null): PlayerState | null {
  if (!room?.you || !state) return null;
  return state.players.find((p) => p.id === room.you) ?? null;
}

/** Two different players on the same team (team games only). */
export function teammates(state: PublicState, a: string, b: string): boolean {
  if (a === b) return false;
  const ta = state.players.find((p) => p.id === a)?.team;
  return ta !== undefined && ta === state.players.find((p) => p.id === b)?.team;
}

export function currentPlayer(state: PublicState): PlayerState {
  return state.players[state.turn.current];
}

export function isMyTurn(room: RoomView | null, state: PublicState | null): boolean {
  return !!state && !!room?.you && currentPlayer(state).id === room.you && state.status === 'playing';
}

/** Who the game waits for (null during auctions, Mở sòng and while a market is set up — several players act at once). */
export function waitingFor(state: PublicState): string | null {
  if (state.status !== 'playing') return null;
  if (state.pending) return 'player' in state.pending ? state.pending.player : null;
  return currentPlayer(state).id;
}

/** One of a player's skills: whose it is, used or not, and its own turns left until it is back. */
export interface OwnSkill {
  character: string;
  skill: CharacterDef['skill'];
  used: boolean;
  cooldown?: number;
}

/** The skills of the player's characters: each has one, some a second smaller one. */
export function skillsOf(p: PlayerState): OwnSkill[] {
  return [p, p.second].flatMap((slot) => {
    if (!slot?.character || !D.characters[slot.character]) return [];
    const { character, extra } = slot;
    const { skill, extraSkill } = charOf(character);
    return [
      { character, skill, used: slot.skillUsed, cooldown: slot.skillCooldown },
      ...(extraSkill ? [{ character, skill: extraSkill, used: !!extra?.skillUsed, cooldown: extra?.skillCooldown }] : []),
    ];
  });
}

/** The player's skill of this type, when it is ready to use. */
export function readySkill(p: PlayerState, type: string): CharacterDef['skill'] | undefined {
  return skillsOf(p).find((s) => s.skill.type === type && !s.used)?.skill;
}

/** A passive or drawback of any of the player's characters. */
export function traitOf(p: PlayerState, type: string): Effect | undefined {
  return charactersOf(p)
    .filter((id) => D.characters[id])
    .flatMap((id) => [...charOf(id).passives, ...charOf(id).drawbacks])
    .find((x) => x.type === type);
}

/** What the next pass through the start pays him, and how much of it his character has added since the start (Hướng dẫn viên, SVBK); null when it does not grow. */
export function salaryRise(state: PublicState, p: PlayerState): { salary: number; up: number } | null {
  if (!traitOf(p, 'salary_growth') && !traitOf(p, 'auto_salary_upgrade')) return null;
  const salary = salaryOf(state, p.id, D);
  const fresh = { ...state, players: state.players.map((q) => (q.id === p.id ? { ...q, goPasses: 0 } : q)) };
  const up = salary - salaryOf(fresh, p.id, D);
  return up > 0 || traitOf(p, 'salary_growth') ? { salary, up } : null;
}

/** Display-only: interest rate currently applied to unmortgaging (EV14 / EV29). */
export function interestRate(state: PublicState, playerId: string): number {
  const list = state.activeEffects.filter(
    (e) => e.effect.type === 'unmortgage_interest' && !e.exempt.includes(playerId),
  );
  return list.length ? (list[list.length - 1].effect.value as number) : D.economy.unmortgageInterest;
}

export function unmortgageCost(state: PublicState, playerId: string, id: string): number {
  const m = D.ownables[id].mortgage;
  return m + Math.ceil(m * interestRate(state, playerId) - 1e-9);
}

/** A mortgaged tile whose owner let his time to redeem go by: opponents may buy it. */
export function forSale(state: PublicState, id: string): boolean {
  const own = state.ownables[id];
  return !!own?.mortgaged && (own.redeem?.turns ?? 0) >= (D.economy.mortgageSale?.graceTurns ?? Infinity);
}

/** The building level that is a hotel. */
export function hotelLevel(): number {
  return D.economy.housesForHotel + 1;
}

/** The player and (team games) his living teammates. */
export function sideMembers(state: PublicState, playerId: string): PlayerState[] {
  return state.players.filter((p) => p.id === playerId || (!p.bankrupt && teammates(state, p.id, playerId)));
}

/** Tiles of the player's side: his own plus (team games) his teammates'. */
export function sideTiles(state: PublicState, playerId: string): string[] {
  return Object.keys(state.ownables).filter((id) => ownedBySide(state, id, playerId));
}

/** Trade offers this player's side may answer (in team games: sent to any member). */
export function offersFor(state: PublicState, playerId: string) {
  return state.trades.filter((x) => x.to === playerId || teammates(state, x.to, playerId));
}

/** A tile that cannot change hands now: works stand on it, or houses on its side's part of the colour group. */
export function builtUp(state: PublicState, id: string): boolean {
  const own = state.ownables[id];
  const { group } = D.ownables[id];
  if (own.works) return true;
  return !!group && !!own.owner && D.groups[group].properties.some((x) => state.ownables[x].level > 0 && ownedBySide(state, x, own.owner!));
}

export function ownedBy(state: PublicState, playerId: string): string[] {
  return Object.keys(state.ownables).filter((id) => state.ownables[id].owner === playerId);
}

/** Dân độ xe's vehicle as his piece shows it: the older one he took out for this roll, else his best. */
export const vehicleOf = (state: PublicState, p: PlayerState): number | undefined => garageOf(state, p.id, D)?.next;
