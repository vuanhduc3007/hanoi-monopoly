/**
 * Character passives, drawbacks and skills — all driven by `characters.json`
 * entry types, never by character ID. Hooks are called by the engine at
 * fixed points: onTurnStart, onTurnEnd, onPassGo, onLand, onPayRent, onRentPaid,
 * onDrawCard, onCardDrawn, onPurchase, onBuild, onDoubles, onJailed, onBankrupt.
 */
import { activePlayers, emit, fail, getPlayer, hotelLevel, housesForHotel, jailMaxTurns, opponentsOf, ownedBy, teammates, type Ctx } from './ctx';
import { characterFor, type GameData, type TableKind, type TileDef } from './data';
import { expireEffectsOf, isImmune } from './effects';
import { owesTo, repayTasks } from './loans';
import { gain, payTask } from './money';
import { charactersOf, combined, skillAvailable, skillOf, skillsOf, trait, traitsOf } from './roles';
import { landRushSteps } from './rent';
import { speculation } from './speculation';
import { blockRewind, recordFlow, rewindBlock, snapshotTurn, splitFlow } from './timeRewind';
import type { DeckName, Effect, PayTask, PlayerState, Task } from './types';

// ---------------------------------------------------------------- queries

/** How much a board multiplies a money figure: `moneyScale` (every board) × the board's own. */
function moneyMultiplier(d: GameData, kind: 'startingCash' | 'goSalary'): number {
  const board = kind === 'startingCash' ? d.economy.startingCashMultiplier : d.economy.goSalaryMultiplier;
  return (d.economy.moneyScale?.[kind] ?? 1) * (board ?? 1);
}

/** A starting-cash figure as JSON lists it (economy.json's or a character's own) on this board, rounded up to tens. */
export function cashOnBoard(d: GameData, value: number): number {
  const m = moneyMultiplier(d, 'startingCash');
  return m === 1 ? value : Math.ceil((value * m) / 10 - 1e-9) * 10;
}

/** A salary figure as JSON lists it (economy.json's or a character's own) on this board. */
export function salaryOnBoard(d: GameData, value: number): number {
  return Math.ceil(value * moneyMultiplier(d, 'goSalary') - 1e-9) + (d.economy.goSalaryBonus ?? 0);
}

export function startingCash(d: GameData, characters: string[], players: number, table: TableKind = {}): number {
  const own = characters
    .map((id) => characterFor(d, id, players, table))
    .map((def) => [...def.passives, ...def.drawbacks].find((x) => x.type === 'starting_cash'))
    .filter((t): t is Effect => !!t);
  return cashOnBoard(d, combined(d.economy.startingCash, own.map((t) => t.value as number)));
}

/**
 * What the player's `pass`-th time through the start pays. Two passives count in tỷ as played
 * (not scaled by the board): Hướng dẫn viên's `salary_growth` adds `step` for every time he has
 * been through before, SVBK's `auto_salary_upgrade` is at least `salary` from a certain pass on.
 */
export function salaryAt(c: Ctx, p: PlayerState, pass: number): number {
  const base = combined(c.d.economy.goSalary, traitsOf(c, p, 'go_salary').map((t) => t.value as number));
  const growth = trait(c, p, 'salary_growth');
  const salary = salaryOnBoard(c.d, base) + (growth ? (pass - 1) * (growth.step as number) : 0);
  const grad = trait(c, p, 'auto_salary_upgrade');
  return grad && pass >= (grad.afterGoPasses as number) ? Math.max(salary, grad.salary as number) : salary;
}

/** What the player's next time through the start pays. */
export function salaryFor(c: Ctx, p: PlayerState): number {
  return salaryAt(c, p, p.goPasses + 1);
}

