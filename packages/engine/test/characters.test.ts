import { describe, expect, it } from 'vitest';
import {
  applyAction,
  auctionStartBid,
  bailoutMax,
  botAction,
  cashOnBoard,
  characterFor,
  createGame,
  dataFor,
  defaultData,
  perPlayer,
  salaryOf,
  taxOf,
} from '../src';
import { D, G, has, listedCash, testData, withCharacter } from './helpers';

// Character numbers come from characters.json so balancing never breaks the tests.
const CH = D.characters;
const num = (v: unknown) => v as number;
const bail = () => CH.C01.passives.find((t) => t.type === 'bailout')!;

describe('character data', () => {
  it('every passive/drawback/skill type in characters.json is covered by this suite', () => {
    const covered = new Set([
      'go_salary', 'purchase_discount', 'event_override', 'tax_override', 'bailout',
      'ignore_go_to_jail_tile', 'immune_events', 'landing_fee', 'rent_discount',
      'adjust_roll', 'reroll', 'rent_bonus_from_bank', 'card_payment_multiplier', 'block_rent',
      'commission_on_opponent_bank_purchase', 'no_hotels', 'rent_multiplier',
      'draw_two_choose_one', 'forbidden_properties', 'cancel_event_for_self', 'park_bonus',
      'starting_cash', 'auto_salary_upgrade', 'free_jail_exit', 'travel',
      // C09–C12: test/newcharacters.test.ts
      'gamble_payment', 'host_sicbo', 'build_discount', 'free_build', 'dividend', 'buy_mortgaged',
      'go_donation', 'collect_contribution',
      // Active skills for C01 / C07: test/characters3.test.ts
      'buyout', 'scholarship',
      // C13–C17: test/characters3.test.ts
      'auction_discount', 'flash_sale', 'rent_bonus_groups', 'raise_rent', 'move_house',
      'loan_shark', 'forced_loan', 'portal',
      // C18–C20: test/characters4.test.ts
      'opponent_go_donation', 'stream_fundraiser', 'rewind', 'revive',
      // C12 / C16 reworked, C21–C30: test/characters5.test.ts
      'build_fee', 'debtor_rent', 'jail_bounty', 'jail_choice', 'arrest', 'salary_growth', 'tour', 'rent_discount_kinds', 'overtime',
      'jail_rent_bonus', 'jail_wage', 'self_jail', 'tile_works', 'forced_purchase', 'power_pair', 'solar_panel', 'flood',
      // C19 reworked, C31–C35: test/characters6.test.ts
      'idle_tax', 'foreclose', 'parade', 'bad_luck', 'burn_luck', 'tea_stall', 'move_stall', 'stall_fee', 'market', 'vehicle', 'gear_down',
      'show_fee', 'promote', 'sail', 'doubles_royalty', 'concert', 'airport_shuttle', 'rent_bonus_properties', 'third_die',
    ]);
    for (const ch of Object.values(D.characters)) {
      for (const t of [...ch.passives, ...ch.drawbacks, ch.skill]) expect(covered).toContain(t.type);
    }
  });

  it('characters off (Cổ điển): no passives apply', () => {
    const g = G.create(['C01', 'C08'], { characters: false });
    expect(g.cash('p2')).toBe(1500);
    g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(1700);
  });

  it('salaryOf and taxOf tell clients exactly what GO pays and a tax tile asks, whoever is playing', () => {
    for (const id of Object.keys(CH)) {
      const g = G.create([id, id === 'C08' ? 'C05' : 'C08']).setCurrent('p1');
      const [salary, tax] = [salaryOf(g.s, 'p1', g.d), taxOf(g.s, 'p1', 'TAX1', g.d)];
      // One step short of GO: passes it and stops on the tax tile.
      // Dân độ xe begins with one die.
      if (id === 'C35') g.at('p1', 39).roll('p1', 5);
      else g.at('p1', 39).roll('p1', 2, 3);
      while (g.s.pending?.type === 'postRoll') g.do({ type: 'confirmRoll', player: 'p1' });
      if (g.s.pending?.type === 'gamble') g.do({ type: 'gamble', player: 'p1', pick: null });
      const passed = g.events.filter((e) => e.type === 'salary').reduce((m, e) => m + (e.amount as number), 0);
      const paid = g.events.find((e) => e.type === 'payment' && e.kind === 'tax');
      expect(passed, id).toBe(salary);
      expect(paid?.amount ?? 0, id).toBe(tax);
    }
  });
});

