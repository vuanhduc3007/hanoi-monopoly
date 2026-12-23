import {
  buyoutPriceFor,
  closeOffer,
  concertTicketOf,
  flashSalePrice,
  forecloseOffer,
  listedRentOf,
  mortgageOffer,
  rentQuoteOf,
  shuttleStopOf,
  sideOfTile,
  whyCantBuyout,
  whyCantFlashSale,
  whyCantFreeBuild,
  whyCantMoveHouse,
  whyCantRaise,
  whyCantSolar,
  type Action,
  type PlayerState,
  type PublicState,
} from '@hanoi-monopoly/engine';
import { groupName, money, pct, sideName, t, tileName } from '../i18n/vi';
import type { RoomView } from '../net/protocol';
import { D } from './gameData';
import { hotelLevel, isMyTurn, me, nameOf, ownedBySide, skillsOf, teammates } from './selectors';

/** Choosing on the board for a skill. */
export interface TilePick {
  skill: string;
  /** Dời nhà: the tile the house is taken from. */
  from?: string;
  /** The tile chosen so far (board index), waiting for the player to confirm. */
  at?: number;
  /** A tile was pressed that the skill cannot use. */
  no?: number;
}
export type PickMode = TilePick | null;

type SkillHow = Pick<Extract<Action, { type: 'useSkill' }>, 'propertyId' | 'position' | 'side' | 'group' | 'from'>;

/** A tile the skill can be used on. */
export interface TileChoice {
  /** Written on the tile: what it costs or brings. */
  tag?: string;
  /** The same in words, asked before it is done. */
  say: string;
  how: SkillHow;
  /** This choice only leads to the next one. */
  then?: TilePick;
  /** Tiles chosen together (a side, a colour group). */
  area?: string;
}

/** Skills used on a tile, a side of the board or a colour group. */
const TILE_SKILLS = [
  'travel', 'sail', 'flash_sale', 'solar_panel', 'concert', 'raise_rent', 'move_house', 'buyout', 'buy_mortgaged',
  'free_build', 'flood', 'rent_multiplier', 'stroll', 'close_tile', 'foreclose', 'move_stall',
];
export const picksTile = (skill: string): boolean => TILE_SKILLS.includes(skill);

/** Skills that take the place of the roll: before it, and never from jail. */
export const INSTEAD_OF_ROLL = ['travel', 'stroll', 'sail', 'tour', 'overtime', 'self_jail', 'gear_down'];

/** May the viewer choose a tile for this skill at this moment? */
export function canPick(room: RoomView, state: PublicState, skill: string): boolean {
  const self = me(room, state);
  if (!self || self.bankrupt || !isMyTurn(room, state) || state.pending) return false;
  if (room.seats.find((x) => x.id === self.id)?.control === 'bot') return false;
  if (INSTEAD_OF_ROLL.includes(skill) && (state.turn.phase !== 'roll' || self.inJail)) return false;
  return skillsOf(self).some((x) => x.skill.type === skill && !x.used);
}

/** An average roll, for a utility's rent before the dice are thrown. */
const USUAL_ROLL = 7;

/** What a stop on this tile means for him: its price, whose it is and what he would pay. */
function stop(state: PublicState, room: RoomView, self: PlayerState, pos: number): Pick<TileChoice, 'tag' | 'say'> {
  const tile = D.board[pos];
  const own = state.ownables[tile.ref];
  const name = tile.name;
  // Next to the flight attendant's airport he is flown there and plays that tile instead.
  const flown = shuttleStopOf(state, self.id, pos, D);
  if (flown !== null) {
    const there = stop(state, room, self, flown);
    return { ...there, say: t.act.pick.shuttled(name, there.say) };
  }
  if (!own) return { say: name };
  if (!own.owner) return { tag: money(D.ownables[tile.ref].price), say: t.act.pick.free(name, money(D.ownables[tile.ref].price)) };
  if (ownedBySide(state, tile.ref, self.id)) return { tag: t.act.pick.ownTag, say: t.act.pick.own(name) };
  const { amount } = rentQuoteOf(state, self.id, tile.ref, USUAL_ROLL, D);
  const about = D.ownables[tile.ref].kind === 'utility' ? '~' : '';
  if (!amount) return { tag: money(0), say: t.act.pick.noRent(name, nameOf(room, own.owner)) };
  return { tag: `−${about}${money(amount)}`, say: t.act.pick.rent(name, nameOf(room, own.owner), about + money(amount)) };
}