/** Bank list price after character discounts (only for buying at list price). */
export function purchasePrice(c: Ctx, p: PlayerState, propertyId: string): number {
  const def = c.d.ownables[propertyId];
  let price = def.price;
  for (const t of traitsOf(c, p, 'purchase_discount')) {
    const props: string[] = t.properties ?? [];
    const groups: string[] = t.groups ?? [];
    if (props.includes(propertyId) || (def.group && groups.includes(def.group))) {
      price = price * (1 - (t.rate as number));
    }
  }
  return Math.ceil(price - 1e-9);
}

/** Thánh săn sale: what the auction winner actually pays. */
export function auctionPrice(c: Ctx, p: PlayerState, bid: number): number {
  const t = trait(c, p, 'auction_discount');
  return t ? Math.ceil(bid * (1 - (t.rate as number)) - 1e-9) : bid;
}

/** Thánh săn sale's Flash sale price for an unowned tile. */
export function flashSalePrice(c: Ctx, sk: Effect, propertyId: string): number {
  return Math.ceil(c.d.ownables[propertyId].price * (1 - (sk.rate as number)) - 1e-9);
}

/**
 * How much the owner raises a tile's rent, applied after the full-group doubling: Chủ trọ's
 * `rent_bonus_groups` and Tăng giá phòng raises (`rentBoosts`), Tiếp viên's airport
 * (`rent_bonus_properties`), Tù nhân while he is in jail (`jail_rent_bonus`), and Điện lực and
 * Nước sạch with Phú thợ điện and Thủy Tinh on one side (`power_pair`).
 */
export function ownerRentFactor(
  c: Ctx,
  owner: PlayerState,
  propertyId: string,
  hotel = c.s.ownables[propertyId].level >= hotelLevel(c),
): number {
  let f = 1;
  const group = c.d.ownables[propertyId].group;
  for (const t of traitsOf(c, owner, 'rent_bonus_groups')) {
    if (group && (t.groups as string[]).includes(group)) f *= 1 + (t.rate as number);
  }
  // Tăng giá phòng is for rooms: a hotel's rent is not raised (it would end the game alone).
  const raises = hotel ? 0 : (owner.rentBoosts?.[propertyId] ?? 0);
  const sk = skillOf(c, owner, 'raise_rent');
  if (raises > 0 && sk) f *= 1 + raises * (sk.rate as number);
  for (const t of traitsOf(c, owner, 'rent_bonus_properties')) {
    if ((t.properties as string[]).includes(propertyId)) f *= 1 + (t.rate as number);
  }
  if (owner.inJail) for (const t of traitsOf(c, owner, 'jail_rent_bonus')) f *= 1 + (t.rate as number);
  const pair = group ? null : powerPair(c, owner);
  if (pair && (pair.properties as string[]).includes(propertyId)) f *= pair.multiplier as number;
  return f;
}

/**
 * `power_pair`: the tiles it lists pay more while the owner's side (one player in a Song nhân
 * vật game) also has the `partner`. Both characters carry it; it counts once.
 */
export function powerPair(c: Ctx, owner: PlayerState): Effect | null {
  const side = activePlayers(c).filter((q) => q.id === owner.id || teammates(c, q.id, owner.id));
  for (const q of side) {
    for (const t of traitsOf(c, q, 'power_pair')) {
      if (side.some((x) => charactersOf(x).includes(t.partner as string))) return t;
    }
  }
  return null;
}

/** What is between this payer and this owner: money he owes Tín dụng đen, Kỹ thuật viên's own discount. */
export function payerRentFactor(c: Ctx, payer: PlayerState, ownerId: string, propertyId: string): number {
  let f = 1;
  const debt = trait(c, getPlayer(c, ownerId), 'debtor_rent');
  if (debt && owesTo(payer, ownerId)) f *= 1 + (debt.rate as number);
  const own = trait(c, payer, 'rent_discount_kinds');
  if (own && (own.kinds as string[]).includes(c.d.ownables[propertyId].kind)) f *= 1 - (own.rate as number);
  return f;
}

/** Thợ xây: building cost after `build_discount`. */
export function buildCostFor(c: Ctx, p: PlayerState, propertyId: string): number {
  const base = c.d.ownables[propertyId].buildCost ?? 0;
  const t = trait(c, p, 'build_discount');
  return t ? Math.ceil(base * (1 - (t.rate as number)) - 1e-9) : base;
}