describe('C01 Thiếu gia Vin', () => {
  it('go_salary (onPassGo)', () => {
    const g = G.create(['C01', null]);
    g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(1500 + num(CH.C01.passives[0].value));
  });

  it('purchase_discount on P10/P11/P13/P14 at list price only', () => {
    const g = G.create(['C01', null]);
    g.setCurrent('p1').at('p1', 15).roll('p1', 1, 2);
    const price = D.ownables.P10.price - Math.ceil(D.ownables.P10.price * num(CH.C01.passives[1].rate));
    expect(g.s.pending).toMatchObject({ type: 'buy', propertyId: 'P10', price });
    g.do({ type: 'buy', player: 'p1' });
    expect(g.cash('p1')).toBe(1500 - price);
  });

  it('tax_override: TAX1 costs 300', () => {
    const g = G.create(['C01', null]);
    g.setCurrent('p1').at('p1', 1).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(1200);
    expect(g.s.fund).toBe(300);
  });

  it('event_override: EV10 takes 20%', () => {
    const g = G.create([null, 'C01']);
    g.draw('p1', 'EV10');
    expect(g.cash('p2')).toBe(1200);
  });

  it('bailout (onBankrupt): bank covers a shortfall up to maxAmount', () => {
    const g = G.create(['C01', null]).give('p2', ['P01']).give('p2', ['P02'], { level: 5 }).setCash('p1', 100);
    const hotel = D.ownables.P02.rent!.hotel;
    expect(hotel - 100).toBeLessThanOrEqual(num(bail().maxAmount));
    g.setCurrent('p1').at('p1', 0).roll('p1', 1, 2); // → P02 hotel
    expect(g.s.pending).toMatchObject({ type: 'liquidation', player: 'p1' });
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(g.p('p1')).toMatchObject({ bankrupt: false, bailoutUsed: true, skillUsed: false, cash: 0 });
    expect(g.cash('p2')).toBe(1500 + hotel);
  });

  it('bailout does not save a shortfall above maxAmount', () => {
    const g = G.create(['C01', null, null]).give('p2', ['P21']).give('p2', ['P22'], { level: 5 }).setCash('p1', 0);
    expect(D.ownables.P22.rent!.hotel).toBeGreaterThan(num(bail().maxAmount));
    g.setCurrent('p1').at('p1', 36).roll('p1', 1, 2); // → Hồ Gươm hotel
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(g.p('p1').bankrupt).toBe(true);
  });

  it('scaleWithBoard: the bailout grows like starting cash on bigger boards', () => {
    const sk = bail();
    expect(sk.scaleWithBoard).toBe(true);
    expect(bailoutMax(D, sk)).toBe(num(sk.maxAmount));
    for (const board of ['extended', 'large'] as const) {
      const d = testData(board);
      const m = d.economy.startingCashMultiplier!;
      expect(bailoutMax(d, sk)).toBe(Math.ceil((num(sk.maxAmount) * m) / 10 - 1e-9) * 10);
    }
    // a shortfall above the 40-tile cap but within the 56-tile one is covered there
    const big = bailoutMax(testData('large'), sk);
    const g = G.create(['C01', null], { board: 'large' }).setCash('p1', 0);
    const p = g.p('p1');
    g.s.pending = {
      type: 'liquidation',
      player: 'p1',
      task: { t: 'pay', from: 'p1', to: { kind: 'bank' }, amount: big, kind: 'other', reason: 'test' },
    } as never;
    g.do({ type: 'declareBankruptcy', player: 'p1' });
    expect(p.bankrupt || g.p('p1').bankrupt).toBe(false);
    expect(g.p('p1').bailoutUsed).toBe(true);
  });
});

