/**
 * How skills and cards look when they come up (presentation only, not game data): which print
 * goes with each. A new skill or card is one line here (tests keep both lists complete).
 */
import { D } from '../lib/gameData';
import type { PrintName } from './prints';
import { artFor } from './tileArt';

/** How the card of a skill comes onto the board; the movements are in styles.css (.enter-…). */
export type Enter = 'ride' | 'drop' | 'open' | 'turn' | 'rise' | 'spin' | 'shake' | 'fall' | 'roll' | 'snap';

export interface SkillLook {
  /** Its own leading picture, large on its card and small on its button. */
  print: PrintName;
  /** Repeated along the edge of the card. */
  motif: PrintName;
  enter: Enter;
}

export const SKILL_LOOK: Record<string, SkillLook> = {
  buyout: { print: 'ingot', motif: 'crown', enter: 'drop' },
  rent_discount: { print: 'scooter', motif: 'drop', enter: 'fall' },
  reroll: { print: 'rider', motif: 'moon', enter: 'ride' },
  block_rent: { print: 'mask', motif: 'flash', enter: 'snap' },
  rent_multiplier: { print: 'stork', motif: 'map', enter: 'rise' },
  cancel_event_for_self: { print: 'tarot', motif: 'incense', enter: 'turn' },
  scholarship: { print: 'gradcap', motif: 'book', enter: 'rise' },
  travel: { print: 'suitcase', motif: 'postcard', enter: 'roll' },
  host_sicbo: { print: 'bowl', motif: 'die', enter: 'shake' },
  free_build: { print: 'trowel', motif: 'brick', enter: 'drop' },
  buy_mortgaged: { print: 'net', motif: 'chartDown', enter: 'fall' },
  collect_contribution: { print: 'loudspeaker', motif: 'envelope', enter: 'shake' },
  close_tile: { print: 'clipboard', motif: 'seal', enter: 'drop' },
  flash_sale: { print: 'scissors', motif: 'tag', enter: 'snap' },
  raise_rent: { print: 'key', motif: 'door', enter: 'open' },
  move_house: { print: 'bagua', motif: 'cloud', enter: 'spin' },
  forced_loan: { print: 'briefcase', motif: 'leaflet', enter: 'snap' },
  portal: { print: 'portal', motif: 'amulet', enter: 'spin' },
  stream_fundraiser: { print: 'headdress', motif: 'heart', enter: 'rise' },
  pk_live: { print: 'rooster', motif: 'feather', enter: 'shake' },
  foreclose: { print: 'gavel', motif: 'abacus', enter: 'drop' },
  rewind: { print: 'cicada', motif: 'sundial', enter: 'spin' },
  arrest: { print: 'cuffs', motif: 'whistle', enter: 'snap' },
  tour: { print: 'tourflag', motif: 'tourist', enter: 'ride' },
  stroll: { print: 'cyclo', motif: 'leaf', enter: 'ride' },
  overtime: { print: 'clock', motif: 'phin', enter: 'shake' },
  self_jail: { print: 'cage', motif: 'hand', enter: 'drop' },
  solar_panel: { print: 'sun', motif: 'panel', enter: 'rise' },
  flood: { print: 'wave', motif: 'carp', enter: 'roll' },
  promote: { print: 'fan', motif: 'curtain', enter: 'open' },
  sail: { print: 'junk', motif: 'helm', enter: 'roll' },
  concert: { print: 'lute', motif: 'melody', enter: 'shake' },
  third_die: { print: 'plane', motif: 'cloud', enter: 'ride' },
  parade: { print: 'stormrider', motif: 'festflag', enter: 'ride' },
  burn_luck: { print: 'brazier', motif: 'cat', enter: 'rise' },
  move_stall: { print: 'gig', motif: 'tea', enter: 'roll' },
  market: { print: 'pig', motif: 'basket', enter: 'ride' },
  gear_down: { print: 'gear', motif: 'dial', enter: 'spin' },
};

/** What else the banner of a skill says. */
const EVENT_LOOK: Record<string, SkillLook> = {
  bailout: { print: 'lifebuoy', motif: 'note', enter: 'drop' },
  revived: { print: 'cicada', motif: 'butterfly', enter: 'spin' },
  vehicleUpgraded: { print: 'wrench', motif: 'gear', enter: 'ride' },
  stallCleared: { print: 'barrier', motif: 'stool', enter: 'snap' },
};
const PLAIN: SkillLook = { print: 'petal', motif: 'apricot', enter: 'drop' };
export const lookOf = (e: { type: string; skill?: unknown }): SkillLook => (e.type === 'skillUsed' ? SKILL_LOOK[String(e.skill)] : EVENT_LOOK[e.type]) ?? PLAIN;