export function canOwn(c: Ctx, p: PlayerState, propertyId: string): boolean {
  return !traitsOf(c, p, 'forbidden_properties').some((t) => (t.properties as string[]).includes(propertyId));
}

/** Highest building level this player may reach (Cò đất: no hotels). */
export function maxLevel(c: Ctx, p: PlayerState): number {
  return trait(c, p, 'no_hotels') ? housesForHotel(c) : hotelLevel(c);
}

export function cardPayMultiplier(c: Ctx, p: PlayerState): number {
  return traitsOf(c, p, 'card_payment_multiplier').reduce((m, t) => m * (t.value as number), 1);
}

export function taxAmount(c: Ctx, p: PlayerState, taxRef: string): number {
  const own = traitsOf(c, p, 'tax_override').filter((x) => x.tax === taxRef);
  const base = Math.max(0, combined(c.d.economy.taxes[taxRef], own.map((x) => x.amount as number)));
  // Cán bộ thuế pays his own taxes in full and then some (an example to the ward).
  const mult = trait(c, p, 'tax_multiplier');
  return mult ? Math.ceil(base * (mult.value as number) - 1e-9) : base;
}

/** Cán bộ thuế's Truy thu: the share of the target's cash, rounded down to tens, up to `maxAmount`. */
export function auditAmount(sk: Effect, targetCash: number): number {
  const share = Math.floor((Math.max(0, targetCash) * (sk.rate as number)) / 10) * 10;
  return Math.min(share, (sk.maxAmount as number | undefined) ?? Infinity);
}

/** Percent for pay_percent_cash cards (EV10), honouring character overrides. */
export function eventPercent(c: Ctx, p: PlayerState, cardId: string, effect: Effect): number {
  const t = traitsOf(c, p, 'event_override').find((x) => x.card === cardId);
  if (t) return t.percent as number;
  return (ownAmount(c, p, effect) ?? effect.percent) as number;
}

/** A card's own number for one of the player's characters (`overrides`), if it names any. */
export function ownAmount(c: Ctx, p: PlayerState, effect: Effect): number | undefined {
  if (!c.s.config.characters || !effect.overrides) return undefined;
  return charactersOf(p)
    .map((id) => effect.overrides[id] as number | undefined)
    .find((x) => x !== undefined);
}

/**
 * Tài xế Grab ±1 settings from `adjust_roll`: optional `directions` (default
 * [1, -1]), optional `cost` paid into the Quỹ per use (default 0) and
 * optional `maxUses` per game (default unlimited).
 */
export function adjustRule(
  c: Ctx,
  p: PlayerState,
): { directions: number[]; cost: number; maxUses: number } | null {
  const t = trait(c, p, 'adjust_roll');
  if (!t) return null;
  const step = (t.delta as number) ?? 1;
  const dirs = (t.directions as number[] | undefined) ?? [1, -1];
  return {
    directions: dirs.map((x) => Math.sign(x) * step),
    cost: (t.cost as number | undefined) ?? 0,
    maxUses: (t.maxUses as number | undefined) ?? Infinity,
  };
}

/** A roll that leaves him in jail: no doubles, and not the last attempt. */
export function staysInJail(c: Ctx, p: PlayerState, { dice, context }: { dice: number[]; context: 'normal' | 'jail' }): boolean {
  const doubles = dice.length === 2 && dice[0] === dice[1];
  return context === 'jail' && !doubles && p.jailTurns + 1 < jailMaxTurns(c);
}

/** What he may still do to this roll. No ±1 when he does not move at all. */
export function postRollOptions(
  c: Ctx,
  p: PlayerState,
  roll: { dice: number[]; context: 'normal' | 'jail' },
): { adjust: boolean; reroll: boolean; thirdDie: boolean } {
  const rule = adjustRule(c, p);
  return {
    adjust: !!rule && !staysInJail(c, p, roll) && !p.lapAdjustUsed && p.adjustUses < rule.maxUses && p.cash >= rule.cost,
    reroll: skillAvailable(c, p, 'reroll'),
    thirdDie: roll.context === 'normal' && skillAvailable(c, p, 'third_die'),
  };
}