describe('C02 Ninja Lead', () => {
  it('ignore_go_to_jail_tile: stays on 30 (onLand)', () => {
    const g = G.create(['C02', null]);
    g.setCurrent('p1').at('p1', 27).roll('p1', 1, 2);
    expect(g.p('p1')).toMatchObject({ position: 30, inJail: false });
    expect(has(g.events, 'goToJailIgnored')).toBe(true);
  });

  it('still jailed by CH10', () => {
    const g = G.create(['C02', null]);
    g.draw('p1', 'CH10');
    expect(g.p('p1').inJail).toBe(true);
  });

  it('immune_events: EV05 (keeps two dice) and EV19 (does not roll)', () => {
    const g = G.create(['C02', null]);
    g.draw('p2', 'EV05');
    g.do({ type: 'endTurn', player: 'p2' });
    const ev = g.roll('p1', 1, 2);
    expect(ev.find((e) => e.type === 'diceRolled')!.dice).toEqual([1, 2]);

    const h = G.create(['C02', null]);
    h.draw('p2', 'EV19', [1]); // only p2 rolls
    expect(h.p('p2').inJail).toBe(true);
    expect(h.p('p1').inJail).toBe(false);
  });

  it('landing_fee drawback: +30 into the Quỹ on P21/P22', () => {
    const g = G.create(['C02', null]);
    g.setCurrent('p1').at('p1', 34).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(1470);
    expect(g.s.fund).toBe(30);
  });

  it('rent_discount (Ăn vạ, onPayRent): halves one rent payment after card multipliers, rounding up', () => {
    const g = G.create(['C02', null]).give('p2', ['P21', 'P22']);
    for (const id of ['EV02', 'EV06']) {
      g.s.activeEffects.push({
        uid: g.s.nextUid++,
        source: { kind: 'card', cardId: id },
        activator: 'p2',
        effect: D.cards[id].effect,
        exempt: [],
      });
    }
    g.setCurrent('p1').at('p1', 36).roll('p1', 1, 2); // → 39, base × 2 (full group) × 1.5 × 1.5
    const raw = D.ownables.P22.rent!.base * 2 * 1.5 * 1.5;
    const half = Math.ceil(raw / 2 - 1e-9);
    expect(g.s.pending).toMatchObject({ type: 'payRent', discount: true, raw });
    g.do({ type: 'useSkill', player: 'p1' });
    expect(g.cash('p1')).toBe(1500 - 30 - half);
    expect(g.cash('p2')).toBe(1500 + half);
    expect(g.p('p1').skillUsed).toBe(true);
  });

  it('declining Ăn vạ pays in full and keeps the skill', () => {
    const g = G.create(['C02', null]).give('p2', ['P01']);
    g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'payRent', discount: true });
    g.do({ type: 'declineSkill', player: 'p1' });
    expect(g.cash('p1')).toBe(1500 + 200 - 2);
    expect(g.p('p1').skillUsed).toBe(false);
  });
});

