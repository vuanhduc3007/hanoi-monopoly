/**
 * Đại Ái Tiên Tôn: turning time back.
 * - Nghịch chuyển quang âm (skill `rewind`): at the end of his own turn, or as he lands on
 *   someone's tile or a tax tile before paying, undo it — back to the tile he started on, the
 *   money that changed hands with him this turn goes back, and he rolls again. Not after
 *   buying, building, mortgaging, a card, a trade or the other character's skill (too much
 *   changed to undo); not from jail.
 * - Xuân Thu Thiền (passive `revive`, once a game): when he cannot pay a debt even after
 *   selling everything, time turns back instead — the debt is gone and he stands where his
 *   last turn began, with the money he had then.
 */
import { useUpSkill } from './characters';
import { emit, fail, getPlayer, type Ctx } from './ctx';
import { skillAvailable, trait } from './roles';
import type { PayTarget, PayTask, PlayerState } from './types';

/** Who owns what, at what level, mortgaged or not: any change blocks a rewind. */
function holdings(c: Ctx): string {
  return Object.entries(c.s.ownables)
    .map(([id, o]) => `${id}:${o.owner ?? ''}:${o.level}:${o.works ?? 0}:${o.mortgaged ? 1 : 0}`)
    .join('|');
}

/** Turn start of a player who may turn time back: remember where it began. */
export function snapshotTurn(c: Ctx, p: PlayerState): void {
  delete c.s.turn.rewind;
  const canRevive = !!trait(c, p, 'revive') && !p.reviveUsed;
  const canRewind = skillAvailable(c, p, 'rewind');
  if (canRevive || canRewind) p.turnStart = { position: p.position, cash: p.cash };
  if (canRewind) {
    c.s.turn.rewind = { player: p.id, holdings: holdings(c), flows: {}, fundPaid: 0, blocked: false };
  }
}

/** Money moved between `from` and `to` this turn: keep the ledger a rewind undoes. */
export function recordFlow(c: Ctx, from: string, to: PayTarget, amount: number): void {
  const r = c.s.turn.rewind;
  if (!r || amount <= 0) return;
  if (from === r.player) {
    if (to.kind === 'player') r.flows[to.id] = (r.flows[to.id] ?? 0) + amount;
    else if (to.kind === 'fund') r.fundPaid += amount;
  } else if (to.kind === 'player' && to.id === r.player) {
    r.flows[from] = (r.flows[from] ?? 0) - amount;
  }
}

/** Part of what `payer` paid `owner` went on to `host` (a solar panel): a rewind takes it back from there. */
export function splitFlow(c: Ctx, payer: string, owner: string, host: string, amount: number): void {
  const r = c.s.turn.rewind;
  if (!r || r.player !== payer || amount <= 0) return;
  r.flows[owner] = (r.flows[owner] ?? 0) - amount;
  if (host !== payer) r.flows[host] = (r.flows[host] ?? 0) + amount;
}

/** Something a rewind cannot undo happened to him this turn (card, trade, his other skill). */
export function blockRewind(c: Ctx, playerId: string): void {
  if (c.s.turn.rewind?.player === playerId) c.s.turn.rewind.blocked = true;
}

export type RewindBlock = 'notReady' | 'notEnd' | 'jail' | 'changed';

const REWIND_TEXT: Record<RewindBlock, string> = {
  notReady: 'Skill not ready',
  notEnd: 'Only at the end of your own turn',
  jail: 'Not from jail',
  changed: 'Too much changed this turn',
};

/** He stands on someone's tile or a tax tile and has not paid yet: he may turn back instead of paying. */
function atPayment(c: Ctx, p: PlayerState): boolean {
  const pend = c.s.pending;
  return (pend?.type === 'payRent' || pend?.type === 'payTax') && pend.player === p.id;
}

/** Why the rewind is not possible now (codes the client explains), or null. */
export function rewindBlock(c: Ctx, p: PlayerState): RewindBlock | null {
  const r = c.s.turn.rewind;
  if (!skillAvailable(c, p, 'rewind')) return 'notReady';
  if (!r || r.player !== p.id || !p.turnStart) return 'notEnd';
  if (!atPayment(c, p) && (c.s.pending || c.s.turn.phase !== 'end')) return 'notEnd';
  if (p.inJail) return 'jail';
  if (r.blocked || holdings(c) !== r.holdings) return 'changed';
  return null;
}

export function useRewind(c: Ctx, p: PlayerState): void {
  const why = rewindBlock(c, p);
  if (why) fail(REWIND_TEXT[why]);
  const r = c.s.turn.rewind!;
  const start = p.turnStart!;
  // Turned back before paying: it is never paid and the rest of the move is dropped.
  if (atPayment(c, p)) {
    c.s.pending = null;
    c.s.queue = [];
  }
  // Money he paid others comes back (as far as they still have it); money they paid him goes back.
  for (const [id, net] of Object.entries(r.flows)) {
    const q = getPlayer(c, id);
    if (q.bankrupt || net === 0) continue;
    q.cash += net > 0 ? -Math.min(net, Math.max(0, q.cash)) : -net;
  }
  if (r.fundPaid > 0) c.s.fund -= Math.min(r.fundPaid, c.s.fund);
  const back = start.cash - p.cash;
  p.cash += back;
  const from = p.position;
  p.position = start.position;
  p.doublesCount = 0;
  c.s.turn.phase = 'roll';
  c.s.turn.extraRoll = false;
  delete c.s.turn.rewind;
  useUpSkill(c, p, 'rewind');
  emit(c, 'skillUsed', { player: p.id, skill: 'rewind', from, to: start.position, cash: back });
  emit(c, 'moved', { player: p.id, from, to: start.position, steps: 0, rewind: true });
}

/**
 * Xuân Thu Thiền: called when the debtor cannot pay even after selling everything.
 * Returns true when time turned back (the debt is dropped).
 */
export function tryRevive(c: Ctx, p: PlayerState, task: PayTask): boolean {
  if (!trait(c, p, 'revive') || p.reviveUsed || !p.turnStart) return false;
  p.reviveUsed = true;
  const start = p.turnStart;
  const from = p.position;
  p.cash += Math.max(0, start.cash - p.cash);
  p.position = start.position;
  emit(c, 'revived', { player: p.id, amount: task.amount, to: start.position });
  if (from !== start.position) emit(c, 'moved', { player: p.id, from, to: start.position, steps: 0, rewind: true });
  return true;
}