// ---------------------------------------------------------------- hooks

/**
 * Consume the skill of this type. With `skillCooldownRounds` > 0 it comes back after that
 * many of the player's own turns, unless the skill is marked `recharge: false`.
 */
export function useUpSkill(c: Ctx, p: PlayerState, type: string): void {
  const { skill, slot } = skillsOf(c, p).find((x) => x.skill.type === type)!;
  slot.skillUsed = true;
  // Song nhân vật: what the other skill did this turn cannot be turned back.
  if (type !== 'rewind') blockRewind(c, p.id);
  if (skill.recharge === false) return;
  // A skill may set its own `cooldownRounds`; otherwise the shared rule applies.
  const rounds = (skill.cooldownRounds as number | undefined) ?? c.d.characterRules.skillCooldownRounds ?? 0;
  if (rounds > 0) slot.skillCooldown = rounds;
}

/** The player's used skills are ready again at once (a card). Returns false when none was used. */
export function readySkills(c: Ctx, p: PlayerState): boolean {
  let any = false;
  for (const { skill, slot } of skillsOf(c, p)) {
    if (!slot.skillUsed) continue;
    any = true;
    slot.skillUsed = false;
    delete slot.skillCooldown;
    emit(c, 'skillReady', { player: p.id, skill: skill.type });
  }
  return any;
}

export function onTurnStart(c: Ctx, p: PlayerState): void {
  expireEffectsOf(c, p.id);
  for (const { skill, slot } of skillsOf(c, p)) {
    if (!slot.skillUsed || !slot.skillCooldown) continue;
    slot.skillCooldown -= 1;
    if (slot.skillCooldown === 0) {
      slot.skillUsed = false;
      delete slot.skillCooldown;
      emit(c, 'skillReady', { player: p.id, skill: skill.type });
    }
  }
  p.doublesCount = 0;
  snapshotTurn(c, p);
}

/** The player's turn is over. Tù nhân is paid for every one he ends in jail. */
export function onTurnEnd(c: Ctx, p: PlayerState): void {
  const wage = p.inJail ? trait(c, p, 'jail_wage') : undefined;
  if (wage) gain(c, p, wage.amount as number, 'jailWage');
}

/** Somebody goes to jail. Returns what he pays the Cảnh sát playing against him. */
export function onJailed(c: Ctx, p: PlayerState): Task[] {
  return opponentsOf(c, p).flatMap((q) => {
    const t = trait(c, q, 'jail_bounty');
    return t ? [payTask(p.id, { kind: 'player', id: q.id }, t.amount as number, 'other', 'jailBounty')] : [];
  });
}

/** Anybody rolls doubles: J79's song plays and the bank pays him his royalty. */
export function onDoubles(c: Ctx): void {
  for (const q of activePlayers(c)) {
    const t = trait(c, q, 'doubles_royalty');
    if (t) gain(c, q, t.amount as number, 'royalty');
  }
}

/** A house, a hotel or works went up: the Tổ trưởng dân phố playing against the builder takes his fee. */
export function onBuild(c: Ctx, builder: PlayerState): void {
  for (const q of opponentsOf(c, builder)) {
    const t = trait(c, q, 'build_fee');
    if (t) handOver(c, builder, q, t.amount as number, 'buildFee');
  }
}

/** A small sum from one player straight to another, as far as he has it (never a debt). */
function handOver(c: Ctx, from: PlayerState, to: PlayerState, most: number, reason: string): void {
  const amount = Math.min(most, Math.max(0, from.cash));
  if (amount <= 0) return;
  from.cash -= amount;
  to.cash += amount;
  recordFlow(c, from.id, { kind: 'player', id: to.id }, amount);
  emit(c, 'payment', { from: from.id, to: { kind: 'player', id: to.id }, amount, kind: 'other', reason });
}