describe('C03 Tài xế Grab', () => {
  it('go_salary drawback: 150', () => {
    const g = G.create(['C03', null]);
    g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(1650);
  });

  it('adjust_roll: ±1 once per lap, resets when passing GO, keeps doubles', () => {
    const g = G.create(['C03', null]).top('CH13'); // a harmless card on Cơ hội (7)
    g.setCurrent('p1').rig(3, 3).do({ type: 'roll', player: 'p1' });
    expect(g.s.pending?.type).toBe('postRoll');
    g.do({ type: 'adjustStep', player: 'p1', delta: 1 });
    expect(g.p('p1').position).toBe(7);
    expect(g.s.turn.phase).toBe('roll'); // still doubles
    g.rig(1, 2).do({ type: 'roll', player: 'p1' });
    expect(() => g.do({ type: 'adjustStep', player: 'p1', delta: -1 })).toThrow(/not available/);
    g.do({ type: 'confirmRoll', player: 'p1' });
    expect(g.p('p1').position).toBe(10);

    g.p('p1').position = 38;
    g.s.turn.phase = 'roll';
    g.rig(1, 2).do({ type: 'roll', player: 'p1' });
    g.do({ type: 'confirmRoll', player: 'p1' });
    expect(g.p('p1').lapAdjustUsed).toBe(false);
  });

  it('adjust_roll maxUses: limited adjustments per game', () => {
    const g = G.create(['C03', null]);
    const max = num(CH.C03.passives[0].maxUses);
    g.p('p1').adjustUses = max - 1;
    g.setCurrent('p1').rig(1, 2).do({ type: 'roll', player: 'p1' });
    g.do({ type: 'adjustStep', player: 'p1', delta: 1 });
    expect(g.p('p1').adjustUses).toBe(max);
    g.p('p1').lapAdjustUsed = false; // new lap
    g.s.pending = null;
    g.s.queue = [];
    g.s.turn.phase = 'roll';
    g.rig(1, 2).do({ type: 'roll', player: 'p1' });
    expect(() => g.do({ type: 'adjustStep', player: 'p1', delta: 1 })).toThrow(/not available/);
  });

  it('adjust_roll optional directions / cost fields', () => {
    const g = G.create(['C03', null]);
    const def = JSON.parse(JSON.stringify(D.characters.C03));
    def.passives[0] = { ...def.passives[0], directions: [1], cost: 20 };
    const data = { ...D, characters: { ...D.characters, C03: def } };
    let s = applyAction(g.s, { type: 'roll', player: 'p1' }, data).state;
    s.pending = { type: 'postRoll', player: 'p1', dice: [1, 2], context: 'normal' };
    expect(() => applyAction(s, { type: 'adjustStep', player: 'p1', delta: -1 }, data)).toThrow(/one of 1/);
    s = applyAction(s, { type: 'adjustStep', player: 'p1', delta: 1 }, data).state;
    expect(s.players[0]).toMatchObject({ position: 4, cash: 1500 - 20 - 200 });
    expect(s.fund).toBe(220);
  });

  it('reroll (Chạy cuốc đêm): new dice replace the old ones', () => {
    const g = G.create(['C03', null]);
    g.setCurrent('p1').rig(1, 2, 5, 6).do({ type: 'roll', player: 'p1' });
    g.do({ type: 'useSkill', player: 'p1' });
    expect(g.s.pending).toMatchObject({ type: 'postRoll', dice: [5, 6] });
    g.do({ type: 'confirmRoll', player: 'p1' });
    expect(g.p('p1')).toMatchObject({ position: 11, skillUsed: true });
  });

  it('immune_events: EV18 landing fee', () => {
    const g = G.create([null, 'C03']);
    g.draw('p1', 'EV18');
    g.do({ type: 'endTurn', player: 'p1' });
    g.at('p2', 29).roll('p2', 1, 2);
    expect(g.cash('p2')).toBe(1500);
  });
});

