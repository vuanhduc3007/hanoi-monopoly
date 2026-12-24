import {
  build,
  buildBlock,
  buyMortgaged,
  mortgageBuyBlock,
  mortgageSplit,
  type MortgageBuyBlock,
  freeBuildBlock,
  moveHouseBlock,
  proposeBlock,
  type BuildBlock,
  type ProposeBlock,
  type MoveHouseBlock,
  cancelTrade,
  mortgage,
  proposeTrade,
  resolveInheritedMortgage,
  respondTrade,
  sellBuilding,
  unmortgage,
  unmortgageCost,
} from './assets';
import { rewindBlock, useRewind, type RewindBlock } from './timeRewind';
import {
  chooseCard,
  revealCard,
  execDrawCard,
  execEffect,
  execResolveCard,
  execReturnCard,
  resolveEventCancel,
} from './cards';
import {
  adjustRule,
  canOwn,
  flashSalePrice,
  onDoubles,
  onPurchase,
  onTurnEnd,
  onTurnStart,
  ownerRentFactor,
  useUpSkill,
  postRollOptions,
  staysInJail,
  requireSkill,
  salaryFor,
  startingCash,
  taxAmount,
  powerPair,
} from './characters';
import {
  activePlayers,
  type Ctx,
  currentPlayer,
  emit,
  fail,
  getPlayer,
  groupHasBuildings,
  sideHasBuildings,
  groupProperties,
  hotelLevel,
  isMyTurn,
  ownedBySide,
  jailMaxTurns,
  opponentsOf,
  pushFront,
  openTeamWallets,
  syncRedeem,
  syncTeamCash,
  teammates,
} from './ctx';
import { dataFor, defaultData, type GameData } from './data';
import { concertSells, concertTicket, shuttleTo, tourGuests } from './detours';
import { addActiveEffect, boardSide, singleDieActive, tileClosed } from './effects';
import { borrow, forcedLoan, loanOffer, type LoanOffer } from './loans';
import {
  checkTeamSurrender,
  declareBankruptcy,
  execPay,
  finishGame,
  gain,
  liquidationValue,
  payTask,
  settleDebt,
  score,
  surrender,
  voteTeamSurrender,
} from './money';
import {
  bid,
  buy,
  closeAuction,
  declineBuy,
  execAuction,
  execGain,
  chooseJail,
  execGoToJail,
  execLand,
  execMove,
  execMoveTo,
  execOfferBuy,
  execTax,
  leaveJail,
} from './movement';
import { execRent, landRushFactor, landRushSteps, landRushStepsOn, listedRent, loneSteps, quoteRent, type RentQuote } from './rent';
import { speculation } from './speculation';
import { forecloseBlock, forecloseFloor, idleDue, idleRule, syncStamps, type ForecloseBlock } from './idleLand';
import { buyAtMarket, looseTiles, marketBlock, marketChoices, openMarket, pickForMarket, settlePicks, tiedUp, timeoutPicks } from './market';
import { openStall, paradeCrowd, paradeRolls, paradeStop, runParade, stallTakes } from './street';
import { drivenNow, shown, throwDice, throwEvent, upgradeVehicles, vehicleAt, vehicleOdds, vehiclesOf, type Vehicle } from './vehicle';
import { skillOf, skillsOf, trait } from './roles';
import { openSicbo, placeBet, resolveGamble, timeoutBet } from './sicbo';
import { rollDice, rollDie, shuffle } from './rng';
import { forceBuy, forceBuyBlock, forceBuyPrice, forceBuyRule, nextWorksCost, worksLevel, worksRule, type ForceBuyBlock } from './works';
import type {
  Action,
  ActionResult,
  ActiveEffect,
  Effect,
  GameConfig,
  GameEvent,
  GameState,
  Pending,
  PlayerId,
  PlayerState,
  Task,
} from './types';

// ---------------------------------------------------------------- setup

export interface NewPlayer {
  id: PlayerId;
  name?: string;
  character?: string | null;
  /** Song nhân vật: a second character. Everybody has one, or nobody. */
  second?: string | null;
  /** Team games: every player has a team number, at least two different ones. */
  team?: number;
}

export interface CreateGameOptions {
  /** In turn order (see rollTurnOrder). */
  players: NewPlayer[];
  seed: number;
  config?: Partial<GameConfig>;
  /** Cards drawn in the same room's last games, oldest first: they start at the bottom of their decks. */
  recentCards?: string[];
}

export function defaultConfig(d: GameData): GameConfig {
  const { characters, scholarshipFund, buildingLimit, landRush } = d.config.room.defaults;
  return { characters, scholarshipFund, buildingLimit, landRush };
}

export function createGame(opts: CreateGameOptions, data?: GameData): ActionResult {
  const config: GameConfig = { ...defaultConfig(defaultData), ...opts.config };
  const d = data ?? dataFor(config.board);
  config.board = d.id;
  const { minPlayers } = d.config.room;
  const maxPlayers = Math.min(d.maxPlayers, d.config.room.maxPlayers);
  if (opts.players.length < minPlayers || opts.players.length > maxPlayers) {
    fail(`Need ${minPlayers}-${maxPlayers} players on this board`);
  }
  const teams = opts.players.map((p) => p.team);
  if (teams.some((t) => t !== undefined)) {
    if (teams.some((t) => !Number.isInteger(t))) fail('Every player needs a team');
    if (new Set(teams).size < 2) fail('Need at least two teams');
  }
  const dual = config.characters && opts.players.some((p) => p.second);
  const picks = opts.players.map((p) =>
    config.characters ? [p.character, p.second].filter((x): x is string => !!x) : [],
  );
  const chars = picks.flat();
  if (new Set(chars).size !== chars.length) fail('Characters must be unique');
  for (const ch of chars) if (!d.characters[ch]) fail(`Unknown character ${ch}`);
  if (dual && picks.some((x) => x.length !== 2)) fail('Everybody plays two characters, or nobody does');
  const table = { teams: opts.players.some((p) => p.team !== undefined), dual };
  const s: GameState = {
    seed: opts.seed >>> 0,
    rng: opts.seed >>> 0,
    config,
    players: opts.players.map((p, i) => ({
      id: p.id,
      name: p.name ?? p.id,
      character: picks[i][0] ?? null,
      cash: startingCash(d, picks[i], opts.players.length, table),
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailCards: [],
      bankrupt: false,
      skillUsed: false,
      ...(picks[i][1] ? { second: { character: picks[i][1], skillUsed: false } } : {}),
      goPasses: 0,
      lapAdjustUsed: false,
      adjustUses: 0,
      doublesCount: 0,
      ...(p.team !== undefined ? { team: p.team } : {}),
    })),
    turn: { current: 0, number: 1, round: 1, phase: 'roll', dice: null, extraRoll: false },
    ownables: Object.fromEntries(
      Object.keys(d.ownables).map((id) => [id, { owner: null, mortgaged: false, level: 0 }]),
    ),
    decks: { chance: [], community: [], event: [] },
    fund: d.config.fund.start,
    activeEffects: [],
    pending: null,
    queue: [],
    trades: [],
    nextUid: 1,
    bankruptOrder: [],
    status: 'playing',
    winner: null,
    ranking: null,
    riggedDice: [],
  };
  for (const deck of ['chance', 'community', 'event'] as const) {
    // Cards about a character are in play only when somebody plays that character.
    const ids = d.decks[deck].filter((x) => !x.needsCharacter || chars.includes(x.needsCharacter)).map((x) => x.id);
    s.decks[deck] = recentLast(shuffle(s, ids), opts.recentCards ?? []);
  }
  const c: Ctx = { s, ev: [], d };
  emit(c, 'gameCreated', { seed: s.seed, config });
  openTeamWallets(c);
  for (const p of s.players) openStall(c, p);
  startTurn(c);
  syncTeamCash(c);
  return { state: s, events: c.ev };
}

/**
 * The cards this room saw last go to the bottom of a shuffled deck: the latest ones, at most
 * half of it (the rest stays a fair draw).
 */
function recentLast(deck: string[], recent: string[]): string[] {
  const seen = new Set(recent.filter((id) => deck.includes(id)).slice(-Math.floor(deck.length / 2)));
  return [...deck.filter((id) => !seen.has(id)), ...deck.filter((id) => seen.has(id))];
}

/**
 * Team games: reorder a rolled turn order so teams alternate. Teams go in the order their
 * best roller appears; inside a team the rolled order is kept. Uneven teams simply run out.
 */
export function interleaveTeams(order: PlayerId[], teamOf: (id: PlayerId) => number): PlayerId[] {
  const queues = new Map<number, PlayerId[]>();
  for (const id of order) {
    const t = teamOf(id);
    if (!queues.has(t)) queues.set(t, []);
    queues.get(t)!.push(id);
  }
  const out: PlayerId[] = [];
  while (out.length < order.length) {
    for (const q of queues.values()) {
      const id = q.shift();
      if (id !== undefined) out.push(id);
    }
  }
  return out;
}

