/**
 * Who a player is: their character, or two of them in a Song nhân vật game. The traits of
 * both count, and each character's skill keeps its own "used" mark and cooldown.
 */
import type { Ctx } from './ctx';
import { characterFor, type CharacterDef, type TableKind } from './data';
import type { Effect, PlayerState, SkillSlot } from './types';

/** A character in play and where the state of its skill is kept. */
export interface Role {
  id: string;
  def: CharacterDef;
  slot: SkillSlot & { extra?: SkillSlot };
}

/** One skill of a player: whose it is and where its state is kept. */
export interface OwnedSkill {
  id: string;
  skill: CharacterDef['skill'];
  slot: SkillSlot;
}

/** Ids of the player's characters: none, one or two. */
export function charactersOf(p: Pick<PlayerState, 'character' | 'second'>): string[] {
  return [p.character, p.second?.character].filter((x): x is string => !!x);
}

/** Team games and Song nhân vật: characters can have their own numbers for them. */
export function tableKind(c: Ctx): TableKind {
  return {
    teams: c.s.players.some((p) => p.team !== undefined),
    dual: c.s.players.some((p) => p.second),
  };
}

/** The player's characters as they play at this table (none when characters are off). */
export function rolesOf(c: Ctx, p: PlayerState): Role[] {
  if (!c.s.config.characters || !p.character) return [];
  const table = tableKind(c);
  const role = (id: string, slot: Role['slot']): Role => ({ id, slot, def: characterFor(c.d, id, c.s.players.length, table) });
  return p.second ? [role(p.character, p), role(p.second.character, p.second)] : [role(p.character, p)];
}

/** Passives + drawbacks of the player's characters. */
export function traits(c: Ctx, p: PlayerState): Effect[] {
  return rolesOf(c, p).flatMap(({ def }) => [...def.passives, ...def.drawbacks]);
}

export function trait(c: Ctx, p: PlayerState, type: string): Effect | undefined {
  return traits(c, p).find((t) => t.type === type);
}

export function traitsOf(c: Ctx, p: PlayerState, type: string): Effect[] {
  return traits(c, p).filter((t) => t.type === type);
}

/** Every skill of the player: one or two for each character. */
export function skillsOf(c: Ctx, p: PlayerState): OwnedSkill[] {
  return rolesOf(c, p).flatMap(({ id, def, slot }) => [
    { id, skill: def.skill, slot },
    ...(def.extraSkill ? [{ id, skill: def.extraSkill, slot: (slot.extra ??= { skillUsed: false }) }] : []),
  ]);
}

/** The player's skill of this type (no two characters share one), used up or not. */
export function skillOf(c: Ctx, p: PlayerState, type: string): CharacterDef['skill'] | undefined {
  return skillsOf(c, p).find((x) => x.skill.type === type)?.skill;
}

/** The player has this skill and it is ready. */
export function skillAvailable(c: Ctx, p: PlayerState, type: string): boolean {
  return !p.bankrupt && skillsOf(c, p).some((x) => x.skill.type === type && !x.slot.skillUsed);
}

/**
 * One number set by the player's characters. Two of them in a Song nhân vật game both count:
 * each adds its difference from the normal value.
 */
export function combined(normal: number, values: number[]): number {
  return values.reduce((sum, v) => sum + v - normal, normal);
}