describe('C04 Idol TikTok', () => {
  it('rent_bonus_from_bank (onRentPaid): +10% of rent, minimum 10', () => {
    const g = G.create([null, 'C04']).give('p2', ['P01']);
    g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2);
    expect(g.cash('p2')).toBe(1500 + 2 + 10);

    const h = G.create([null, 'C04']).give('p2', ['P01']).give('p2', ['P02'], { level: 5 });
    h.setCurrent('p1').at('p1', 0).roll('p1', 1, 2);
    const hotel = D.ownables.P02.rent!.hotel;
    expect(h.cash('p2')).toBe(1500 + hotel + Math.ceil(hotel * 0.1 - 1e-9));
  });

  it('card_payment_multiplier ×1.5 on card payments', () => {
    const g = G.create(['C04', null, null]);
    g.draw('p1', 'CH14');
    expect(g.cash('p1')).toBe(1500 - 23);

    const h = G.create(['C04', null, null]);
    h.draw('p1', 'CH16');
    const each = Math.ceil(perPlayer(D.cards.CH16.effect, 2) * num(CH.C04.drawbacks[0].value));
    expect([h.cash('p1'), h.cash('p2')]).toEqual([1500 - 2 * each, 1500 + each]);

    const k = G.create([null, 'C04']);
    k.draw('p1', 'EV10'); // 15% of 1500 = 225 → 220
    expect(k.cash('p2')).toBe(1280);
  });

  it('block_rent (Bóc phốt): target collects no rent until the Idol’s next turn start', () => {
    const g = G.create(['C04', null, null]).give('p2', ['P01']);
    g.setCurrent('p1').do({ type: 'useSkill', player: 'p1', target: 'p2' });
    expect(g.s.activeEffects).toHaveLength(1);

    g.setCurrent('p3').at('p3', 38).roll('p3', 1, 2); // → P01
    expect(has(g.events, 'rentWaived', { why: 'blocked' })).toBe(true);
    expect([g.cash('p2'), g.cash('p3')]).toEqual([1500, 1700]);

    g.do({ type: 'endTurn', player: 'p3' }); // → p1's turn starts
    expect(g.s.activeEffects).toHaveLength(0);
  });
});

describe('C05 Cò đất', () => {
  it('commission when an opponent buys from the bank, including auctions', () => {
    const g = G.create(['C05', null, null]);
    g.setCurrent('p2').at('p2', 0).roll('p2', 1, 2);
    g.do({ type: 'buy', player: 'p2' });
    expect(g.cash('p1')).toBe(1510);

    g.setCurrent('p3').at('p3', 3).roll('p3', 1, 2); // → P03
    g.do({ type: 'declineBuy', player: 'p3' });
    g.do({ type: 'bid', player: 'p3', amount: auctionStartBid(D, 'P03') });
    g.do({ type: 'closeAuction' });
    expect(g.owner('P03')).toBe('p3');
    expect(g.cash('p1')).toBe(1520);

    g.setCurrent('p1').at('p1', 5).roll('p1', 1, 2); // → P04, own purchase: no commission
    g.do({ type: 'buy', player: 'p1' });
    expect(g.cash('p1')).toBe(1520 - 100);
  });

  it('no_hotels: cannot build past 4 houses', () => {
    const g = G.create(['C05', null]).give('p1', ['P01', 'P02'], { level: 4 });
    expect(() => g.setCurrent('p1').do({ type: 'build', player: 'p1', propertyId: 'P01' })).toThrow(/Maximum/);
  });

  it('rent_multiplier skill (Tung tin quy hoạch): chosen group ×2 for every owner', () => {
    const g = G.create(['C05', null, null]).give('p2', ['P01', 'P02']);
    g.setCurrent('p1').do({ type: 'useSkill', player: 'p1', group: 'brown' });
    g.setCurrent('p3').at('p3', 38).roll('p3', 1, 2); // → P01: 2 ×2 (group) ×2 (skill)
    expect(g.cash('p2')).toBe(1508);
  });
});