/** Salary and lap passives. Returns payments due right away (loan repayments), before the tile is handled. */
export function onPassGo(c: Ctx, p: PlayerState): Task[] {
  p.goPasses += 1;
  p.lapAdjustUsed = false;
  const grad = trait(c, p, 'auto_salary_upgrade');
  if (grad && p.goPasses === grad.afterGoPasses) emit(c, 'skillTriggered', { player: p.id, skill: grad.type, amount: grad.salary });
  const salary = salaryAt(c, p, p.goPasses);
  p.cash += salary;
  emit(c, 'salary', { player: p.id, amount: salary, passes: p.goPasses });
  // Streamer Tộc trưởng: opponents donate a little of their salary to his stream.
  for (const q of opponentsOf(c, p)) {
    const t = trait(c, q, 'opponent_go_donation');
    if (t) handOver(c, p, q, t.amount as number, 'donate');
  }
  // F0 chứng khoán: dividend on the list price of unmortgaged holdings.
  const div = trait(c, p, 'dividend');
  if (div) {
    const total = ownedBy(c, p.id)
      .filter((id) => !c.s.ownables[id].mortgaged)
      .reduce((a, id) => a + c.d.ownables[id].price, 0);
    const amount = Math.ceil(total * (div.rate as number) - 1e-9);
    if (amount > 0) {
      p.cash += amount;
      emit(c, 'gain', { player: p.id, amount, reason: 'dividend' });
    }
  }
  // Tổ trưởng dân phố: sets an example and gives to the Quỹ every lap.
  const don = trait(c, p, 'go_donation');
  if (don) {
    const amount = Math.min(don.amount as number, p.cash);
    const toFund = c.s.config.scholarshipFund;
    p.cash -= amount;
    if (toFund) c.s.fund += amount;
    recordFlow(c, p.id, { kind: toFund ? 'fund' : 'bank' }, amount);
    emit(c, 'payment', { from: p.id, to: { kind: toFund ? 'fund' : 'bank' }, amount, kind: 'fee', reason: 'goDonation' });
  }
  const hoard = landRushSteps(c) > 0 ? speculation(c, p).amount : 0;
  return [...repayTasks(c, p), ...(hoard ? [payTask(p.id, { kind: 'fund' }, hoard, 'tax', 'speculation')] : [])];
}

/** Extra tasks / overrides when a player stops on a tile. */
export function onLand(c: Ctx, p: PlayerState, tile: TileDef): { tasks: Task[]; ignoreGoToJail: boolean } {
  const tasks: Task[] = [];
  let ignoreGoToJail = false;
  if (tile.ref === 'GOTOJAIL' && trait(c, p, 'ignore_go_to_jail_tile')) ignoreGoToJail = true;
  for (const t of traitsOf(c, p, 'landing_fee')) {
    if ((t.properties as string[]).includes(tile.ref)) {
      tasks.push({
        t: 'pay',
        from: p.id,
        to: t.to === 'fund' ? { kind: 'fund' } : { kind: 'bank' },
        amount: t.amount as number,
        kind: 'fee',
        reason: 'characterFee',
      });
    }
  }
  if (tile.ref === 'PARK') {
    const bonus = trait(c, p, 'park_bonus');
    if (bonus) {
      const amount = c.s.config.scholarshipFund ? bonus.amount : bonus.amountWhenFundOff;
      tasks.push({ t: 'gain', player: p.id, amount: amount as number, reason: 'parkBonus' });
    }
  }
  return { tasks, ignoreGoToJail };
}

/**
 * Before rent is paid: the payer confirms with "Trả tiền" (and Ninja Lead may
 * use Ăn vạ instead, Đại Ái Tiên Tôn may turn the turn back). Short of cash without either,
 * the payment goes straight to the raise-cash decision. Returns true if a decision is pending.
 */