/** Opening roll helper: highest 2-dice total first; ties re-roll among themselves. */
export function rollTurnOrder(ids: PlayerId[], seed: number): { order: PlayerId[]; rolls: Record<string, number[][]> } {
  const tmp = { rng: seed >>> 0, riggedDice: [] as number[] } as unknown as GameState;
  const rolls: Record<string, number[][]> = Object.fromEntries(ids.map((id) => [id, []]));
  const rank = (group: PlayerId[]): PlayerId[] => {
    if (group.length <= 1) return group;
    const totals = new Map<PlayerId, number>();
    for (const id of group) {
      const dice = rollDice(tmp, 2);
      rolls[id].push(dice);
      totals.set(id, dice[0] + dice[1]);
    }
    const distinct = [...new Set(totals.values())].sort((a, b) => b - a);
    return distinct.flatMap((v) => rank(group.filter((id) => totals.get(id) === v)));
  };
  return { order: rank(ids), rolls };
}

// ---------------------------------------------------------------- core loop

export function applyAction(state: GameState, action: Action, d?: GameData): ActionResult {
  return applyActionInPlace(JSON.parse(JSON.stringify(state)), action, d);
}

/**
 * Same as applyAction but mutates `state` (no clone) — for the simulator and
 * bots only. If it throws, `state` may be partially modified: only use it for
 * actions known to be legal, or on a state you can throw away.
 */
export function applyActionInPlace(s: GameState, action: Action, data?: GameData): ActionResult {
  const c: Ctx = { s, ev: [], d: data ?? dataFor(s.config.board) };
  if (s.status === 'over') fail('Game is over');
  const before = fullGroups(c);
  dispatch(c, action);
  settlePicks(c);
  syncTeamCash(c);
  run(c);
  // A team that agreed to surrender leaves as soon as none of its members is mid-decision.
  if (checkTeamSurrender(c)) {
    settlePicks(c);
    syncTeamCash(c);
    run(c);
  }
  syncRedeem(c);
  syncStamps(c);
  announceGroups(c, before);
  return { state: s, events: c.ev };
}

/** Every colour group a side holds whole: group → owner of its first tile. */
function fullGroups(c: Ctx): Map<string, string> {
  const out = new Map<string, string>();
  for (const [g, def] of Object.entries(c.d.groups)) {
    const owner = c.s.ownables[def.properties[0]]?.owner;
    if (owner && !getPlayer(c, owner).bankrupt && def.properties.every((id) => ownedBySide(c, id, owner))) out.set(g, owner);
  }
  return out;
}

/**
 * ĐỦ BỘ: a side holds a colour group whole that it did not hold before this action (bought,
 * won at auction, traded, inherited…). Not when time was turned back: that only gives back.
 */
function announceGroups(c: Ctx, before: Map<string, string>): void {
  if (c.s.status !== 'playing' || c.ev.some((e) => e.type === 'revived' || (e.type === 'skillUsed' && e.skill === 'rewind'))) return;
  for (const [g, owner] of fullGroups(c)) {
    const was = before.get(g);
    if (was && (was === owner || teammates(c, was, owner))) continue;
    emit(c, 'groupCompleted', { player: owner, group: g });
  }
}

function run(c: Ctx): void {
  for (;;) {
    while (c.s.status === 'playing' && !c.s.pending && c.s.queue.length > 0) {
      execTask(c, c.s.queue.shift()!);
      syncTeamCash(c);
    }
    if (c.s.status !== 'playing' || c.s.pending || c.s.queue.length > 0) return;
    if (currentPlayer(c).bankrupt) {
      advanceTurn(c);
      syncTeamCash(c);
      continue;
    }
    return;
  }
}

function execTask(c: Ctx, t: Task): void {
  switch (t.t) {
    case 'pay':
      return execPay(c, t);
    case 'move':
      return execMove(c, getPlayer(c, t.player), t.steps, t.ctx);
    case 'moveTo':
      return execMoveTo(c, getPlayer(c, t.player), t.position, t.ctx);
    case 'land':
      return execLand(c, getPlayer(c, t.player), t.ctx);
    case 'rent':
      return execRent(c, getPlayer(c, t.player), t.propertyId, t.ctx);
    case 'tax':
      return execTax(c, getPlayer(c, t.player), t.ref);
    case 'drawCard':
      return execDrawCard(c, getPlayer(c, t.player), t.deck);
    case 'resolveCard':
      return execResolveCard(c, t.player, t.cardId, t.exempt);
    case 'effect':
      return execEffect(c, t.player, t.cardId, t.effect, t.exempt);
    case 'returnCard':
      return execReturnCard(c, t.cardId);
    case 'goToJail':
      return execGoToJail(c, getPlayer(c, t.player), t.asked);
    case 'leaveJail':
      return leaveJail(c, getPlayer(c, t.player), t.how ?? 'fine');
    case 'offerBuy':
      return execOfferBuy(c, getPlayer(c, t.player), t.propertyId);
    case 'auction':
      return execAuction(c, t.propertyId, t.seller, t.floor);
    case 'gain':
      return execGain(c, getPlayer(c, t.player), t.amount, t.reason);
    case 'inheritMortgage':
      c.s.pending = { type: 'inheritMortgage', player: t.player, propertyId: t.propertyId };
      emit(c, 'decisionRequired', { decision: 'inheritMortgage', player: t.player, propertyId: t.propertyId });
      return;
    case 'afterRoll': {
      const p = getPlayer(c, t.player);
      if (p.bankrupt) return;
      c.s.turn.phase = c.s.turn.extraRoll && !p.inJail ? 'roll' : 'end';
      return;
    }
  }
}

function startTurn(c: Ctx): void {
  const p = currentPlayer(c);
  c.s.turn.phase = 'roll';
  c.s.turn.dice = null;
  c.s.turn.extraRoll = false;
  onTurnStart(c, p);
  emit(c, 'turnStarted', { player: p.id, turn: c.s.turn.number, inJail: p.inJail });
}

function advanceTurn(c: Ctx): void {
  if (!currentPlayer(c).bankrupt) onTurnEnd(c, currentPlayer(c));
  // His mortgaged land: one more of his own turns went by without redeeming it. (A tile
  // mortgaged or received during this very turn does not count it.)
  syncRedeem(c);
  const ending = currentPlayer(c).id;
  for (const own of Object.values(c.s.ownables)) {
    if (own.redeem?.owner === ending && own.redeem.since < c.s.turn.number) own.redeem.turns += 1;
  }
  const n = c.s.players.length;
  const last = c.s.turn.current;
  let idx = last;
  for (let i = 0; i < n; i++) {
    idx = (idx + 1) % n;
    if (!c.s.players[idx].bankrupt) break;
  }
  c.s.turn.current = idx;
  c.s.turn.number += 1;
  if (idx <= last) nextRound(c);
  delete c.s.turn.offeredTo;
  delete c.s.turn.mortgageBuys;
  startTurn(c);
}

/** The turn is back at the top of the table. Sốt đất is announced when it raises the rents. */
function nextRound(c: Ctx): void {
  const before = landRushFactor(c);
  c.s.turn.round += 1;
  const factor = landRushFactor(c);
  if (factor !== before) emit(c, 'landRush', { factor, round: c.s.turn.round });
  upgradeVehicles(c);
}

// ---------------------------------------------------------------- rolling

function requireTurn(c: Ctx, playerId: PlayerId): PlayerState {
  if (!isMyTurn(c, playerId)) fail('Not your turn');
  return getPlayer(c, playerId);
}

function requireFree(c: Ctx): void {
  if (c.s.pending) fail(`Waiting for decision: ${c.s.pending.type}`);
}

function doRoll(c: Ctx, p: PlayerState): void {
  if (c.s.turn.phase !== 'roll') fail('Cannot roll now');
  const context = p.inJail ? 'jail' : 'normal';
  // Bãi giữ xe: everybody throws two dice, whatever they drive.
  const vehicle = context === 'normal' ? drivenNow(c, p) : -1;
  const t = context === 'normal' ? throwDice(c, p, vehicle) : { dice: rollDice(c.s, 2) };
  delete p.gear;
  c.s.turn.dice = shown(t);
  emit(c, 'diceRolled', { player: p.id, ...throwEvent(t), purpose: context, ...(vehicle >= 0 ? { vehicle } : {}) });
  settleRoll(c, p, {
    type: 'postRoll',
    player: p.id,
    dice: t.dice,
    context,
    ...(t.extra === undefined ? {} : { extra: t.extra }),
    ...(vehicle >= 0 ? { vehicle } : {}),
  });
}

type PostRoll = Extract<Pending, { type: 'postRoll' }>;

/** What the player may still do to the roll (±1, again, a third die); nothing: he moves. */
function settleRoll(c: Ctx, p: PlayerState, roll: PostRoll): void {
  const opts = postRollOptions(c, p, roll);
  if (opts.adjust || opts.reroll || opts.thirdDie) {
    c.s.pending = roll;
    emit(c, 'decisionRequired', { decision: 'postRoll', player: p.id, ...opts });
    return;
  }
  c.s.pending = null;
  commitRoll(c, p, roll, 0);
}

