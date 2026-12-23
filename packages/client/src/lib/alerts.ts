/** When the game should call a player who may be looking somewhere else. */
import type { GameEvent, PublicState } from '@hanoi-monopoly/engine';
import type { RoomView } from '../net/protocol';
import { currentPlayer, teammates, waitingFor } from './selectors';

export type Alert = 'start' | 'pick' | 'turn' | 'ask' | 'trade' | 'chat';

/** Before the game: the host pressed start, or it is this player's turn to pick a character (pure — tested). */
export function roomAlertsFor(before: RoomView | null, after: RoomView | null): Alert[] {
  const picks = (r: RoomView | null) => !!r?.you && r.phase === 'picking' && r.settings.draft === 'pick' && r.picking?.current === r.you;
  if (picks(after) && !picks(before)) return ['pick'];
  const seated = after?.seats.some((s) => s.id === after.you);
  return before?.phase === 'lobby' && after?.phase !== 'lobby' && seated ? ['start'] : [];
}

/** The game waits for an answer from this player right now. */
function needs(state: PublicState, you: string): boolean {
  const pend = state.pending;
  if (state.status !== 'playing' || !state.players.some((p) => p.id === you && !p.bankrupt)) return false;
  if (pend?.type === 'auction') return pend.eligible.includes(you);
  if (pend?.type === 'sicboBet' || pend?.type === 'marketPick') return pend.waiting.includes(you);
  return waitingFor(state) === you;
}

/** What an update has to call this player for (pure — tested). */
export function alertsFor(before: PublicState | null, after: PublicState, events: GameEvent[], you: string | null): Alert[] {
  if (!you) return [];
  const out: Alert[] = [];
  if (events.some((e) => e.type === 'turnStarted' && e.player === you)) out.push('turn');
  // Asked in somebody else's turn: a bet, an auction, a bill from a card.
  else if (before && currentPlayer(after).id !== you && needs(after, you) && !needs(before, you)) out.push('ask');
  const known = new Set(before?.trades.map((x) => x.id));
  const toMe = (x: { id: string; to: string }) => !known.has(x.id) && (x.to === you || teammates(after, x.to, you));
  if (before && after.trades.some(toMe)) out.push('trade');
  return out;
}