export function onPayRent(c: Ctx, payer: PlayerState, task: PayTask, raw: number, propertyId: string): boolean {
  if (task.amount <= 0) return false;
  const discount = skillAvailable(c, payer, 'rent_discount');
  // Đại Ái Tiên Tôn may turn the turn back right here instead of paying first.
  const rewind = rewindBlock(c, payer) === null;
  // Short of cash and nothing to decide: straight to raising cash (one menu, not two steps).
  if (!discount && !rewind && payer.cash < task.amount) return false;
  c.s.pending = { type: 'payRent', player: payer.id, task, raw, propertyId, discount, ...(rewind ? { rewind: true as const } : {}) };
  emit(c, 'decisionRequired', { decision: 'payRent', player: payer.id, amount: task.amount, propertyId, discount, rewind });
  return true;
}

/**
 * After rent was actually paid: viewers' gifts to a Streamer on air and Idol TikTok's bonus (both
 * from the bank), and what Phú thợ điện's solar panel on the tile brings him.
 */
export function onRentPaid(c: Ctx, payerId: string, ownerId: string, paid: number, propertyId: string): void {
  if (paid <= 0) return;
  for (const e of c.s.activeEffects) {
    const rate = e.effect.type === 'stream_fundraiser' ? (e.effect.rentShare as number | undefined) : undefined;
    if (!rate || e.activator === payerId || teammates(c, e.activator, payerId)) continue;
    gain(c, getPlayer(c, e.activator), Math.ceil(paid * rate - 1e-9), 'streamGift');
  }
  const owner = c.s.players.find((x) => x.id === ownerId);
  if (!owner || owner.bankrupt) return;
  const t = trait(c, owner, 'rent_bonus_from_bank');
  if (t) {
    const bonus = Math.max(t.min as number, Math.ceil(paid * (t.rate as number) - 1e-9));
    owner.cash += bonus;
    emit(c, 'rentBonus', { player: owner.id, amount: bonus });
  }
  solarShare(c, payerId, owner, paid, propertyId);
}

/** The panel's share: out of an opponent's rent; on a tile of his own side the bank buys the power on top of it. */
function solarShare(c: Ctx, payerId: string, owner: PlayerState, paid: number, propertyId: string): void {
  const host = c.s.players.find((x) => x.id === c.s.ownables[propertyId]?.solar);
  if (!host || host.bankrupt) return;
  const rate = (skillOf(c, host, 'solar_panel')?.rate as number | undefined) ?? 0;
  if (host.id === owner.id || teammates(c, host.id, owner.id)) return gain(c, host, Math.ceil(paid * rate - 1e-9), 'solar');
  const share = Math.min(Math.ceil(paid * rate - 1e-9), Math.max(0, owner.cash));
  if (share <= 0) return;
  owner.cash -= share;
  host.cash += share;
  splitFlow(c, payerId, owner.id, host.id, share);
  emit(c, 'payment', { from: owner.id, to: { kind: 'player', id: host.id }, amount: share, kind: 'other', reason: 'solar', propertyId });
}

/** Nghiện Tarot: draw two, choose one, for the listed decks. */
export function onDrawCard(c: Ctx, p: PlayerState, deck: DeckName): 'drawTwo' | 'normal' {
  const t = trait(c, p, 'draw_two_choose_one');
  return t && (t.decks as string[]).includes(deck) ? 'drawTwo' : 'normal';
}

/** A card was drawn: MC danh hài's fee for presenting an opponent's. */
export function onCardDrawn(c: Ctx, drawer: PlayerState): void {
  for (const q of opponentsOf(c, drawer)) {
    const t = trait(c, q, 'show_fee');
    if (t) gain(c, q, t.amount as number, 'showFee');
  }
}

/** Cò đất: commission whenever an opponent buys from the bank. */
export function onPurchase(c: Ctx, buyerId: string): void {
  for (const p of opponentsOf(c, getPlayer(c, buyerId))) {
    const t = trait(c, p, 'commission_on_opponent_bank_purchase');
    if (t) {
      p.cash += t.amount as number;
      emit(c, 'commission', { player: p.id, amount: t.amount, buyer: buyerId });
    }
  }
}