/** Doubles are the first two dice: Bay nhanh's third one only adds steps. */
function commitRoll(c: Ctx, p: PlayerState, { dice, context, extra = 0 }: PostRoll, adjust: number): void {
  const steps = dice.reduce((a, b) => a + b, 0) + adjust + extra;
  const doubles = dice.length === 2 && dice[0] === dice[1];
  if (doubles) onDoubles(c);
  const tasks: Task[] = [];
  c.s.turn.extraRoll = false;
  c.s.turn.phase = 'end'; // until afterRoll decides on another roll
  if (context === 'jail') {
    if (doubles) {
      leaveJail(c, p, 'doubles');
      tasks.push({ t: 'move', player: p.id, steps });
    } else {
      p.jailTurns += 1;
      if (p.jailTurns >= jailMaxTurns(c)) {
        tasks.push(payTask(p.id, { kind: 'fund' }, c.d.economy.jailFine, 'jail', 'jailFine'));
        tasks.push({ t: 'leaveJail', player: p.id });
        tasks.push({ t: 'move', player: p.id, steps });
      } else {
        emit(c, 'stayedInJail', { player: p.id, attempts: p.jailTurns });
      }
    }
  } else if (doubles) {
    p.doublesCount += 1;
    if (p.doublesCount >= 3) {
      emit(c, 'tripleDoubles', { player: p.id });
      if (c.d.cardRules.tripleDoubleDrawsEvent) tasks.push({ t: 'drawCard', player: p.id, deck: 'event' });
      tasks.push({ t: 'goToJail', player: p.id });
    } else {
      c.s.turn.extraRoll = true;
      tasks.push({ t: 'move', player: p.id, steps });
    }
  } else {
    tasks.push({ t: 'move', player: p.id, steps });
  }
  tasks.push({ t: 'afterRoll', player: p.id });
  pushFront(c, ...tasks);
}

function requirePostRoll(c: Ctx, p: PlayerState) {
  const pend = c.s.pending;
  if (pend?.type !== 'postRoll' || pend.player !== p.id) fail('No roll to adjust');
  return pend;
}

// ---------------------------------------------------------------- skills

