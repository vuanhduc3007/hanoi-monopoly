/** What the skill banner announces: who used which skill on whom, where and for how much. */
import { sideOfTile, type GameEvent } from '@hanoi-monopoly/engine';
import { SKILL_SAYS, skillName, t } from '../i18n/vi';
import type { SoundName } from '../sound/sound';
import { SKILL_SOUND } from './fx';
import { D } from './gameData';

/** Skills the board shows in another way: a banner of their own, the dice, a pop-up (server: pace.ts waits for the rest). */
export const SHOWN_OTHERWISE = ['arrest', 'self_jail', 'host_sicbo', 'reroll', 'third_die', 'free_build', 'buyout', 'flash_sale', 'buy_mortgaged'];

/** It gets the skill banner; the others are played as the pieces stand. */
export const hasBanner = (e: GameEvent): boolean => e.type === 'skillUsed' && !SHOWN_OTHERWISE.includes(String(e.skill));

export interface Announcement {
  /** What it is about: the pictures that go with the banner. */
  event: GameEvent;
  player: string;
  title: string;
  text: string;
  /** Board indexes to light up. */
  tiles: number[];
  /** It is done to the one reading. */
  aimed: boolean;
  sound: SoundName;
  /** PK trực tiếp: what each of the two threw; Đi bão: the one die. */
  dice?: { name: string; dice: number[] }[];
}

/** The tiles an event is about, whatever the skill: a tile, two tiles, a group, a side, a board index. */
function tilesOf(e: GameEvent): number[] {
  const ids = [e.from, e.propertyId].filter((x): x is string => typeof x === 'string' && !!D.ownables[x]);
  if (typeof e.group === 'string') ids.push(...(D.groups[e.group]?.properties ?? []));
  const at = ids.map((id) => D.ownables[id].position);
  if (typeof e.side === 'number') at.push(...D.board.map((x) => x.position).filter((pos) => sideOfTile(D, pos) === e.side));
  if (typeof e.position === 'number') at.push(e.position);
  return [...new Set(at)];
}

/** The announcements of one update, in order (pure — tested). */
export function announcements(
  events: GameEvent[],
  you: string | null,
  name: (id: string) => string,
  ownerOf: (propertyId: string) => string | null | undefined = () => null,
): Announcement[] {
  const out: Announcement[] = [];
  for (const e of events) {
    const player = e.player as string;
    let aimed = false;
    const n = (id: unknown) => {
      if (id !== you) return name(String(id));
      if (id !== player) aimed = true;
      return t.you.toLowerCase();
    };
    const add = (title: string, body: string, sound?: SoundName) => {
      const text = body.charAt(0).toUpperCase() + body.slice(1);
      const pk = e.skill === 'pk_live' ? events.find((x) => x.type === 'pkRolled' && x.player === player) : undefined;
      const dice = pk
        ? [
            { name: name(player), dice: pk.mine as number[] },
            { name: name(pk.target as string), dice: pk.theirs as number[] },
          ]
        : e.skill === 'parade'
          ? [{ name: name(player), dice: [e.die as number] }]
          : undefined;
      const heard = sound ?? (dice && e.skill !== 'parade' ? 'dice' : (SKILL_SOUND[String(e.skill)] ?? (aimed ? 'ask' : 'flip')));
      out.push({ event: e, player, title, text, tiles: tilesOf(e), aimed, sound: heard, ...(dice ? { dice } : {}) });
    };
    if (e.type === 'bailout') add(t.rescue.bailoutTitle, t.rescue.bailout(n(player), e.amount as number), 'drum');
    else if (e.type === 'revived') add(t.rescue.revivedTitle, t.rescue.revived(n(player), e.amount as number), 'drum');
    else if (e.type === 'vehicleUpgraded') add(t.vehicle.title, t.vehicle.body(n(player), e.stage as number), 'drum');
    else if (e.type === 'stallCleared') add(t.stall.clearedTitle, t.stall.cleared(n(player), n(e.host)));
    else if (hasBanner(e)) {
      const say = SKILL_SAYS[String(e.skill)] ?? SKILL_SAYS.other;
      add(`${skillName(e.skill) || t.rescue.skill}!`, say({ e, events, n, owner: ownerOf(String(e.propertyId)) }));
    }
  }
  return out;
}
