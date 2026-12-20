import { defaultData, type GameData } from './data';

/**
 * Raise this by hand when an older page could not follow the game any more although the ids
 * below stayed the same: a new kind of decision, event or action it has to understand.
 */
const PROTOCOL = 1;

/**
 * What a page must have in common with its server: the messages they speak, and which
 * characters and cards exist. A page without the new characters cannot even draw them, so the
 * server turns it away at the door. Numbers do not count: an older page that shows an older
 * price still plays.
 */
export function gameVersion(d: GameData = defaultData): string {
  const ids = [...Object.keys(d.characters), ...Object.keys(d.cards)].sort().join(' ');
  let hash = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < ids.length; i++) hash = Math.imul(hash ^ ids.charCodeAt(i), 0x01000193) >>> 0;
  return `${PROTOCOL}-${hash.toString(36)}`;
}