describe('C06 Nghiện Tarot', () => {
  it('draw_two_choose_one (onDrawCard): pick one, the other goes to the bottom', () => {
    const g = G.create(['C06', null]);
    g.setCurrent('p1').at('p1', 4).top('CH12', 'CH13');
    g.roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'chooseCard', options: ['CH12', 'CH13'] });
    g.do({ type: 'chooseCard', player: 'p1', cardId: 'CH13' });
    expect(g.cash('p1')).toBe(1550);
    expect(g.s.decks.chance.slice(-2)).toEqual(['CH12', 'CH13']);
  });

  it('Hanoi Event is drawn as a single card', () => {
    const g = G.create(['C06', null]);
    g.draw('p1', 'EV01');
    expect(g.s.pending).toBeNull();
    expect(g.cash('p1')).toBe(1550);
  });

  // No shipped character has forbidden tiles any more; the trait stays supported.
  const forbidden = () => withCharacter('C06', { drawbacks: [{ type: 'forbidden_properties', properties: ['P08'] }] });

  it('forbidden_properties: cannot buy or bid; tile auctions immediately', () => {
    const g = G.createWith(forbidden(), ['C06', null]);
    g.setCurrent('p1').at('p1', 11).roll('p1', 1, 2); // → P08
    expect(g.s.pending).toMatchObject({ type: 'auction', eligible: ['p2'] });
    expect(() => g.do({ type: 'bid', player: 'p1', amount: 10 })).toThrow(/eligible/);
  });

  it('forbidden_properties: cannot receive them in a trade', () => {
    const g = G.createWith(forbidden(), ['C06', null]).give('p2', ['P08']);
    expect(() =>
      g.do({ type: 'proposeTrade', player: 'p2', to: 'p1', offer: { properties: ['P08'] }, request: { cash: 100 } }),
    ).toThrow(/may not own/);
  });

  it('cancel_event_for_self (Giải hạn): EV10 skips the Tarot player', () => {
    const g = G.create([null, 'C06']);
    g.draw('p1', 'EV10');
    expect(g.s.pending).toMatchObject({ type: 'eventCancel', player: 'p2', cardId: 'EV10' });
    g.do({ type: 'useSkill', player: 'p2' });
    expect([g.cash('p1'), g.cash('p2')]).toEqual([1350, 1500]);
    expect(g.p('p2').skillUsed).toBe(true);
  });

  it('declining Giải hạn applies the event normally (with the card-payment drawback)', () => {
    // Some tables leave this drawback out, so the test gives it to him itself.
    const d = withCharacter('C06', { drawbacks: [{ type: 'card_payment_multiplier', value: 1.2 }] });
    const g = G.createWith(d, [null, 'C06']);
    g.draw('p1', 'EV10');
    g.do({ type: 'declineSkill', player: 'p2' });
    expect(g.cash('p2')).toBe(1500 - 180);
  });

  it('Giải hạn on a ⏳ card exempts the Tarot player for its duration (EV15)', () => {
    const g = G.create([null, 'C06']).give('p2', ['P01', 'P02']);
    g.draw('p1', 'EV15');
    g.do({ type: 'useSkill', player: 'p2' });
    g.do({ type: 'endTurn', player: 'p1' });
    g.do({ type: 'build', player: 'p2', propertyId: 'P01' });
    expect(g.s.ownables.P01.level).toBe(1);
  });

  it('no prompt for an event that cannot hurt the Tarot player', () => {
    for (const card of ['EV01', 'EV04', 'EV14', 'EV22', 'EV31']) {
      const g = G.create([null, 'C06']);
      g.draw('p1', card);
      expect(g.s.pending).toBeNull();
    }
    const h = G.create([null, 'C06']).give('p2', ['P21']);
    h.draw('p1', 'EV07'); // Tarot owns Phố cổ → only receives
    expect(h.s.pending).toBeNull();
    expect(h.cash('p2')).toBe(1510);
  });
});

describe('starting cash (starting_cash)', () => {
  it('everybody starts with the figure on the sheet at every kind of table: above the usual sum a strength, below it a weakness', () => {
    const tables = [
      [2, 'standard', {}], [3, 'standard', {}], [4, 'standard', {}], [6, 'extended', {}], [8, 'large', {}],
      [4, 'standard', { teams: true }], [6, 'extended', { teams: true }], [8, 'large', { teams: true }],
    ] as const;
    const usual = defaultData.economy.startingCash;
    for (const id of Object.keys(defaultData.characters)) {
      for (const [n, board, kind] of tables) {
        const table = `${id}, ${n} players ${JSON.stringify(kind)}`;
        const sheet = characterFor(defaultData, id, n, kind);
        const [up, down] = [sheet.passives, sheet.drawbacks].map((list) => list.filter((t) => t.type === 'starting_cash'));
        expect(up.length + down.length, table).toBeLessThanOrEqual(1);
        for (const t of up) expect(num(t.value), table).toBeGreaterThan(usual);
        for (const t of down) expect(num(t.value), table).toBeLessThan(usual);
        const teams = 'teams' in kind;
        const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, character: i ? null : id, ...(teams ? { team: i % 2 } : {}) }));
        const { state } = createGame({ players, seed: 1, config: { board } });
        const d = dataFor(board);
        // A team shares one wallet: his own money and the others' usual sums.
        const others = teams ? (n / 2 - 1) * cashOnBoard(d, usual) : 0;
        expect(state.players[0].cash, table).toBe(cashOnBoard(d, listedCash(sheet)) + others);
      }
    }
  });
});

