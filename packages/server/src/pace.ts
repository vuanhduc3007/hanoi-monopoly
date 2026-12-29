import type { GameData, GameEvent } from '@hanoi-monopoly/engine';

const MOVEMENT_ROLLS = ['normal', 'jail', 'reroll', 'overtime', 'thirdDie'];
/** Announcements in the middle of the board that people want to read. */
const TO_READ = ['cardDrawn', 'sicboRolled', 'landRush', 'groupCompleted'];
/** Money or land changes hands, or somebody's luck does: a label or a stamp says who, how much and why. */
const TO_LOOK_AT = [
  'payment', 'gain', 'salary', 'rentBonus', 'commission', 'rentWaived', 'fundCollected', 'loan', 'debt', 'skillTriggered', 'idleTaxed', 'badLuck',
  'purchased', 'marketBought', 'marketSold', 'marketClosed', 'forceBought', 'mortgageBought', 'auctionEnded', 'tradeAccepted',
  'jailed', 'leftJail', 'stayedInJail', 'goToJailIgnored', 'cardKept', 'cardImmune', 'freeStop', 'bankrupt', 'surrendered', 'teamSurrendered',
];
/** Often several in a row, and each is plain at a glance. */
const AT_A_GLANCE = ['built', 'buildingSold', 'mortgaged', 'unmortgaged', 'auctionStarted', 'marketPicked'];
/** Without a banner, but with a scene on the board all the same. */
const PLAYED_ON_THE_SPOT = ['free_build', 'buyout', 'flash_sale', 'buy_mortgaged'];
/** Skills the board shows in another way; every other one is announced once the pieces stand (client: lib/skillSays.ts). */
export const SHOWN_OTHERWISE = ['arrest', 'self_jail', 'host_sicbo', 'reroll', 'third_die', 'free_build', 'buyout', 'flash_sale', 'buy_mortgaged'];
const announced = (e: GameEvent) =>
  e.type === 'bailout' || e.type === 'revived' || e.type === 'vehicleUpgraded' || e.type === 'stallCleared' || (e.type === 'skillUsed' && (!SHOWN_OTHERWISE.includes(String(e.skill)) || PLAYED_ON_THE_SPOT.includes(String(e.skill))));

/**
 * How long the boards take to play one update and people to follow it: the dice fall, every
 * piece that moved goes its way at the same time, then what came of it is shown. Computer
 * players wait this long before they act again, or they outrun the screen, and the people.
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
  const has = (types: string[]) => events.some((e) => types.includes(e.type));
  const read = has(TO_READ) ? a.cardMs : has(['sicbo']) ? a.readMs : 0;
  const said = events.filter(announced).length * a.readMs;
  // Shown together once the pieces stand, and still up while a banner is read: the longest counts.
  const after = Math.max(
    said,
    has(TO_LOOK_AT) ? a.lookMs : 0,
    has(AT_A_GLANCE) ? a.glanceMs : 0,
    has(['moved']) ? a.arriveMs : 0,
    has(['turnStarted']) ? a.turnMs : 0,
  );
  return Math.max(read, dice + Math.max(0, ...Object.values(pieces)) + after);
}