function useSkill(c: Ctx, p: PlayerState, a: Extract<Action, { type: 'useSkill' }>): void {
  const skills = skillsOf(c, p);
  const role = a.skill === undefined ? skills[0] : skills.find((x) => x.skill.type === a.skill);
  if (!role) fail('No such skill');
  const sk = role.skill;
  requireSkill(c, p, sk.type);
  const pend = c.s.pending;
  switch (sk.type) {
    case 'reroll': {
      const pr = requirePostRoll(c, p);
      useUpSkill(c, p, sk.type);
      // A vehicle throws all its dice again; Bay nhanh's third die stays as it fell.
      const again = pr.vehicle === undefined ? { dice: rollDice(c.s, pr.dice.length) } : throwDice(c, p, pr.vehicle);
      const t = { ...(pr.extra === undefined ? {} : { extra: pr.extra }), ...again };
      c.s.turn.dice = shown(t);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      emit(c, 'diceRolled', { player: p.id, ...throwEvent(t), purpose: 'reroll', ...(pr.vehicle === undefined ? {} : { vehicle: pr.vehicle }) });
      return settleRoll(c, p, { ...pr, dice: t.dice, ...(t.extra === undefined ? {} : { extra: t.extra }) });
    }
    case 'third_die': {
      // Bay nhanh: having seen the roll, one more die on top.
      const pr = requirePostRoll(c, p);
      if (!postRollOptions(c, p, pr).thirdDie) fail('No third die on this roll');
      useUpSkill(c, p, sk.type);
      const extra = rollDie(c.s);
      c.s.turn.dice = [...pr.dice, extra];
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, amount: extra });
      emit(c, 'diceRolled', { player: p.id, dice: [extra], purpose: 'thirdDie' });
      return settleRoll(c, p, { ...pr, extra });
    }
    case 'rent_discount': {
      if (pend?.type !== 'payRent' || pend.player !== p.id || !pend.discount) fail('No rent payment to discount');
      useUpSkill(c, p, sk.type);
      const amount = Math.ceil(pend.raw * (1 - (sk.rate as number)) - 1e-9);
      c.s.pending = null;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, from: pend.task.amount, to: amount });
      pushFront(c, { ...pend.task, amount });
      return;
    }
    case 'cancel_event_for_self': {
      if (pend?.type !== 'eventCancel' || pend.player !== p.id) fail('No event to cancel');
      resolveEventCancel(c, true);
      return;
    }
    case 'rewind':
      // Nghịch chuyển quang âm: undo this turn and roll again.
      requireTurn(c, p.id);
      return useRewind(c, p);
    case 'stream_fundraiser': {
      // Lên sóng: the viewers' opening gifts, then until his next turn opponents' taxes, fees
      // and fines go to him, and the viewers add a share of every rent opponents pay.
      requireTurn(c, p.id);
      requireFree(c);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      gain(c, p, (sk.opening as number | undefined) ?? 0, 'streamGift');
      goOnAir(c, role.id, p, { type: 'stream_fundraiser', rentShare: sk.rentShare });
      return;
    }
    case 'pk_live': {
      // PK trực tiếp: both throw two dice. The viewers pay the streamer for every point of his;
      // the loser of the two pays only when it is the opponent (the crowd sides with its host on a tie).
      requireTurn(c, p.id);
      requireFree(c);
      const target = requireOpponent(c, p, a.target);
      useUpSkill(c, p, sk.type);
      const sum = (dice: number[]) => dice.reduce((x, y) => x + y, 0);
      const mine = rollDice(c.s, 2);
      const theirs = rollDice(c.s, 2);
      const won = sum(mine) >= sum(theirs);
      const gift = sum(mine) * (sk.giftPerPoint as number);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, target: target.id });
      emit(c, 'pkRolled', { player: p.id, target: target.id, mine, theirs, won, gift, stake: sk.stake });
      gain(c, p, gift, 'streamGift');
      if (won) pushFront(c, payTask(target.id, { kind: 'player', id: p.id }, sk.stake as number, 'other', 'pk'));
      return;
    }
    case 'close_tile': {
      // Lập biên bản: the owner is fined and the tile earns nothing until the Tổ trưởng's next turn.
      requireTurn(c, p.id);
      requireFree(c);
      const id = a.propertyId;
      const why = id ? closeBlock(c, p, id) : 'notOpponent';
      if (why) fail(`Cannot close that tile: ${why}`);
      const owner = c.s.ownables[id!].owner!;
      const fine = closeFine(c, sk, id!);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: id, target: owner, amount: fine });
      goOnAir(c, role.id, p, { type: 'close_tile', propertyId: id });
      pushFront(c, payTask(owner, { kind: 'player', id: p.id }, fine, 'other', 'closeTile'));
      return;
    }
    case 'foreclose': {
      // Cưỡng chế: an idle tile with every stamp is auctioned; the money is its owner's.
      requireTurn(c, p.id);
      requireFree(c);
      const id = a.propertyId;
      const why = id ? forecloseBlock(c, p, id) : 'notOpponent';
      if (why) fail(`Cannot foreclose: ${why}`);
      const seller = c.s.ownables[id!].owner!;
      const floor = forecloseFloor(c, sk, id!);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: id, target: seller, amount: floor });
      pushFront(c, { t: 'auction', propertyId: id!, seller, floor });
      return;
    }
    case 'market':
      requireTurn(c, p.id);
      requireFree(c);
      if (marketBlock(c)) fail('Not enough loose land for a market');
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      openMarket(c, p);
      return;
    case 'parade': {
      requireTurn(c, p.id);
      requireFree(c);
      if (p.inJail) fail('Not from jail');
      useUpSkill(c, p, sk.type);
      // One die, or two at a small table (`dice`): added up, the parade goes that far.
      let die = 0;
      for (let i = 0; i < Math.max(1, (sk.dice as number | undefined) ?? 1); i++) die += rollDie(c.s);
      runParade(c, p, sk, die);
      return;
    }
    case 'burn_luck': {
      // Đốt vía: money from the bank for each, and dearer rents until his next turn.
      requireTurn(c, p.id);
      requireFree(c);
      const luck = p.luck ?? 0;
      if (luck === 0) fail('No bad luck to burn');
      useUpSkill(c, p, sk.type);
      delete p.luck;
      const amount = luck * (sk.cash as number);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, luck, amount });
      gain(c, p, amount, 'burnLuck');
      goOnAir(c, role.id, p, { type: 'burn_luck', rate: Math.round(luck * (sk.rentRate as number) * 100) / 100 });
      return;
    }
    case 'move_stall': {
      requireTurn(c, p.id);
      requireFree(c);
      const to = a.position;
      if (!p.stall || to === undefined || !c.d.board[to] || to === p.stall.position) fail('Choose another tile');
      const from = p.stall.position;
      useUpSkill(c, p, sk.type);
      p.stall = { position: to, chairs: 0, guests: p.stall.guests };
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, position: to, was: from });
      return;
    }
    case 'gear_down': {
      // Về số: an older vehicle for the next roll.
      requireInsteadOfRoll(c, p);
      const best = vehicleAt(c, p);
      if (!Number.isInteger(a.stage) || a.stage! < 0 || a.stage! >= best) fail('Choose an older vehicle');
      if (singleDieActive(c, p)) fail('Every vehicle rolls one die now');
      useUpSkill(c, p, sk.type);
      p.gear = a.stage;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, stage: a.stage });
      return;
    }
    case 'block_rent': {
      requireTurn(c, p.id);
      requireFree(c);
      const target = requireOpponent(c, p, a.target);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, target: target.id });
      goOnAir(c, role.id, p, { type: 'block_rent', target: target.id });
      return;
    }
    case 'arrest': {
      // Bắt giữ: an opponent goes to jail (and pays the bounty, like anybody who goes there).
      requireTurn(c, p.id);
      requireFree(c);
      const target = requireOpponent(c, p, a.target);
      if (target.inJail) fail('Already in jail');
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, target: target.id });
      pushFront(c, { t: 'goToJail', player: target.id });
      return;
    }
    case 'tour': {
      // Dẫn tour: instead of rolling, straight back to the start for the salary; every
      // opponent on the way buys a ticket.
      requireInsteadOfRoll(c, p);
      if (p.position === 0) fail('Already at the start');
      const guests = tourGuests(c, p);
      useUpSkill(c, p, sk.type);
      skipRoll(c);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, guests: guests.length, amount: sk.ticket });
      pushFront(
        c,
        ...guests.map((q) => payTask(q.id, { kind: 'player', id: p.id }, sk.ticket as number, 'other', 'tour')),
        { t: 'move', player: p.id, steps: c.d.board.length - p.position },
        { t: 'afterRoll', player: p.id },
      );
      return;
    }
    case 'overtime': {
      // Tăng ca: a first roll whose stop costs nothing, then the turn's own roll.
      requireInsteadOfRoll(c, p);
      useUpSkill(c, p, sk.type);
      const vehicle = drivenNow(c, p);
      const t = throwDice(c, p, vehicle);
      delete p.gear;
      const { dice } = t;
      c.s.turn.dice = shown(t);
      c.s.turn.extraRoll = true;
      c.s.turn.phase = 'end'; // until afterRoll gives the roll back
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      emit(c, 'diceRolled', { player: p.id, ...throwEvent(t), purpose: 'overtime', ...(vehicle >= 0 ? { vehicle } : {}) });
      if (dice.length === 2 && dice[0] === dice[1]) onDoubles(c);
      const steps = shown(t).reduce((x, y) => x + y, 0);
      pushFront(c, { t: 'move', player: p.id, steps, ctx: { freeStop: true } }, { t: 'afterRoll', player: p.id });
      return;
    }
    case 'self_jail':
      // Tự thú: into jail instead of rolling.
      requireInsteadOfRoll(c, p);
      useUpSkill(c, p, sk.type);
      skipRoll(c);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      pushFront(c, { t: 'goToJail', player: p.id, asked: true }, { t: 'afterRoll', player: p.id });
      return;
    case 'solar_panel': {
      // Lắp điện mặt trời: from now on every rent paid on that tile brings him a share.
      requireTurn(c, p.id);
      requireFree(c);
      const id = a.propertyId;
      const why = id ? solarBlock(c, id) : 'unowned';
      if (why) fail(`Cannot put a panel there: ${why}`);
      useUpSkill(c, p, sk.type);
      c.s.ownables[id!].solar = p.id;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: id });
      return;
    }
    case 'flood': {
      // Dâng nước: for a few of his turns, rents on one side of the board drop — and rise on his own tiles there.
      requireTurn(c, p.id);
      requireFree(c);
      if (!Number.isInteger(a.side) || a.side! < 0 || a.side! > 3) fail('Choose a side of the board');
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, side: a.side });
      goOnAir(c, role.id, p, { type: 'flood', side: a.side, rate: sk.rate, ownBonus: sk.ownBonus }, { turns: sk.turns as number });
      return;
    }
    case 'promote': {
      // Nâng đỡ: waits until it happens (detours.ts).
      requireTurn(c, p.id);
      requireFree(c);
      if (c.s.activeEffects.some((e) => e.effect.type === 'promote' && e.activator === p.id)) fail('Already waiting');
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      goOnAir(c, role.id, p, { type: 'promote' }, { untilUsed: true });
      return;
    }
    case 'concert': {
      // Mở concert: until his next turn, opponents who pass or reach the tile buy a ticket.
      requireTurn(c, p.id);
      requireFree(c);
      const id = a.propertyId;
      if (!id || !ownedBySide(c, id, p.id) || c.s.ownables[id].mortgaged) fail('Choose one of your tiles');
      const ticket = concertTicket(c, sk, getPlayer(c, c.s.ownables[id].owner!), id);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: id, amount: ticket });
      goOnAir(c, role.id, p, { type: 'concert', propertyId: id, ticket });
      return;
    }
    case 'rent_multiplier': {
      requireTurn(c, p.id);
      requireFree(c);
      if (!a.group || groupProperties(c, a.group).length === 0) fail('Choose a colour group');
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, group: a.group });
      goOnAir(c, role.id, p, { type: 'rent_multiplier', groups: [a.group], multiplier: sk.multiplier });
      return;
    }
    case 'host_sicbo': {
      requireTurn(c, p.id);
      requireFree(c);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      openSicbo(c, p, sk);
      return;
    }
    case 'free_build': {
      if (!a.propertyId || !c.s.ownables[a.propertyId]) fail('Choose a property to build on');
      const why = freeBuildBlock(c, p, a.propertyId);
      if (why) fail(`Cannot build: ${why}`);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: a.propertyId });
      build(c, p, a.propertyId, true);
      return;
    }
    case 'buy_mortgaged': {
      requireTurn(c, p.id);
      requireFree(c);
      const id = a.propertyId;
      const rate = sk.priceRate as number;
      const own = id ? c.s.ownables[id] : undefined;
      if (!id || !own) fail("Choose an opponent's mortgaged property");
      const from = own.owner;
      const why = mortgageBuyBlock(c, p, id, { priceRate: rate });
      if (why) fail(`Cannot buy this mortgaged property: ${why}`);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: id, from, amount: mortgageSplit(c, id, rate).price });
      buyMortgaged(c, p, id, { priceRate: rate });
      return;
    }
    case 'collect_contribution': {
      requireTurn(c, p.id);
      requireFree(c);
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      const tasks: Task[] = [];
      const others = opponentsOf(c, p);
      const { toSelf, toFund } = contributionShares(sk, others.length);
      for (const q of others) {
        tasks.push(payTask(q.id, { kind: 'player', id: p.id }, toSelf, 'other', 'contribution'));
        tasks.push(payTask(q.id, { kind: 'fund' }, toFund, 'other', 'contribution'));
      }
      pushFront(c, ...tasks);
      return;
    }
    case 'travel':
    case 'stroll':
    case 'sail': {
      // Du lịch: instead of rolling, go to any tile. Walks there (salary when passing
      // the start), then the tile is handled as after a roll. Ra khơi: only to a station.
      requireInsteadOfRoll(c, p);
      const n = c.d.board.length;
      const to = a.position;
      if (to === undefined || !Number.isInteger(to) || to < 0 || to >= n || to === p.position) fail('Choose another tile');
      if (sk.type === 'sail' && c.d.board[to].type !== 'transport') fail('Choose a station');
      // Đi xích lô: only a few tiles ahead, and every one of them is paid for.
      const steps = (to - p.position + n) % n;
      const fare = sk.type === 'stroll' ? steps * (sk.farePerStep as number) : 0;
      if (sk.type === 'stroll' && steps > (sk.maxSteps as number)) fail('Too far to ride');
      if (p.cash < fare) fail('Not enough cash for the fare');
      useUpSkill(c, p, sk.type);
      skipRoll(c);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, position: to });
      pushFront(
        c,
        ...(fare > 0 ? [payTask(p.id, { kind: 'bank' }, fare, 'other', 'fare')] : []),
        { t: 'move', player: p.id, steps },
        { t: 'afterRoll', player: p.id },
      );
      return;
    }
    case 'flash_sale': {
      // Flash sale: buy any unowned tile on the board at a discount, without going there.
      requireTurn(c, p.id);
      requireFree(c);
      const id = a.propertyId;
      if (!id || !c.s.ownables[id] || c.s.ownables[id].owner) fail('Choose an unowned tile');
      if (!canOwn(c, p, id)) fail('This character may not own that property');
      if (sk.completesGroup === false && flashCompletesGroup(c, p, id)) fail('Flash sale cannot complete a colour group');
      const price = flashSalePrice(c, sk, id);
      if (p.cash < price) fail('Not enough cash');
      useUpSkill(c, p, sk.type);
      p.cash -= price;
      c.s.ownables[id].owner = p.id;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: id, amount: price });
      emit(c, 'purchased', { player: p.id, propertyId: id, price, flash: true });
      onPurchase(c, p.id);
      return;
    }
    case 'raise_rent': {
      // Tăng giá phòng: one of his properties earns more rent for good (while he owns it).
      requireTurn(c, p.id);
      requireFree(c);
      const id = a.propertyId;
      const why = id ? raiseBlock(c, p, id) : 'notOwn';
      if (why) fail(RAISE_TEXT[why]);
      const raises = p.rentBoosts?.[id!] ?? 0;
      useUpSkill(c, p, sk.type);
      (p.rentBoosts ??= {})[id!] = raises + 1;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: id, raises: raises + 1 });
      return;
    }
    case 'move_house': {
      // Dời nhà: a house goes from one of his tiles to another, still building evenly.
      const from = a.from;
      const to = a.propertyId;
      if (!from || !to || !c.s.ownables[from] || !c.s.ownables[to]) fail('Choose where the house goes from and to');
      const why = moveHouseBlock(c, p, from, to);
      if (why) fail(`Cannot move the house: ${why}`);
      useUpSkill(c, p, sk.type);
      c.s.ownables[from].level -= 1;
      c.s.ownables[to].level += 1;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, from, propertyId: to });
      return;
    }
    case 'forced_loan': {
      requireTurn(c, p.id);
      requireFree(c);
      useUpSkill(c, p, sk.type);
      const q = forcedLoan(c, p, sk, a.target);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, target: q.id, amount: sk.amount });
      return;
    }
    case 'portal': {
      // Mở cổng: swap places with an opponent he picks, before rolling (instead of the
      // roll) or after it. Both handle the tile they arrive on like any landing: he first,
      // then the opponent (rent, tax, cards, a purchase…). Nobody passes GO; nobody in jail.
      requireTurn(c, p.id);
      requireFree(c);
      if (p.inJail) fail('Not from jail');
      const q = portalTargets(c, p).find((x) => x.id === a.target);
      if (!q) fail('Choose an opponent to swap with (not in jail, not on your tile)');
      useUpSkill(c, p, sk.type);
      const beforeRoll = c.s.turn.phase === 'roll';
      if (beforeRoll) skipRoll(c);
      const mine = p.position;
      p.position = q.position;
      q.position = mine;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, target: q.id, position: p.position });
      emit(c, 'moved', { player: p.id, from: mine, to: p.position, steps: 0, direct: true, portal: true });
      emit(c, 'moved', { player: q.id, from: p.position, to: mine, steps: 0, direct: true, portal: true });
      pushFront(
        c,
        { t: 'land', player: p.id },
        { t: 'land', player: q.id },
        ...(beforeRoll ? [{ t: 'afterRoll' as const, player: p.id }] : []),
      );
      return;
    }
    case 'buyout': {
      // Mua đứt: buy an opponent's lone tile of a group (they hold nothing else in it, no
      // buildings), paying them `premium` × the list price.
      requireTurn(c, p.id);
      requireFree(c);
      const id = a.propertyId;
      const why = id ? buyoutBlock(c, p, id) : 'notOwned';
      if (why) fail(`Cannot buy out: ${why}`);
      const own = c.s.ownables[id!];
      const seller = getPlayer(c, own.owner!);
      const cost = buyoutPrice(c, sk, id!);
      useUpSkill(c, p, sk.type);
      p.cash -= cost;
      seller.cash += cost;
      own.owner = p.id;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, propertyId: id, from: seller.id, amount: cost });
      return;
    }
    case 'scholarship': {
      // Săn học bổng: take up to `maxAmount` from the Quỹ khuyến học; with the Quỹ off or
      // empty the bank gives `fallbackAmount`.
      requireTurn(c, p.id);
      requireFree(c);
      useUpSkill(c, p, sk.type);
      const fromFund = c.s.config.scholarshipFund ? Math.min(c.s.fund, sk.maxAmount as number) : 0;
      const amount = fromFund > 0 ? fromFund : (sk.fallbackAmount as number);
      if (fromFund > 0) c.s.fund -= fromFund;
      p.cash += amount;
      emit(c, 'skillUsed', { player: p.id, skill: sk.type, amount, fromFund: fromFund > 0 });
      return;
    }
    case 'free_jail_exit': {
      requireTurn(c, p.id);
      requireFree(c);
      if (!p.inJail || c.s.turn.phase !== 'roll') fail('Not in jail');
      useUpSkill(c, p, sk.type);
      emit(c, 'skillUsed', { player: p.id, skill: sk.type });
      leaveJail(c, p, 'skill');
      return;
    }
    default:
      fail(`Skill ${sk.type} is automatic`);
  }
}

