/** What a tile for sale means for a player: shown with the buy prompt and during auctions. */
import { listedRentOf, whyCantBuild, type PublicState } from '@hanoi-monopoly/engine';
import { D } from './gameData';
import { ownedBySide } from './selectors';

export interface LandInfo {
  kind: 'property' | 'transport' | 'utility';
  /** Rent right after buying (utilities: per point on the dice). */
  rent: number;
  /** Rent with the whole set (colour group, all stations, both utilities), unless buying this tile completes it. */
  rentAll: number | null;
  /** Rent with one house on it (colour tiles). */
  rentHouse: number | null;
  /** The other tiles of the set and who holds them. */
  others: { id: string; owner: string | null }[];
  /** What buying it does at once: completes the set, or brings enough of the group for a first house. */
  gain: 'set' | 'house' | null;
  /** An opponent who lacks only this tile of the set. */
  rival: string | null;
}

/** The tiles that belong together: a colour group, all stations, both utilities. */
function setOf(id: string): string[] {
  const { group, kind } = D.ownables[id];
  return group ? D.groups[group].properties : Object.keys(D.ownables).filter((x) => D.ownables[x].kind === kind);
}

export function landInfo(state: PublicState, id: string, playerId: string): LandInfo {
  const { kind } = D.ownables[id];
  const set = setOf(id);
  /** The player's own turn with these tiles in hand, and this many houses on the one for sale. */
  const holding = (ids: string[], level = 0): PublicState => {
    const ownables = { ...state.ownables };
    for (const x of ids) ownables[x] = { owner: playerId, mortgaged: false, level: x === id ? level : 0 };
    return { ...state, ownables, pending: null, turn: { ...state.turn, current: state.players.findIndex((p) => p.id === playerId) } };
  };
  const others = set.filter((x) => x !== id).map((x) => ({ id: x, owner: state.ownables[x].owner }));
  const complete = others.every((x) => ownedBySide(state, x.id, playerId));
  const block = kind === 'property' ? whyCantBuild(holding([id]), playerId, id, D) : 'notBuildable';
  const holder = others[0].owner;
  const held = !!holder && !complete && !ownedBySide(state, others[0].id, playerId) && others.every((x) => ownedBySide(state, x.id, holder));
  return {
    kind,
    rent: listedRentOf(holding([id]), id, D),
    rentAll: complete ? null : listedRentOf(holding(set), id, D),
    rentHouse: kind === 'property' ? listedRentOf(holding([id], 1), id, D) : null,
    others,
    gain: complete ? 'set' : block === null || block === 'noCash' ? 'house' : null,
    rival: held ? holder : null,
  };
}
