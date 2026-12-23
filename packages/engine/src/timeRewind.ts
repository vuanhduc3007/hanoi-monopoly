/**
 * Đại Ái Tiên Tôn: turning time back.
 * - Nghịch chuyển quang âm (skill `rewind`): at the end of his own turn, or as he lands on
 *   someone's tile or a tax tile before paying, undo it — back to the tile he started on, the
 *   money that changed hands with him this turn goes back, and he rolls again. Not after
 *   buying, building, mortgaging, a card, a trade or the other character's skill (too much
 *   changed to undo); not from jail, nor in a turn that began there.
 * - Xuân Thu Thiền (passive `revive`, once a game): when he cannot pay a debt even after
 *   selling everything, time turns back instead — that debt is gone and he stands where his
 *   last turn began, with the money he had then. Other debts already queued stay due.
 */
import { useUpSkill } from './characters';
import { emit, fail, getPlayer, isMyTurn, teammates, type Ctx } from './ctx';
import { addActiveEffect } from './effects';
import { skillAvailable, trait } from './roles';
import type { ActiveEffect, PayTarget, PayTask, PlayerState, Task } from './types';

/** Who owns what, at what level, mortgaged or not: any change blocks a rewind. */
function holdings(c: Ctx): string {
  return Object.entries(c.s.ownables)
    .map(([id, o]) => `${id}:${o.owner ?? ''}:${o.level}:${o.works ?? 0}:${o.mortgaged ? 1 : 0}`)
    .join('|');
}

/** The red stamps on idle land: a pass through the start that is turned back leaves none. */
function stampsNow(c: Ctx): Record<string, number> {
  return Object.fromEntries(Object.entries(c.s.ownables).flatMap(([id, o]) => (o.stamps ? [[id, o.stamps]] : [])));
}

/** Everybody else's stall: a visit that is turned back leaves its seat free. */
function stallsNow(c: Ctx, playerId: string): Record<string, NonNullable<PlayerState['stall']>> {
  return Object.fromEntries(c.s.players.flatMap((q) => (q.stall && q.id !== playerId ? [[q.id, { ...q.stall }]] : [])));
}

/** Turn start of a player who may turn time back: remember where it began. */
export function snapshotTurn(c: Ctx, p: PlayerState): void {
  delete c.s.turn.rewind;
  delete p.turnStart;
  const canRevive = !!trait(c, p, 'revive') && !p.reviveUsed;
  const canRewind = skillAvailable(c, p, 'rewind');
  if (canRevive || canRewind) {
    p.turnStart = {
      position: p.position,
      cash: p.cash,
      inJail: p.inJail,
      jailTurns: p.jailTurns,
      debts: (p.debts ?? []).map((d) => ({ ...d })),
      goPasses: p.goPasses,
      lapAdjustUsed: p.lapAdjustUsed,
      adjustUses: p.adjustUses,
      ...(p.luck ? { luck: p.luck } : {}),
    };
  }
  if (canRewind && !p.inJail) {
    c.s.turn.rewind = { player: p.id, holdings: holdings(c), flows: {}, fundPaid: 0, blocked: false, stamps: stampsNow(c), stalls: stallsNow(c, p.id) };
  }
}

/** Money moved between `from` and `to` this turn: keep the ledger a rewind undoes. */
export function recordFlow(c: Ctx, from: string, to: PayTarget, amount: number): void {
  const r = c.s.turn.rewind;
  if (!r || amount <= 0) return;
  if (from === r.player) {
    if (to.kind === 'player') r.flows[to.id] = (r.flows[to.id] ?? 0) + amount;
    else if (to.kind === 'fund') recordFund(c, from, amount);
  } else if (to.kind === 'player' && to.id === r.player) {
    r.flows[from] = (r.flows[from] ?? 0) - amount;
  }
}

/** He put `amount` into the Quỹ this turn (negative: took it out). */
export function recordFund(c: Ctx, playerId: string, amount: number): void {
  const r = c.s.turn.rewind;
  if (r?.player === playerId) r.fundPaid += amount;
}

/** A waiting Nâng đỡ was used up on `payer`: a rewind lets it wait again. */
export function recordPromote(c: Ctx, payer: string, e: ActiveEffect): void {
  const r = c.s.turn.rewind;
  if (r?.player === payer) (r.promoted ??= []).push(e);
}