/** The opponent a skill is aimed at: somebody else's, still in the game. */
function requireOpponent(c: Ctx, p: PlayerState, id: PlayerId | undefined): PlayerState {
  const target = opponentsOf(c, p).find((q) => q.id === id);
  if (!target) fail('Choose an opponent');
  return target;
}

/** A skill used instead of rolling (not from jail). */
function requireInsteadOfRoll(c: Ctx, p: PlayerState): void {
  requireTurn(c, p.id);
  requireFree(c);
  if (c.s.turn.phase !== 'roll' || p.inJail) fail('Only instead of rolling (not from jail)');
}

/** The skill took the place of this roll. */
function skipRoll(c: Ctx): void {
  c.s.turn.extraRoll = false;
  c.s.turn.phase = 'end';
  c.s.turn.dice = null;
}

/** A skill's lasting effect: until its owner's next turn, or as `life` says. */
function goOnAir(c: Ctx, character: string, p: PlayerState, effect: Effect, life: Pick<ActiveEffect, 'turns' | 'untilUsed'> = {}): void {
  addActiveEffect(c, { source: { kind: 'skill', character }, activator: p.id, effect, exempt: [], ...life });
}

/** Why the Tổ trưởng may not close `id`, or null: an opponent's tile that is earning. */
export function closeBlock(c: Ctx, p: PlayerState, id: string): 'notOpponent' | 'mortgaged' | 'closed' | null {
  const own = c.s.ownables[id];
  if (!own?.owner || ownedBySide(c, id, p.id)) return 'notOpponent';
  if (own.mortgaged) return 'mortgaged';
  return tileClosed(c, id) ? 'closed' : null;
}

/** Lập biên bản's fine: more for every house, hotel or level of works on the tile. */
export function closeFine(c: Ctx, sk: Effect, id: string): number {
  return (sk.fine as number) + (sk.perLevel as number) * Math.max(c.s.ownables[id].level, worksLevel(c, id));
}

/** Why Phú thợ điện may not put a solar panel on `id`, or null. Anybody's tile will do, his own too. */
export function solarBlock(c: Ctx, id: string): 'unowned' | 'taken' | null {
  const own = c.s.ownables[id];
  if (!own?.owner) return 'unowned';
  return own.solar ? 'taken' : null;
}

export type RaiseBlock = 'notOwn' | 'max' | 'hotel';

const RAISE_TEXT: Record<RaiseBlock, string> = {
  notOwn: 'Choose one of your properties',
  max: 'This tile cannot be raised further',
  hotel: 'A hotel cannot be raised',
};

/** Why Chủ trọ may not raise the rent of `id`, or null. A hotel's rent ignores raises (ownerRentFactor). */
export function raiseBlock(c: Ctx, p: PlayerState, id: string): RaiseBlock | null {
  const own = c.s.ownables[id];
  if (own?.owner !== p.id || c.d.ownables[id].kind !== 'property') return 'notOwn';
  if ((p.rentBoosts?.[id] ?? 0) >= ((skillOf(c, p, 'raise_rent')?.maxPerTile as number | undefined) ?? 0)) return 'max';
  return own.level >= hotelLevel(c) ? 'hotel' : null;
}

function declineSkill(c: Ctx, p: PlayerState): void {
  const pend = c.s.pending;
  if ((pend?.type === 'payRent' || pend?.type === 'payTax') && pend.player === p.id) {
    c.s.pending = null;
    pushFront(c, pend.task);
    return;
  }
  if (pend?.type === 'eventCancel' && pend.player === p.id) {
    resolveEventCancel(c, false);
    return;
  }
  fail('No skill prompt to decline');
}

/**
 * Họp tổ dân phố: what each opponent pays. `totalToSelf` / `totalToFund` are split
 * among the opponents (rounded up) so the skill is worth the same at any table size;
 * fixed `toSelf` / `toFund` per opponent are also accepted.
 */