describe('C07 SVBK', () => {
  const start = () => D.economy.startingCash;

  it('park_bonus: +100 on top of the Quỹ; 150 when the Quỹ is off', () => {
    const g = G.create(['C07', null]);
    g.s.fund = 60;
    g.setCurrent('p1').at('p1', 17).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(start() + 60 + 100);

    const h = G.create(['C07', null], { scholarshipFund: false });
    h.setCurrent('p1').at('p1', 17).roll('p1', 1, 2);
    expect(h.cash('p1')).toBe(start() + 150);
  });

  it('purchase_discount 20% on the pink group', () => {
    const g = G.create(['C07', null]);
    g.setCurrent('p1').at('p1', 8).roll('p1', 1, 2);
    expect(g.s.pending).toMatchObject({ type: 'buy', propertyId: 'P06', price: 112 });
  });

  it('auto_salary_upgrade (Tốt nghiệp): the Nth GO pass already pays the upgrade, in tỷ as listed on every board', () => {
    const grad = CH.C07.passives.find((t) => t.type === 'auto_salary_upgrade')!;
    const g = G.create(['C07', null]);
    g.p('p1').goPasses = num(grad.afterGoPasses) - 2;
    g.setCurrent('p1').at('p1', 38).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(start() + 200);
    expect(salaryOf(g.s, 'p1', g.d)).toBe(num(grad.salary)); // the sheet already tells the next one
    g.s.pending = null;
    g.s.turn.phase = 'roll';
    const ev = g.at('p1', 38).roll('p1', 1, 2);
    expect(g.cash('p1')).toBe(start() + 200 + num(grad.salary));
    expect(has(ev, 'skillTriggered', { skill: 'auto_salary_upgrade', amount: grad.salary })).toBe(true);
    expect(g.p('p1').skillUsed).toBe(false); // a passive: Săn học bổng stays ready
    // As shipped: 350 on the 40-tile board, 400 on the bigger ones.
    const at = (n: number) => characterFor(defaultData, 'C07', n).passives.find((t) => t.type === 'auto_salary_upgrade')!.salary;
    expect([2, 3, 4].map(at)).toEqual([350, 350, 350]);
    expect([5, 6, 7, 8].map(at)).toEqual([400, 400, 400, 400]);
  });
});