/** Part of what `payer` paid `owner` went on to `host` (a solar panel): a rewind takes it back from there. */
export function splitFlow(c: Ctx, payer: string, owner: string, host: string, amount: number): void {
  const r = c.s.turn.rewind;
  if (!r || r.player !== payer || amount <= 0) return;
  r.flows[owner] = (r.flows[owner] ?? 0) - amount;
  if (host !== payer) r.flows[host] = (r.flows[host] ?? 0) + amount;
}

/**
 * Something a rewind cannot undo happened to him this turn (card, trade, his other skill),
 * or to a teammate, whose wallet is his own.
 */
export function blockRewind(c: Ctx, playerId: string): void {
  const r = c.s.turn.rewind;
  if (r && (r.player === playerId || teammates(c, r.player, playerId))) r.blocked = true;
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
  if (!isMyTurn(c, p.id)) return 'notEnd';
  if (!atPayment(c, p) && (c.s.pending || c.s.turn.phase !== 'end')) return 'notEnd';
  if (p.inJail || p.turnStart?.inJail) return 'jail';
  // No record of the turn: a card readied the skill halfway through it.
  if (!r || r.player !== p.id || !p.turnStart) return 'changed';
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
    // A teammate's share is in the wallet they have in common, set back below.
    if (q.bankrupt || net === 0 || teammates(c, id, p.id)) continue;
    q.cash += net > 0 ? -Math.min(net, Math.max(0, q.cash)) : -net;
  }
  c.s.fund = Math.max(0, c.s.fund - r.fundPaid);
  const back = start.cash - p.cash;
  p.cash += back;
  const from = p.position;
  p.position = start.position;
  p.doublesCount = 0;
  if (start.debts) {
    const debts = start.debts.filter((d) => !getPlayer(c, d.to).bankrupt);
    if (debts.length) p.debts = debts;
    else delete p.debts;
  }
  p.goPasses = start.goPasses ?? p.goPasses;
  p.lapAdjustUsed = start.lapAdjustUsed ?? p.lapAdjustUsed;
  p.adjustUses = start.adjustUses ?? p.adjustUses;
  if (start.luck) p.luck = start.luck;
  else delete p.luck;
  for (const [id, own] of Object.entries(c.s.ownables)) {
    if (r.stamps?.[id]) own.stamps = r.stamps[id];
    else delete own.stamps;
  }
  for (const [id, stall] of Object.entries(r.stalls ?? {})) getPlayer(c, id).stall = stall;
  c.s.turn.phase = 'roll';
  c.s.turn.extraRoll = false;
  delete c.s.turn.rewind;
  useUpSkill(c, p, 'rewind');
  emit(c, 'skillUsed', { player: p.id, skill: 'rewind', from, to: start.position, cash: back });
  emit(c, 'moved', { player: p.id, from, to: start.position, steps: 0, rewind: true });
  for (const { uid: _uid, ...e } of r.promoted ?? []) {
    const waiting = c.s.activeEffects.some((x) => x.effect.type === 'promote' && x.activator === e.activator);
    if (!waiting && !getPlayer(c, e.activator).bankrupt) addActiveEffect(c, e);
  }
}

/** What is left of the walk a revived player was on; payments and everybody else's tasks are not. */
function ofHisWalk(t: Task, playerId: string): boolean {
  switch (t.t) {
    case 'move':
    case 'moveTo':
    case 'land':
    case 'rent':
    case 'tax':
    case 'drawCard':
    case 'offerBuy':
      return t.player === playerId;
    case 'leaveJail': // after the last failed roll; an amnesty (`how`) still counts
      return t.player === playerId && !t.how;
    default:
      return false;
  }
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
  // Saved by an older version (no `inJail`): still on his tile, he stays as he is.
  p.inJail = start.inJail ?? (p.inJail && from === start.position);
  p.jailTurns = start.jailTurns ?? (p.inJail ? p.jailTurns : 0);
  // A loan that vanished here is not owed again after a rewind later this turn.
  const { to } = task;
  if (task.reason === 'loanRepay' && to.kind === 'player') start.debts = start.debts?.filter((d) => d.to !== to.id);
  c.s.queue = c.s.queue.filter((t) => !ofHisWalk(t, p.id));
  emit(c, 'revived', { player: p.id, amount: task.amount, to: start.position });
  if (from !== start.position) emit(c, 'moved', { player: p.id, from, to: start.position, steps: 0, rewind: true });
  return true;
}