/** Every tile the skill can be used on now, by board index. */
export function tileChoices(state: PublicState, room: RoomView, self: PlayerState, pick: TilePick): Map<number, TileChoice> {
  const out = new Map<number, TileChoice>();
  const skill = skillsOf(self).find((x) => x.skill.type === pick.skill)?.skill;
  if (!skill) return out;
  const each = (choice: (id: string) => Omit<TileChoice, 'how'> & { how?: SkillHow } | null) => {
    for (const id of Object.keys(state.ownables)) {
      const c = choice(id);
      if (c) out.set(D.ownables[id].position, { ...c, how: c.how ?? { propertyId: id } });
    }
  };
  const name = tileName;
  switch (pick.skill) {
    case 'travel':
    case 'sail':
      for (const { position, type } of D.board) {
        if (position === self.position || (pick.skill === 'sail' && type !== 'transport')) continue;
        out.set(position, { ...stop(state, room, self, position), how: { position } });
      }
      break;
    case 'stroll':
      for (let step = 1; step <= (skill.maxSteps as number); step++) {
        const position = (self.position + step) % D.board.length;
        const fare = step * (skill.farePerStep as number);
        if (self.cash < fare) break;
        const there = stop(state, room, self, position);
        out.set(position, { ...there, say: t.act.fare(there.say, money(fare)), how: { position } });
      }
      break;
    case 'close_tile':
      each((id) => {
        const { block, fine } = closeOffer(state, self.id, id, D);
        if (block !== null) return null;
        return { tag: money(fine), say: t.act.pick.close(name(id), nameOf(room, state.ownables[id].owner), money(fine)) };
      });
      break;
    case 'foreclose':
      each((id) => {
        const { block, floor } = forecloseOffer(state, self.id, id, D);
        return block === null ? { tag: money(floor), say: t.act.pick.foreclose(name(id), nameOf(room, state.ownables[id].owner), money(floor)) } : null;
      });
      break;
    case 'move_stall': {
      const n = D.board.length;
      const crowd = state.players.filter((p) => !p.bankrupt && !p.inJail && p.id !== self.id && !teammates(state, self.id, p.id));
      for (const { position, name: tile } of D.board) {
        if (position === self.stall?.position) continue;
        // Coming towards it: at most one roll away.
        const near = crowd.filter((p) => {
          const ahead = (position - p.position + n) % n;
          return ahead >= 1 && ahead <= 12;
        }).length;
        out.set(position, { tag: near ? `${near} 👤` : undefined, say: t.act.pick.stall(tile, near), how: { position } });
      }
      break;
    }
    case 'flash_sale':
      each((id) => {
        if (whyCantFlashSale(state, self.id, id, D) !== null) return null;
        const price = money(flashSalePrice({ s: state as never, ev: [], d: D }, skill, id));
        return { tag: price, say: t.act.pick.flash(name(id), price, money(D.ownables[id].price)) };
      });
      break;
    case 'solar_panel':
      each((id) => {
        if (whyCantSolar(state, id, D) !== null) return null;
        const own = state.ownables[id];
        const rent = listedRentOf(state, id, D) * (D.ownables[id].kind === 'utility' ? USUAL_ROLL : 1);
        const share = money(Math.ceil(rent * (skill.rate as number) - 1e-9));
        return own.mortgaged
          ? { tag: t.act.pick.mortgagedTag, say: t.act.pick.solarMortgaged(name(id)) }
          : { tag: `+${share}`, say: t.act.pick.solar(name(id), nameOf(room, own.owner), share) };
      });
      break;
    case 'concert':
      each((id) => {
        if (!ownedBySide(state, id, self.id) || state.ownables[id].mortgaged) return null;
        const ticket = money(concertTicketOf(state, self.id, id, D));
        return { tag: ticket, say: t.act.pick.concert(name(id), ticket) };
      });
      break;
    case 'raise_rent':
      each((id) => {
        if (whyCantRaise(state, self.id, id, D) !== null) return null;
        const n = (self.rentBoosts?.[id] ?? 0) + 1;
        return { tag: `+${pct(skill.rate as number)}`, say: t.act.pick.raise(name(id), pct(skill.rate as number), n, skill.maxPerTile as number) };
      });
      break;
    case 'move_house': {
      const ids = Object.keys(state.ownables).filter((id) => ownedBySide(state, id, self.id) && D.ownables[id].kind === 'property');
      const ok = (from: string, to: string) => whyCantMoveHouse(state, self.id, from, to, D) === null;
      const houses = (id: string) => `${state.ownables[id].level}🏠`;
      each((id) => {
        if (!ids.includes(id)) return null;
        if (pick.from) return ok(pick.from, id) ? { tag: houses(id), say: t.act.pick.move(name(pick.from), name(id)), how: { from: pick.from, propertyId: id } } : null;
        return ids.some((to) => ok(id, to)) ? { tag: houses(id), say: name(id), then: { skill: pick.skill, from: id } } : null;
      });
      break;
    }
    case 'buyout':
      each((id) => {
        if (whyCantBuyout(state, self.id, id, D) !== null) return null;
        const price = money(buyoutPriceFor(state, self.id, id, D));
        return { tag: price, say: t.act.pick.buyout(name(id), nameOf(room, state.ownables[id].owner), price) };
      });
      break;
    case 'buy_mortgaged':
      each((id) => {
        if (!state.ownables[id].mortgaged) return null;
        const offer = mortgageOffer(state, self.id, id, true, D);
        const price = money(offer.price);
        return offer.block === null ? { tag: price, say: t.act.pick.buyout(name(id), nameOf(room, state.ownables[id].owner), price) } : null;
      });
      break;
    case 'free_build':
      each((id) => {
        const why = whyCantFreeBuild(state, self.id, id, D);
        if ((why !== null && why !== 'noCash') || !ownedBySide(state, id, self.id) || D.ownables[id].kind !== 'property') return null;
        const hotel = state.ownables[id].level + 1 === hotelLevel();
        return { tag: hotel ? '+🏨' : '+🏠', say: t.act.pick.build(name(id), hotel) };
      });
      break;
    case 'flood':
      for (const { position } of D.board) {
        const side = sideOfTile(D, position);
        out.set(position, { say: sideSaid(state, self, side), how: { side }, area: `side${side}` });
      }
      break;
    case 'rent_multiplier':
      each((id) => {
        const { group } = D.ownables[id];
        return group ? { say: groupSaid(state, self, group), how: { group }, area: group } : null;
      });
      break;
  }
  return out;
}