export function contributionShares(sk: Effect, opponents: number): { toSelf: number; toFund: number } {
  const share = (total: unknown, each: unknown) =>
    each !== undefined ? (each as number) : Math.ceil((total as number) / Math.max(1, opponents) - 1e-9);
  return { toSelf: share(sk.totalToSelf, sk.toSelf), toFund: share(sk.totalToFund, sk.toFund) };
}

/** Mua đứt price for `id`. */
export function buyoutPrice(c: Ctx, sk: Effect, id: string): number {
  return Math.ceil(c.d.ownables[id].price * (sk.premium as number) - 1e-9);
}

/**
 * Why Thiếu gia Vin may not buy out `id`: it must be an opponent's (not a teammate's),
 * unmortgaged, the only tile of its group on the owner's side, with no buildings in the
 * group, and affordable. Transport / utilities count as a lone tile when the owner has one.
 */
export function buyoutBlock(c: Ctx, p: PlayerState, id: string): string | null {
  const own = c.s.ownables[id];
  if (!own || !own.owner || own.owner === p.id || teammates(c, p.id, own.owner)) return 'notOpponent';
  if (own.mortgaged) return 'mortgaged';
  if (!canOwn(c, p, id)) return 'forbidden';
  const def = c.d.ownables[id];
  const owner = own.owner;
  const same = def.group
    ? groupProperties(c, def.group).filter((x) => ownedBySide(c, x, owner))
    : Object.keys(c.s.ownables).filter((x) => c.d.ownables[x].kind === def.kind && ownedBySide(c, x, owner));
  if (same.length > 1) return 'notLone';
  if (def.group && groupProperties(c, def.group).some((x) => c.s.ownables[x].level > 0)) return 'buildings';
  if (worksLevel(c, id) > 0) return 'buildings';
  const sk = skillOf(c, p, 'buyout');
  if (sk?.completesGroup === false && flashCompletesGroup(c, p, id)) return 'completesGroup';
  if (!sk || p.cash < buyoutPrice(c, sk, id)) return 'noCash';
  return null;
}

/** Would buying `id` give `p`'s side the whole colour group? */
export function flashCompletesGroup(c: Ctx, p: PlayerState, id: string): boolean {
  const g = c.d.ownables[id].group;
  return !!g && groupProperties(c, g).every((x) => x === id || ownedBySide(c, x, p.id));
}

/** Mở cổng: opponents Bác sĩ lạ may pick to swap with (not in jail, not on his tile). */
export function portalTargets(c: Ctx, p: PlayerState): PlayerState[] {
  return opponentsOf(c, p).filter((q) => !q.inJail && q.position !== p.position);
}

// ---------------------------------------------------------------- dispatch

function dispatch(c: Ctx, a: Action): void {
  switch (a.type) {
    case 'roll': {
      const p = requireTurn(c, a.player);
      requireFree(c);
      return doRoll(c, p);
    }
    case 'confirmRoll': {
      const p = getPlayer(c, a.player);
      const pr = requirePostRoll(c, p);
      c.s.pending = null;
      return commitRoll(c, p, pr, 0);
    }
    case 'adjustStep': {
      const p = getPlayer(c, a.player);
      const pr = requirePostRoll(c, p);
      if (!postRollOptions(c, p, pr).adjust) fail('Step adjustment not available');
      const rule = adjustRule(c, p)!;
      if (!rule.directions.includes(a.delta)) fail(`delta must be one of ${rule.directions.join(', ')}`);
      p.lapAdjustUsed = true;
      p.adjustUses += 1;
      c.s.pending = null;
      emit(c, 'stepAdjusted', { player: p.id, delta: a.delta, cost: rule.cost });
      commitRoll(c, p, pr, a.delta);
      if (rule.cost > 0) pushFront(c, payTask(p.id, { kind: 'fund' }, rule.cost, 'fee', 'adjustStep'));
      return;
    }
    case 'buy':
      return buy(c, getPlayer(c, a.player), a.gamble);
    case 'gamble':
      return resolveGamble(c, getPlayer(c, a.player), a.pick);
    case 'placeBet':
      return placeBet(c, getPlayer(c, a.player), a.pick);
    case 'declineBuy':
      return declineBuy(c, getPlayer(c, a.player));
    case 'bid':
      return bid(c, getPlayer(c, a.player), a.amount);
    case 'closeAuction':
      return closeAuction(c);
    case 'build':
      return build(c, getPlayer(c, a.player), a.propertyId);
    case 'sellBuilding':
      return sellBuilding(c, getPlayer(c, a.player), a.propertyId);
    case 'mortgage':
      return mortgage(c, getPlayer(c, a.player), a.propertyId);
    case 'unmortgage':
      return unmortgage(c, getPlayer(c, a.player), a.propertyId);
    case 'buyMortgaged':
      return buyMortgaged(c, requireTurn(c, a.player), a.propertyId);
    case 'forceBuy': {
      const p = requireTurn(c, a.player);
      const owner = c.s.ownables[a.propertyId]?.owner;
      return forceBuy(c, p, a.propertyId, owner ? unmortgageCost(c, getPlayer(c, owner), a.propertyId) : 0);
    }
    case 'proposeTrade':
      proposeTrade(c, getPlayer(c, a.player), a.to, a.offer, a.request, a.unmortgage, a.replaces);
      return;
    case 'respondTrade':
      return respondTrade(c, getPlayer(c, a.player), a.tradeId, a.accept, a.unmortgage, a.reason);
    case 'cancelTrade':
      return cancelTrade(c, a.player, a.tradeId);
    case 'payJailFine': {
      const p = requireTurn(c, a.player);
      requireFree(c);
      if (!p.inJail || c.s.turn.phase !== 'roll') fail('Not in jail');
      if (p.cash < c.d.economy.jailFine) fail('Not enough cash');
      execPay(c, payTask(p.id, { kind: 'fund' }, c.d.economy.jailFine, 'jail', 'jailFine'));
      return leaveJail(c, p, 'fine');
    }
    case 'useJailCard': {
      const p = requireTurn(c, a.player);
      requireFree(c);
      if (!p.inJail || c.s.turn.phase !== 'roll') fail('Not in jail');
      const card = p.jailCards.shift();
      if (!card) fail('No jail-free card');
      c.s.decks[c.d.cards[card].deck].push(card);
      return leaveJail(c, p, 'card');
    }
    case 'useSkill':
      return useSkill(c, getPlayer(c, a.player), a);
    case 'borrow': {
      const pend = c.s.pending;
      if (pend?.type !== 'liquidation' || pend.player !== a.player) fail('No debt to borrow for');
      borrow(c, getPlayer(c, a.player));
      settleDebt(c);
      return;
    }
    case 'declineSkill':
      return declineSkill(c, getPlayer(c, a.player));
    case 'chooseCard':
      return chooseCard(c, getPlayer(c, a.player), a.cardId);
    case 'revealCard':
      return revealCard(c, getPlayer(c, a.player));
    case 'payRent': {
      const pend = c.s.pending;
      if ((pend?.type !== 'payRent' && pend?.type !== 'payTax') || pend.player !== a.player) fail('No rent to pay');
      c.s.pending = null;
      pushFront(c, pend.task);
      return;
    }
    case 'jailChoice':
      return chooseJail(c, getPlayer(c, a.player), a.go === true);
    case 'marketPick':
      return pickForMarket(c, getPlayer(c, a.player), a.seller, a.propertyId);
    case 'marketBuy':
      return buyAtMarket(c, getPlayer(c, a.player), a.propertyId);
    case 'payDebt': {
      const pend = c.s.pending;
      if (pend?.type !== 'liquidation' || pend.player !== a.player) fail('No debt to pay');
      if (!settleDebt(c)) fail('Still not enough cash');
      return;
    }
    case 'declareBankruptcy': {
      const pend = c.s.pending;
      if (pend?.type !== 'liquidation' || pend.player !== a.player) fail('No debt pending');
      return declareBankruptcy(c);
    }
    case 'surrender':
      return surrender(c, getPlayer(c, a.player));
    case 'teamSurrender':
      return voteTeamSurrender(c, getPlayer(c, a.player), a.agree);
    case 'resolveMortgage':
      return resolveInheritedMortgage(c, getPlayer(c, a.player), a.unmortgage);
    case 'endTurn': {
      requireTurn(c, a.player);
      requireFree(c);
      if (c.s.turn.phase !== 'end') fail('Roll first');
      return advanceTurn(c);
    }
    case 'timeout':
      return timeout(c);
    case 'endGame':
      return finishGame(c);
    default:
      fail(`Unknown action ${(a as { type: string }).type}`);
  }
}

