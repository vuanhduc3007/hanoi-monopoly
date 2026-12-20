/** The hidden passive of Phú thợ điện and Thủy Tinh (`power_pair`): who has it working, and who may read it. */
import { charactersOf, powerPairOf, type PlayerId, type PublicState } from '@hanoi-monopoly/engine';
import type { RoomView } from '../net/protocol';
import { D } from './gameData';

const ruleOf = (character: string | null | undefined) =>
  (character ? D.characters[character]?.passives : undefined)?.find((e) => e.type === 'power_pair');

export interface Pair {
  /** Who brings it: two team-mates, or one player with both characters. */
  players: PlayerId[];
  properties: string[];
  multiplier: number;
}

/** The pair at work in this game, if there is one (a character is at the table once, so never two). */
export function pairAtWork(state: PublicState): Pair | null {
  for (const p of state.players) {
    if (p.bankrupt) continue;
    const pair = powerPairOf(state, p.id, D);
    if (!pair) continue;
    const side = state.players.filter((q) => !q.bankrupt && (q.id === p.id || (p.team != null && q.team === p.team)));
    return { ...pair, players: side.filter((q) => charactersOf(q).some(ruleOf)).map((q) => q.id) };
  }
  return null;
}

/** On the pick screen: both characters are taken on one side (one team, or one player in Song nhân vật). */
export function pairPicked(room: RoomView, id: string): boolean {
  const partner = ruleOf(id)?.partner as string | undefined;
  const holder = (c: string) => room.seats.find((s) => s.character === c || s.second === c);
  const [a, b] = [holder(id), partner ? holder(partner) : undefined];
  return !!a && !!b && (a.id === b.id || (room.settings.teams > 0 && a.team !== null && a.team === b.team));
}