/** The picture on each card; cards that send a piece to a tile show that tile. */
export const CARD_PRINT: Record<string, PrintName> = {
  CH07: 'train', CH08: 'bolt', CH09: 'scooter', CH10: 'whistle', CH11: 'idcard', CH12: 'deed', CH13: 'chartUp', CH14: 'dial', CH15: 'trowel', CH16: 'loudspeaker',
  CH18: 'rooster', CH19: 'helmet', CH20: 'signUp', CH25: 'feet', CH26: 'tag', CH32: 'tea', CH33: 'wallet', CH34: 'wrench', CH35: 'sundial', CH36: 'leaflet', CH37: 'cicada', CH38: 'cage',
  CD01: 'bank', CD02: 'lixi', CD03: 'house', CD04: 'shield', CD05: 'phone', CD06: 'key', CD07: 'envelope', CD08: 'note', CD09: 'banhchung', CD10: 'cake', CD11: 'medicine', CD12: 'book',
  CD13: 'umbrella', CD14: 'broom', CD16: 'lock', CD17: 'fanMachine', CD18: 'racket', CD19: 'pho', CD20: 'ticket', CD21: 'crackers', CD22: 'building', CD23: 'tooth', CD24: 'idcard',
  CD25: 'gradcap', CD26: 'beer', CD27: 'scooter', CD28: 'basket', CD29: 'postcard', CD30: 'cabbage', CD31: 'bolt', CD32: 'fan',
  EV01: 'apricot', EV02: 'suitcase', EV03: 'umbrella', EV04: 'feet', EV05: 'car', EV06: 'drum', EV07: 'lantern', EV08: 'flame', EV09: 'train', EV10: 'abacus',
  EV11: 'ice', EV12: 'bag', EV13: 'wave', EV14: 'signDown', EV15: 'ice', EV16: 'drum', EV17: 'building', EV18: 'leaf', EV19: 'beer', EV20: 'clock',
  EV21: 'hardhat', EV22: 'ingot', EV23: 'stormrider', EV24: 'dress', EV25: 'tree', EV26: 'camera', EV27: 'rider', EV28: 'melody', EV29: 'signUp', EV30: 'postcard',
  EV31: 'phone', EV32: 'betel', EV33: 'bowl', EV34: 'chartUp', EV35: 'chartDown', EV36: 'brick', EV37: 'heart', EV38: 'banned', EV39: 'smoke', EV40: 'note',
  EV41: 'cuffs', EV42: 'door', EV43: 'scissors', EV44: 'medicine', EV45: 'bagua', EV46: 'map', EV47: 'festflag', EV48: 'stork', EV49: 'gavel', EV50: 'sun',
  EV51: 'plane', EV52: 'crown', EV53: 'racecar', EV54: 'scooter', EV55: 'phone', EV56: 'deed', EV57: 'phone', EV58: 'tarot', EV59: 'gear', EV60: 'book',
  EV61: 'clock', EV62: 'ticket', EV63: 'wall', EV64: 'loudspeaker', EV65: 'bag', EV66: 'flame', EV67: 'bagua', EV68: 'portal', EV69: 'headdress', EV70: 'lightstick',
  EV71: 'seal', EV72: 'abacus', EV73: 'bolt', EV74: 'siren', EV75: 'puff', EV76: 'tourist', EV77: 'tourflag', EV78: 'wrench', EV79: 'envelope', EV80: 'sun',
  EV81: 'bang', EV82: 'wave', EV83: 'carp', EV84: 'curtain', EV85: 'junk', EV86: 'helm', EV87: 'lute', EV88: 'ticket', EV89: 'plane', EV90: 'cloud',
  EV91: 'trumpet', EV92: 'whistle', EV93: 'cat', EV94: 'drop', EV95: 'tea', EV96: 'stool', EV97: 'pig', EV98: 'lixi', EV99: 'dial', EV100: 'clipboard',
};

/** What a card shows: the tile it sends to, else its print; whose card it is, when it is somebody's. */
export function cardLook(cardId: string): { tile?: string; print: PrintName; character?: string } {
  const card = D.cards[cardId] as { effect?: { tile?: string; character?: string }; needsCharacter?: string } | undefined;
  const tile = card?.effect?.tile && artFor(card.effect.tile);
  const character = card?.needsCharacter ?? card?.effect?.character;
  return { ...(tile ? { tile } : {}), print: CARD_PRINT[cardId] ?? 'card', ...(character ? { character } : {}) };
}