/** Default resolution when the server's timer for the current decision expires. */
function timeout(c: Ctx): void {
  const pend = c.s.pending;
  if (!pend) {
    const p = currentPlayer(c);
    if (c.s.turn.phase === 'roll') return doRoll(c, p);
    return advanceTurn(c);
  }
  switch (pend.type) {
    case 'buy':
      return declineBuy(c, getPlayer(c, pend.player));
    case 'auction':
      return closeAuction(c);
    case 'postRoll':
      c.s.pending = null;
      return commitRoll(c, getPlayer(c, pend.player), pend, 0);
    case 'chooseCard':
      return chooseCard(c, getPlayer(c, pend.player), pend.options[0]);
    case 'revealCard':
      return revealCard(c, getPlayer(c, pend.player));
    case 'payRent':
    case 'payTax':
    case 'eventCancel':
      return declineSkill(c, getPlayer(c, pend.player));
    case 'jailChoice':
      return chooseJail(c, getPlayer(c, pend.player), false);
    case 'liquidation':
      return declareBankruptcy(c);
    case 'inheritMortgage':
      return resolveInheritedMortgage(c, getPlayer(c, pend.player), false);
    case 'gamble':
      return resolveGamble(c, getPlayer(c, pend.player), null);
    case 'sicboBet':
      return timeoutBet(c);
    case 'marketPick':
      return timeoutPicks(c);
    case 'marketBuy':
      return buyAtMarket(c, getPlayer(c, pend.player), null);
  }
}

export type { GameEvent };
export { activePlayers };

/**
 * Display helper for clients: why `playerId` cannot build on `propertyId`
 * right now (null = allowed). Works on a public state too.
 */
export function whyCantBuild(
  state: Pick<GameState, 'players' | 'turn' | 'pending' | 'ownables' | 'config' | 'activeEffects'>,
  playerId: PlayerId,
  propertyId: string,
  data?: GameData,
): BuildBlock | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return buildBlock(c, getPlayer(c, playerId), propertyId);
}

/**
 * An opponent's mortgaged tile for `playerId`: why he cannot buy it now (null = he can), what
 * it costs and who gets the money. `viaSkill`: at the terms of F0's Bắt đáy.
 */
export function mortgageOffer(
  state: Pick<GameState, 'players' | 'turn' | 'pending' | 'ownables' | 'config' | 'activeEffects'>,
  playerId: PlayerId,
  propertyId: string,
  viaSkill = false,
  data?: GameData,
): { block: MortgageBuyBlock | null; price: number; toBank: number; toOwner: number } {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  const rate = viaSkill ? (skillOf(c, p, 'buy_mortgaged')?.priceRate as number) : undefined;
  return {
    block: mortgageBuyBlock(c, p, propertyId, rate === undefined ? undefined : { priceRate: rate }),
    ...mortgageSplit(c, propertyId, rate ?? c.d.economy.mortgageSale?.priceRate ?? 1),
  };
}

/** Anti-spam: why `fromId` cannot send `toId` another offer now ('open' / 'tooMany'), or null. */
export function whyCantPropose(
  state: Pick<GameState, 'players' | 'trades' | 'turn' | 'config'> & { tradeCounts?: GameState['tradeCounts'] },
  fromId: PlayerId,
  toId: PlayerId,
  data?: GameData,
  counter = false,
): ProposeBlock | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return proposeBlock(c, fromId, toId, counter);
}

/** Why Đại Ái Tiên Tôn cannot turn this turn back now, or null. */
export function whyCantRewind(
  state: Pick<GameState, 'players' | 'turn' | 'pending' | 'ownables' | 'config'>,
  playerId: PlayerId,
  data?: GameData,
): RewindBlock | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return rewindBlock(c, getPlayer(c, playerId));
}

/** The most cash this player's side could put together by selling buildings and mortgaging. */
export function raisableCash(state: GameState | PublicLike, playerId: PlayerId, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return liquidationValue(c, getPlayer(c, playerId));
}

/** Sốt đất: the factor on every rent now, and the round it next goes up; null in a game without it. */
export function landRush(
  state: Pick<GameState, 'turn' | 'config'>,
  data?: GameData,
): { factor: number; next: { round: number; factor: number } } | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const rule = c.d.economy.landRush;
  if (!state.config.landRush || !rule) return null;
  const steps = landRushSteps(c);
  return {
    factor: landRushFactor(c),
    next: { round: rule.fromRound + steps * rule.everyRounds, factor: landRushFactor(c, steps + 1) },
  };
}

/** Sốt đất: the factor on lone land now (1 until it follows the full sets). */
export function landRushLone(state: Pick<GameState, 'turn' | 'config'>, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return landRushFactor(c, loneSteps(c));
}

/** Sốt đất on one tile: the factor its rent carries now (lone land lags behind full sets). */
export function landRushOn(state: StateLike, propertyId: string, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const owner = state.ownables[propertyId].owner;
  return owner ? landRushFactor(c, landRushStepsOn(c, owner, propertyId)) : 1;
}

/**
 * Thuế đầu cơ: the lone tiles `playerId` would pay for and what it comes to at the next pass
 * through the start. Before the Sốt đất starts too (`now` false), so that the page can warn.
 */
export function speculationOf(state: StateLike, playerId: PlayerId, data?: GameData): { tiles: string[]; amount: number; now: boolean } {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return { ...speculation(c, getPlayer(c, playerId)), now: landRushSteps(c) > 0 };
}

/**
 * What an owned tile asks of an opponent who lands on it, as the state stands: ⏳ cards and
 * discounts left out. Utilities: per point on the dice.
 */
export function listedRentOf(state: StateLike, propertyId: string, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const owner = state.ownables[propertyId].owner;
  return owner ? Math.ceil(listedRent(c, owner, propertyId, {}, 1) - 1e-9) : 0;
}

/** What `playerId` would pay for stopping on this tile now, whatever is in force counted; utilities as if the dice showed `dice`. */
export function rentQuoteOf(state: StateLike, playerId: PlayerId, propertyId: string, dice: number, data?: GameData): RentQuote {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return quoteRent(c, getPlayer(c, playerId), propertyId, {}, dice);
}

/**
 * How much the owner's characters raise this tile's rent (Chủ trọ's groups and Tăng giá phòng),
 * for a room (`hotel` false) or a hotel; 1 when nobody owns it.
 */
export function ownerRentFactorOf(state: StateLike, propertyId: string, hotel: boolean, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const owner = state.ownables[propertyId].owner;
  return owner ? ownerRentFactor(c, getPlayer(c, owner), propertyId, hotel) : 1;
}

/** What passing GO pays this player, as the state stands (their characters and the board). */
export function salaryOf(state: StateLike, playerId: PlayerId, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return salaryFor(c, getPlayer(c, playerId));
}

/** What a tax tile asks of this player. */
export function taxOf(state: StateLike, playerId: PlayerId, taxRef: string, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return taxAmount(c, getPlayer(c, playerId), taxRef);
}

/** Net worth: cash + land at list price (mortgaged at half) + buildings, ± loans. */
export function netWorth(state: GameState | PublicLike, playerId: PlayerId, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return score(c, getPlayer(c, playerId));
}
type PublicLike = Pick<GameState, 'players' | 'ownables' | 'config'>;

/** Thợ xây's Tự tay xây on this tile: why not, or null if allowed (a "nhà chui" counts). */
export function whyCantFreeBuild(
  state: Pick<GameState, 'players' | 'turn' | 'pending' | 'ownables' | 'config' | 'activeEffects'>,
  playerId: PlayerId,
  propertyId: string,
  data?: GameData,
): BuildBlock | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return freeBuildBlock(c, getPlayer(c, playerId), propertyId);
}

type StateLike = Pick<GameState, 'players' | 'turn' | 'pending' | 'ownables' | 'config' | 'activeEffects'>;

/** Dời nhà from `from` to `to`: why not, or null if allowed. */
export function whyCantMoveHouse(state: StateLike, playerId: PlayerId, from: string, to: string, data?: GameData): MoveHouseBlock | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  if (!c.s.ownables[from] || !c.s.ownables[to]) return 'notBuildable';
  return moveHouseBlock(c, getPlayer(c, playerId), from, to);
}

/** Vay nóng the debtor could take now (lender, amount, owed), or null. */
export function loanOfferFor(state: StateLike, debtorId: PlayerId, data?: GameData): LoanOffer | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return loanOffer(c, debtorId);
}

/** Flash sale on `propertyId`: why not ('owned', 'forbidden', 'completesGroup', 'noCash'), or null. */
export function whyCantFlashSale(state: StateLike, playerId: PlayerId, propertyId: string, data?: GameData): string | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  const sk = skillOf(c, p, 'flash_sale');
  if (!c.s.ownables[propertyId] || c.s.ownables[propertyId].owner) return 'owned';
  if (!canOwn(c, p, propertyId)) return 'forbidden';
  if (sk?.completesGroup === false && flashCompletesGroup(c, p, propertyId)) return 'completesGroup';
  if (sk && p.cash < flashSalePrice(c, sk, propertyId)) return 'noCash';
  return null;
}

/** Mua đứt on `propertyId`: why not, or null (then `price` is what it costs). */
export function whyCantBuyout(state: StateLike, playerId: PlayerId, propertyId: string, data?: GameData): string | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return buyoutBlock(c, getPlayer(c, playerId), propertyId);
}