describe('C08 Nô lệ tư bản', () => {
  it('travel (Du lịch): instead of rolling, walk to any tile; salary when passing the start; land as usual', () => {
    const g = G.create(['C08', null]);
    g.setCurrent('p1').at('p1', 30);
    const ev = g.do({ type: 'useSkill', player: 'p1', position: 6 }); // P03, past the start
    expect(has(ev, 'skillUsed', { skill: 'travel', position: 6 })).toBe(true);
    expect(g.p('p1').position).toBe(6);
    expect(g.cash('p1')).toBe(D.economy.startingCash + D.economy.goSalary);
    expect(g.s.pending).toMatchObject({ type: 'buy', player: 'p1', propertyId: 'P03' });
    g.do({ type: 'declineBuy', player: 'p1' });
    expect(g.p('p1')).toMatchObject({ skillUsed: true, skillCooldown: num(CH.C08.skill.cooldownRounds) });
    expect(num(CH.C08.skill.cooldownRounds)).toBe(10);
  });

  it('travel replaces the roll: not after rolling, not from jail, not to the same tile', () => {
    const g = G.create(['C08', null]);
    g.setCurrent('p1').at('p1', 0);
    expect(() => g.do({ type: 'useSkill', player: 'p1', position: 0 })).toThrow(/another tile/);
    expect(() => g.do({ type: 'useSkill', player: 'p1' })).toThrow(/another tile/);
    g.roll('p1', 1, 3);
    expect(() => g.do({ type: 'useSkill', player: 'p1', position: 20 })).toThrow(/instead of rolling/);
    const j = G.create(['C08', null]);
    j.p('p1').inJail = true;
    j.setCurrent('p1').at('p1', 10);
    expect(() => j.do({ type: 'useSkill', player: 'p1', position: 20 })).toThrow(/not from jail/);
  });

  it('travel onto an owned utility: rent uses fresh dice (no roll this turn)', () => {
    const g = G.create(['C08', null]).give('p2', ['U01']);
    g.setCurrent('p1').at('p1', 0);
    g.rig(3, 4);
    const ev = g.do({ type: 'useSkill', player: 'p1', position: 12 });
    expect(has(ev, 'diceRolled', { purpose: 'utilityRent' })).toBe(true);
    expect(g.cash('p2')).toBe(1500 + 7 * D.economy.utilityMultiplier['1']);
  });

  it('free_jail_exit (Xin nghỉ phép, no longer on a character)', () => {
    const d = withCharacter('C08', { skill: { name: 'Xin nghỉ phép', type: 'free_jail_exit' } });
    const g = G.createWith(d, ['C08', null]);
    g.p('p1').inJail = true;
    g.p('p1').position = 10;
    g.setCurrent('p1').do({ type: 'useSkill', player: 'p1' });
    expect(g.p('p1')).toMatchObject({ inJail: false, skillUsed: true, cash: D.economy.startingCash });
    g.roll('p1', 1, 2);
    expect(g.p('p1').position).toBe(13);
  });
});

describe('skill recharge (skillCooldownRounds)', () => {
  /** Let bots play until p1 has started `n` more turns. */
  const turnsOfP1 = (g: G, n: number) => {
    let seen = 0;
    for (let k = 0; k < 5000 && seen < n && g.s.status === 'playing'; k++) {
      const r = applyAction(g.s, botAction(g.s)!);
      g.s = r.state;
      seen += r.events.filter((e) => e.type === 'turnStarted' && e.player === 'p1').length;
    }
    return seen;
  };

  it('a used skill comes back after its cooldown of own turns, with a skillReady event', () => {
    const g = G.create(['C08', null]);
    g.setCurrent('p1').at('p1', 0).do({ type: 'useSkill', player: 'p1', position: 4 });
    const rounds = num(CH.C08.skill.cooldownRounds ?? D.characterRules.skillCooldownRounds);
    expect(rounds).toBeGreaterThan(0);
    expect(g.p('p1')).toMatchObject({ skillUsed: true, skillCooldown: rounds });
    turnsOfP1(g, rounds - 1);
    expect(g.p('p1').skillUsed).toBe(true);
    const before = g.p('p1').skillCooldown;
    let ready = false;
    for (let k = 0; k < 5000 && !ready; k++) {
      const r = applyAction(g.s, botAction(g.s)!);
      g.s = r.state;
      ready = r.events.some((e) => e.type === 'skillReady' && e.player === 'p1');
    }
    expect(before).toBe(1);
    expect(ready).toBe(true);
    expect(g.p('p1').skillUsed).toBe(false);
  });

  it('per-skill cooldownRounds overrides the shared rule', () => {
    expect(CH.C03.skill.cooldownRounds).toBeGreaterThan(D.characterRules.skillCooldownRounds);
  });

  it('recharge: false skills stay used', () => {
    const d = withCharacter('C07', { skill: { ...CH.C07.skill, recharge: false } });
    const g = G.createWith(d, ['C07', null]);
    g.do({ type: 'useSkill', player: 'p1' });
    expect(g.p('p1').skillUsed).toBe(true);
    expect(g.p('p1').skillCooldown).toBeUndefined();
  });
});