/**
 * Most the bailout covers: `maxAmount`, or with `scaleWithBoard` grown like starting cash
 * (`moneyScale`, and more on bigger boards where rents run higher), rounded up to tens.
 */
export function bailoutMax(d: GameData, sk: Effect): number {
  const base = sk.maxAmount as number;
  return sk.scaleWithBoard ? cashOnBoard(d, base) : base;
}

/** Thiếu gia Vin: the bank covers the shortfall (≤ max), once a game (a passive). Returns true if saved. */
export function onBankrupt(c: Ctx, p: PlayerState, shortfall: number): boolean {
  const t = trait(c, p, 'bailout');
  if (!t || p.bailoutUsed) return false;
  if (shortfall > bailoutMax(c.d, t)) return false;
  p.bailoutUsed = true;
  p.cash += shortfall;
  emit(c, 'bailout', { player: p.id, amount: shortfall });
  return true;
}

// ---------------------------------------------------------------- Giải hạn

/**
 * Can this event card hurt player p? Giải hạn is only offered for those —
 * nobody would cancel a gift (EV01, EV04, EV14…).
 */
export function eventHarms(c: Ctx, effect: Effect, p: PlayerState, drawerId: string, cardId: string): boolean {
  if (isImmune(c, p, cardId, effect)) return false;
  // Paid to him or a teammate: it costs him nothing.
  const collects = (id: string | null) => !!id && (id === p.id || teammates(c, id, p.id));
  switch (effect.type) {
    case 'bank_pays_all':
    case 'bank_pays_owners':
    case 'richest_cash_gain':
    case 'drawer_gain':
    case 'bank_to_fund':
    case 'amnesty':
    case 'skill_ready':
    case 'auction_random':
    case 'fund_share':
      return false;
    // A card about somebody else's character is no business of his (its fallback may be).
    case 'character_pays':
    case 'character_pays_each':
    case 'character_jail':
    case 'character_gain':
    case 'character_skill_ready': {
      const who = activePlayers(c).find((x) => charactersOf(x).includes(effect.character));
      if (!who) return !!effect.fallback && eventHarms(c, effect.fallback, p, drawerId, cardId);
      return who.id === p.id && effect.type !== 'character_gain' && effect.type !== 'character_skill_ready';
    }
    case 'unmortgage_interest':
      return (effect.value as number) > c.d.economy.unmortgageInterest;
    case 'repairs_all':
      return ownedBy(c, p.id).some((id) => c.s.ownables[id].level > 0);
    case 'owners_pay_bank':
      return ownedBy(c, p.id).some((id) => (effect.groups as string[]).includes(c.d.ownables[id].group ?? ''));
    case 'each_roll_one_die':
      return effect.then !== 'go_to_jail' || !p.inJail; // already there: he does not roll
    case 'all_pay_owner':
      return !collects(c.s.ownables[effect.property as string].owner);
    case 'composite':
      return (effect.effects as Effect[]).some((e) => eventHarms(c, e, p, drawerId, cardId));
    case 'all_pay_character': {
      const target = activePlayers(c).find((x) => charactersOf(x).includes(effect.character));
      if (!target) return eventHarms(c, effect.fallback, p, drawerId, cardId);
      return !collects(target.id);
    }
    default:
      return true;
  }
}

/** Active player who may cancel this event for themself, if any. */
export function eventCancelCandidate(c: Ctx, cardId: string, drawerId: string): PlayerState | undefined {
  const card = c.d.cards[cardId];
  return activePlayers(c).find(
    (p) => skillAvailable(c, p, 'cancel_event_for_self') && eventHarms(c, card.effect, p, drawerId, cardId),
  );
}

export function requireSkill(c: Ctx, p: PlayerState, type: string): void {
  if (!skillAvailable(c, p, type)) fail(`Skill ${type} not available for ${p.id}`);
}
