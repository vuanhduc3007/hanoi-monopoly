import type { GameData, GameEvent } from '@hanoi-monopoly/engine';

const MOVEMENT_ROLLS = ['normal', 'jail', 'reroll', 'overtime', 'thirdDie'];
/** Announcements in the middle of the board that people want to read. */
const TO_READ = ['cardDrawn', 'sicbo', 'sicboRolled', 'landRush', 'groupCompleted'];
/** Skills the board shows in another way; every other one is announced once the pieces stand (client: lib/skillSays.ts). */
export const SHOWN_OTHERWISE = ['arrest', 'self_jail', 'host_sicbo', 'reroll', 'third_die', 'free_build', 'buyout', 'flash_sale', 'buy_mortgaged'];
const announced = (e: GameEvent) =>
  e.type === 'bailout' || e.type === 'revived' || e.type === 'vehicleUpgraded' || e.type === 'stallCleared' || (e.type === 'skillUsed' && !SHOWN_OTHERWISE.includes(String(e.skill)));

/**
 * How long the boards take to play one update: the dice fall, then every piece that moved
 * goes its way at the same time. Computer players wait this long before they act again, or
 * they outrun the screen: the next dice fall while the last piece is still walking.
 */
export function playbackMs(events: GameEvent[], a: GameData['config']['animation']): number {
  let dice = 0;
  const pieces: Record<string, number> = {};
  const add = (e: GameEvent, ms: number) => (pieces[e.player as string] = (pieces[e.player as string] ?? 0) + ms);
  for (const e of events) {
    if (e.type === 'diceRolled' && MOVEMENT_ROLLS.includes(String(e.purpose))) dice = a.diceMs;
    else if (e.type === 'moved') add(e, e.portal || e.rewind ? a.hopMs : Math.min(a.walkMaxMs, Math.abs(e.steps as number) * a.stepMs));
    else if (e.type === 'jailed') add(e, a.arrestMs + a.hopMs);
    else if (e.type === 'promoted' || e.type === 'shuttled') add(e, a.pullMs); // the hop itself is the `moved` after it
  }
  const read = events.some((e) => TO_READ.includes(e.type)) ? a.readMs : 0;
  const said = events.filter(announced).length * a.readMs;
  return Math.max(read, dice + Math.max(0, ...Object.values(pieces)) + said);
}