/** Mua đứt price of `propertyId` for this player's skill. */
export function buyoutPriceFor(state: StateLike, playerId: PlayerId, propertyId: string, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const sk = skillOf(c, getPlayer(c, playerId), 'buyout');
  return sk ? buyoutPrice(c, sk, propertyId) : 0;
}

/** Ép mua lại on `propertyId`: why not now, or null, and what it costs; null when he has no claim on that tile. */
export function forceBuyOffer(
  state: StateLike,
  playerId: PlayerId,
  propertyId: string,
  data?: GameData,
): { block: ForceBuyBlock | null; price: number } | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  const rule = forceBuyRule(c, p, propertyId);
  return rule ? { block: forceBuyBlock(c, p, propertyId), price: forceBuyPrice(c, rule, propertyId) } : null;
}

/** The works this player's side can build on a station or utility: the rule, how far up it is, the next level's price. */
export function worksOf(
  state: StateLike,
  playerId: PlayerId,
  propertyId: string,
  data?: GameData,
): { rule: Effect; level: number; next: number | null } | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const rule = worksRule(c, playerId, propertyId);
  return rule ? { rule, level: worksLevel(c, propertyId), next: nextWorksCost(c, getPlayer(c, playerId), propertyId) } : null;
}

/** Lắp điện mặt trời on `propertyId`: why not, or null. */
export function whyCantSolar(state: StateLike, propertyId: string, data?: GameData): 'unowned' | 'taken' | null {
  return solarBlock({ s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) }, propertyId);
}

/** Tăng giá phòng on `propertyId`: why not, or null. */
export function whyCantRaise(state: StateLike, playerId: PlayerId, propertyId: string, data?: GameData): RaiseBlock | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return raiseBlock(c, getPlayer(c, playerId), propertyId);
}

/**
 * What the player deciding on a roll may do with it; `stays`: as it is, it leaves him in jail.
 * Null when no roll is waiting.
 */
export function rollOptionsOf(
  state: StateLike,
  data?: GameData,
): { adjust: boolean; reroll: boolean; thirdDie: boolean; stays: boolean } | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const roll = state.pending;
  if (roll?.type !== 'postRoll') return null;
  const p = getPlayer(c, roll.player);
  return { ...postRollOptions(c, p, roll), stays: staysInJail(c, p, roll) };
}

/** Lập biên bản: why this player may not close `propertyId`, or null; and the fine its owner would pay. */
export function closeOffer(state: StateLike, playerId: PlayerId, propertyId: string, data?: GameData): { block: 'notOpponent' | 'mortgaged' | 'closed' | null; fine: number } {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  const sk = skillOf(c, p, 'close_tile');
  return { block: closeBlock(c, p, propertyId), fine: sk ? closeFine(c, sk, propertyId) : 0 };
}

/** Phú thợ điện and Thủy Tinh on this player's side (or one player with both): the tiles that pay more and how much, or null. */
export function powerPairOf(state: StateLike, playerId: PlayerId, data?: GameData): { properties: string[]; multiplier: number } | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const rule = powerPair(c, getPlayer(c, playerId));
  return rule && { properties: rule.properties as string[], multiplier: rule.multiplier as number };
}

/** What a ticket costs if this player opens a concert on `propertyId` now. */
export function concertTicketOf(state: StateLike, playerId: PlayerId, propertyId: string, data?: GameData): number {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const sk = skillOf(c, getPlayer(c, playerId), 'concert');
  const owner = c.s.ownables[propertyId]?.owner;
  return sk && owner ? concertTicket(c, sk, getPlayer(c, owner), propertyId) : 0;
}

/** Does this Mở concert (an active effect) still sell tickets? Not once its tile is mortgaged or lost. */
export function concertSellsOn(state: StateLike, effect: Pick<ActiveEffect, 'activator' | 'effect'>, data?: GameData): boolean {
  return concertSells({ s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) }, effect);
}

/** Đưa đón sân bay: the tile (board index) this player is flown to when he stops on `position`, or null. */
export function shuttleStopOf(state: StateLike, playerId: PlayerId, position: number, data?: GameData): number | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return shuttleTo(c, getPlayer(c, playerId), position)?.to ?? null;
}

/** Dẫn tour: ids of the opponents who would buy a ticket if it left now. */
export function tourGuestsOf(state: StateLike, playerId: PlayerId, data?: GameData): PlayerId[] {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return tourGuests(c, getPlayer(c, playerId)).map((q) => q.id);
}

/** Side of the board (0–3) a tile lies on, by its index. */
export function sideOfTile(d: GameData, position: number): number {
  return boardSide(d, position);
}

/** Mở cổng: ids of the opponents Bác sĩ lạ could land a swap with. */
export function portalTargetsFor(state: StateLike, playerId: PlayerId, data?: GameData): PlayerId[] {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return portalTargets(c, getPlayer(c, playerId)).map((q) => q.id);
}

/** Cán bộ thuế is in the game: what this player's idle land costs at the next pass (at most the salary), or null without him. */
export function idleTaxOf(state: StateLike, playerId: PlayerId, data?: GameData): { tiles: { id: string; stamps: number; amount: number }[]; amount: number; rising: boolean } | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const rule = idleRule(c);
  if (!rule) return null;
  const p = getPlayer(c, playerId);
  const due = idleDue(c, p);
  const salary = salaryFor(c, p);
  // `rising`: the pass after that costs more still.
  const rising = due.amount < salary && due.tiles.some((t) => t.stamps < (rule.maxStamps as number));
  return { tiles: due.tiles, amount: Math.min(due.amount, salary), rising };
}

/** Cưỡng chế on `propertyId`: why not, or null, and the lowest bid. */
export function forecloseOffer(state: StateLike, playerId: PlayerId, propertyId: string, data?: GameData): { block: ForecloseBlock | null; floor: number } {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  const sk = skillOf(c, p, 'foreclose');
  return { block: forecloseBlock(c, p, propertyId), floor: sk ? forecloseFloor(c, sk, propertyId) : 0 };
}

/** Mở phiên chợ: why not now, or null. */
export function whyCantMarket(state: StateLike, data?: GameData): 'sellers' | null {
  return marketBlock({ s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) });
}

/** The loose land of this player: what a market could make him sell. */
export function looseTilesOf(state: StateLike, playerId: PlayerId, data?: GameData): string[] {
  return getPlayer({ s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) }, playerId).bankrupt
    ? []
    : looseTiles({ s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) }, playerId);
}

/** The tiles of the stall this player may buy when his turn comes. */
export function marketChoicesOf(state: StateLike, playerId: PlayerId, data?: GameData): string[] {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  return state.pending?.type === 'marketBuy' ? marketChoices(c, getPlayer(c, playerId), state.pending.stall) : [];
}

/** Đi bão: for each face of the die, where the parade would stop and who would be taken along. */
export function paradePreview(state: StateLike, playerId: PlayerId, data?: GameData): { die: number; stop: number; swept: PlayerId[] }[] {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  return paradeRolls(skillOf(c, p, 'parade')).map(({ die }) => ({ die, stop: paradeStop(c, p.position, die), swept: paradeCrowd(c, p, die).map((q) => q.id) }));
}

/** May not change hands just now: it is on its way to the market or under the hammer. */
export function beingSold(state: StateLike, id: string, data?: GameData): boolean {
  return tiedUp({ s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) }, id);
}

/** Dân độ xe's garage: every vehicle, the best he has, the one his next roll is made with, and whether a card has everybody roll one die; null for anybody else. */
export function garageOf(state: StateLike, playerId: PlayerId, data?: GameData): { stages: Vehicle[]; best: number; next: number; oneDie: boolean } | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  const stages = vehiclesOf(c, p);
  return stages.length ? { stages, best: vehicleAt(c, p), next: drivenNow(c, p), oneDie: singleDieActive(c, p) } : null;
}

/** The tiles a roll with this vehicle can reach from where he stands: board index → chance. */
export function vehicleReach(state: StateLike, playerId: PlayerId, stage: number, data?: GameData): Map<number, number> {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  const n = c.d.board.length;
  return new Map([...vehicleOdds(vehiclesOf(c, p)[stage])].map(([steps, chance]) => [(p.position + steps) % n, chance]));
}

/** Bà trà đá's stall: what the next guest brings and how many more may come before her next turn; null without one. */
export function stallOf(state: StateLike, playerId: PlayerId, data?: GameData): { takes: number; seats: number; reach: number } | null {
  const c = { s: state as GameState, ev: [], d: data ?? dataFor(state.config.board) };
  const p = getPlayer(c, playerId);
  const t = p.stall && trait(c, p, 'tea_stall');
  if (!t || !p.stall) return null;
  return { takes: stallTakes(t, p.stall.chairs), seats: p.stall.shut ? 0 : (t.maxGuests as number) - p.stall.guests, reach: t.reach as number };
}

export type { ForecloseBlock, Vehicle };
export type { BuildBlock, ForceBuyBlock, MortgageBuyBlock, MoveHouseBlock, LoanOffer };
