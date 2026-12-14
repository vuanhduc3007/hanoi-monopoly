/**
 * Character passives, drawbacks and skills — all driven by `characters.json`
 * entry types, never by character ID. Hooks are called by the engine at
 * fixed points: onTurnStart, onPassGo, onLand, onPayRent, onRentPaid,
 * onDrawCard, onPurchase, onBankrupt.
 */
import { activePlayers, emit, fail, hotelLevel, housesForHotel, opponentsOf, ownedBy, type Ctx } from './ctx';
import { characterFor, type GameData, type TableKind, type TileDef } from './data';
import { expireEffectsOf, isImmune } from './effects';
import { repayTasks } from './loans';
import { charactersOf, combined, rolesOf, skillAvailable, skillOf, trait, traitsOf } from './roles';
import { blockRewind, recordFlow, rewindBlock, snapshotTurn } from './timeRewind';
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

export function salaryFor(c: Ctx, p: PlayerState): number {
  let salary = combined(c.d.economy.goSalary, traitsOf(c, p, 'go_salary').map((t) => t.value as number));
  // SVBK's Tốt nghiệp: a passive (it used to be the skill slot).
  const grad = trait(c, p, 'auto_salary_upgrade');
  if (grad && p.goPasses >= (grad.afterGoPasses as number)) salary = grad.value as number;
  return salaryOnBoard(c.d, salary);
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
 * Chủ trọ: rent factor on the owner's tile from `rent_bonus_groups` and Tăng giá phòng
 * raises (`rentBoosts`), applied after the full-group doubling.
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

export function postRollOptions(c: Ctx, p: PlayerState): { adjust: boolean; reroll: boolean } {
  const rule = adjustRule(c, p);
  return {
    adjust: !!rule && !p.lapAdjustUsed && p.adjustUses < rule.maxUses && p.cash >= rule.cost,
    reroll: skillAvailable(c, p, 'reroll'),
  };
}

// ---------------------------------------------------------------- hooks

/**
 * Consume the skill of this type. With `skillCooldownRounds` > 0 it comes back after that
 * many of the player's own turns, unless the skill is marked `recharge: false`.
 */
export function useUpSkill(c: Ctx, p: PlayerState, type: string): void {
  const { def, slot } = rolesOf(c, p).find((r) => r.def.skill.type === type)!;
  slot.skillUsed = true;
  // Song nhân vật: what the other skill did this turn cannot be turned back.
  if (type !== 'rewind') blockRewind(c, p.id);
  if (def.skill.recharge === false) return;
  // A skill may set its own `cooldownRounds`; otherwise the shared rule applies.
  const rounds = (def.skill.cooldownRounds as number | undefined) ?? c.d.characterRules.skillCooldownRounds ?? 0;
  if (rounds > 0) slot.skillCooldown = rounds;
}

export function onTurnStart(c: Ctx, p: PlayerState): void {
  expireEffectsOf(c, p.id);
  for (const { def, slot } of rolesOf(c, p)) {
    if (!slot.skillUsed || !slot.skillCooldown) continue;
    slot.skillCooldown -= 1;
    if (slot.skillCooldown === 0) {
      slot.skillUsed = false;
      delete slot.skillCooldown;
      emit(c, 'skillReady', { player: p.id, skill: def.skill.type });
    }
  }
  p.doublesCount = 0;
  snapshotTurn(c, p);
}

/** Salary and lap passives. Returns payments due right away (loan repayments), before the tile is handled. */
export function onPassGo(c: Ctx, p: PlayerState): Task[] {
  p.goPasses += 1;
  p.lapAdjustUsed = false;
  const grad = trait(c, p, 'auto_salary_upgrade');
  if (grad && p.goPasses === grad.afterGoPasses) emit(c, 'skillTriggered', { player: p.id, skill: grad.type });
  const salary = salaryFor(c, p);
  p.cash += salary;
  emit(c, 'salary', { player: p.id, amount: salary, passes: p.goPasses });
  // Streamer Tộc trưởng: opponents donate a little of their salary to his stream.
  for (const q of opponentsOf(c, p)) {
    const t = trait(c, q, 'opponent_go_donation');
    if (!t) continue;
    const amount = Math.min(t.amount as number, Math.max(0, p.cash));
    if (amount <= 0) continue;
    p.cash -= amount;
    q.cash += amount;
    recordFlow(c, p.id, { kind: 'player', id: q.id }, amount);
    emit(c, 'payment', { from: p.id, to: { kind: 'player', id: q.id }, amount, kind: 'other', reason: 'donate' });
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
    emit(c, 'payment', { from: p.id, to: { kind: toFund ? 'fund' : 'bank' }, amount, kind: 'fee', reason: 'goDonation' });
  }
  return repayTasks(c, p);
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
 * use Ăn vạ instead, Đại Ái Tiên Tôn may turn the turn back). Short of cash without either, the payment goes straight to the
 * raise-cash decision. Returns true if a decision is pending.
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

/** After rent was actually paid: Idol TikTok bonus from the bank. */
export function onRentPaid(c: Ctx, ownerId: string, paid: number): void {
  if (paid <= 0) return;
  const owner = c.s.players.find((x) => x.id === ownerId);
  if (!owner || owner.bankrupt) return;
  const t = trait(c, owner, 'rent_bonus_from_bank');
  if (!t) return;
  const bonus = Math.max(t.min as number, Math.ceil(paid * (t.rate as number) - 1e-9));
  owner.cash += bonus;
  emit(c, 'rentBonus', { player: owner.id, amount: bonus });
}

/** Nghiện Tarot: draw two, choose one, for the listed decks. */
export function onDrawCard(c: Ctx, p: PlayerState, deck: DeckName): 'drawTwo' | 'normal' {
  const t = trait(c, p, 'draw_two_choose_one');
  return t && (t.decks as string[]).includes(deck) ? 'drawTwo' : 'normal';
}

/** Cò đất: commission whenever an opponent buys from the bank. */
export function onPurchase(c: Ctx, buyerId: string): void {
  for (const p of activePlayers(c)) {
    if (p.id === buyerId) continue;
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
  switch (effect.type) {
    case 'bank_pays_all':
    case 'bank_pays_owners':
    case 'richest_cash_gain':
    case 'drawer_gain':
    case 'bank_to_fund':
      return false;
    case 'unmortgage_interest':
      return (effect.value as number) > c.d.economy.unmortgageInterest;
    case 'repairs_all':
      return ownedBy(c, p.id).some((id) => c.s.ownables[id].level > 0);
    case 'owners_pay_bank':
      return ownedBy(c, p.id).some((id) => (effect.groups as string[]).includes(c.d.ownables[id].group ?? ''));
    case 'all_pay_owner':
      return c.s.ownables[effect.property as string].owner !== p.id;
    case 'composite':
      return (effect.effects as Effect[]).some((e) => eventHarms(c, e, p, drawerId, cardId));
    case 'all_pay_character': {
      const target = activePlayers(c).find((x) => charactersOf(x).includes(effect.character));
      if (!target) return eventHarms(c, effect.fallback, p, drawerId, cardId);
      return target.id !== p.id;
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