const landOf = (state: PublicState, self: PlayerState, ids: string[]) => {
  const owned = ids.filter((id) => state.ownables[id].owner);
  const mine = owned.filter((id) => ownedBySide(state, id, self.id)).length;
  return { mine, theirs: owned.length - mine };
};

function sideSaid(state: PublicState, self: PlayerState, side: number): string {
  const { mine, theirs } = landOf(state, self, Object.keys(state.ownables).filter((id) => sideOfTile(D, D.ownables[id].position) === side));
  return t.act.floodSide(sideName(side), theirs, mine);
}

function groupSaid(state: PublicState, self: PlayerState, group: string): string {
  const { mine, theirs } = landOf(state, self, D.groups[group].properties);
  return t.act.pick.group(groupName(group), theirs, mine);
}

/** Why a tile was refused, when there is more to say than that it was. */
export function refusal(state: PublicState, self: PlayerState, pick: TilePick, pos: number): string {
  const tile = D.board[pos];
  const id = tile.ref;
  let why: string | null = pick.skill === 'stroll' ? 'tooFar' : pick.skill === 'move_stall' ? 'here' : null;
  if (state.ownables[id]) {
    if (pick.skill === 'flash_sale') why = whyCantFlashSale(state, self.id, id, D);
    else if (pick.skill === 'solar_panel') why = whyCantSolar(state, id, D);
    else if (pick.skill === 'buyout') why = whyCantBuyout(state, self.id, id, D);
    else if (pick.skill === 'close_tile') why = closeOffer(state, self.id, id, D).block;
    else if (pick.skill === 'foreclose') why = forecloseOffer(state, self.id, id, D).block;
    else if (pick.skill === 'raise_rent') why = whyCantRaise(state, self.id, id, D);
    else if (pick.skill === 'buy_mortgaged') {
      const offer = mortgageOffer(state, self.id, id, true, D);
      if (offer.block === 'noCash') return t.act.pick.refused(tile.name, t.act.pick.dear(money(offer.price)));
      why = state.ownables[id].owner ? offer.block : 'unowned';
    } else if (pick.skill === 'free_build') {
      const block = whyCantFreeBuild(state, self.id, id, D);
      if (block) return t.act.pick.refused(tile.name, t.assets.why[block]);
    }
  }
  return t.act.pick.refused(tile.name, why ? t.act.pick.why[why] : undefined);
}
