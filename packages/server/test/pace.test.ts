import { describe, expect, it } from 'vitest';
import { auctionStartBid, defaultData as D, type GameEvent } from '@hanoi-monopoly/engine';
import { playbackMs } from '../src/pace';
import { currentSession, harness, started } from './harness';

const A = D.config.animation;
const AUCTION = D.economy.auction;
const sec = (n: number) => n * 1000;
const roll = (player = 'a', purpose = 'normal'): GameEvent => ({ type: 'diceRolled', player, dice: [3, 4], purpose });
const moved = (player: string, steps: number, more = {}): GameEvent => ({ type: 'moved', player, from: 0, to: 0, steps, ...more });

describe('how long the boards play an update', () => {
  it('dice, then the walk, then a look at where the piece stands; a long walk is no longer than the cap', () => {
    expect(playbackMs([roll()], A)).toBe(A.diceMs);
    expect(playbackMs([roll(), moved('a', 3)], A)).toBe(A.diceMs + 3 * A.stepMs + A.arriveMs);
    expect(playbackMs([roll(), moved('a', 30)], A)).toBe(A.diceMs + A.walkMaxMs + A.arriveMs);
    expect(playbackMs([moved('a', -3)], A)).toBe(3 * A.stepMs + A.arriveMs);
    expect(playbackMs([roll(), moved('a', 3), { type: 'jailed', player: 'a' }], A)).toBe(A.diceMs + 3 * A.stepMs + A.arrestMs + A.hopMs + A.lookMs);
  });

  it('pieces that change places go at the same time; the dice of a bill move nobody', () => {
    expect(playbackMs([moved('a', 0, { portal: true }), moved('b', 0, { portal: true })], A)).toBe(A.hopMs + A.arriveMs);
    expect(playbackMs([roll('a', 'utilityRent')], A)).toBe(0);
    // Tăng ca and Bay nhanh do move the piece.
    expect(playbackMs([roll('a', 'overtime'), moved('a', 7)], A)).toBe(A.diceMs + Math.min(A.walkMaxMs, 7 * A.stepMs) + A.arriveMs);
    expect(playbackMs([roll('a', 'thirdDie'), moved('a', 2)], A)).toBe(A.diceMs + 2 * A.stepMs + A.arriveMs);
  });

  it('money and land changing hands stay to be read after the walk; a house or whose turn it is, for a glance', () => {
    const pay: GameEvent = { type: 'payment', from: 'a', to: { kind: 'player', id: 'b' }, amount: 50 };
    expect(playbackMs([{ type: 'purchased', player: 'a' }], A)).toBe(A.lookMs);
    expect(playbackMs([roll(), moved('a', 3), pay], A)).toBe(A.diceMs + 3 * A.stepMs + A.lookMs);
    // Several sums show at the same time.
    expect(playbackMs([pay, pay, { type: 'turnStarted', player: 'b' }], A)).toBe(A.lookMs);
    expect(playbackMs([{ type: 'built', player: 'a' }], A)).toBe(A.glanceMs);
    expect(playbackMs([{ type: 'turnStarted', player: 'b' }], A)).toBe(A.turnMs);
    expect(playbackMs([{ type: 'turnEnded', player: 'a' }], A)).toBe(0);
    for (const ms of [A.glanceMs, A.arriveMs, A.turnMs]) expect(ms).toBeLessThan(A.lookMs);
  });

  it('a card is left face up long enough to read, also when it sends the piece a short way', () => {
    expect(playbackMs([{ type: 'cardDrawn', player: 'a' }], A)).toBe(A.cardMs);
    expect(playbackMs([{ type: 'cardDrawn', player: 'a' }, moved('a', 1)], A)).toBe(A.cardMs);
    expect(A.cardMs).toBeGreaterThan(A.readMs);
  });
});

describe('skills announced on the board', () => {
  const use = (skill: string): GameEvent => ({ type: 'skillUsed', player: 'a', skill, target: 'b' });
  it('are read after the walk, the ones that only play a scene too; a skill of the dice takes no time of its own', () => {
    expect(playbackMs([use('block_rent')], A)).toBe(A.readMs);
    expect(playbackMs([use('travel'), moved('a', 3)], A)).toBe(3 * A.stepMs + A.readMs);
    expect(playbackMs([{ type: 'bailout', player: 'a' }], A)).toBe(A.readMs);
    expect(playbackMs([use('flash_sale'), { type: 'purchased', player: 'a' }], A)).toBe(A.readMs);
    expect(playbackMs([use('reroll')], A)).toBe(0);
  });

  it('Đưa đón sân bay: the piece waits before it is flown', () => {
    expect(playbackMs([{ type: 'shuttled', player: 'a' }, moved('a', 0, { portal: true })], A)).toBe(A.pullMs + A.hopMs + A.arriveMs);
  });
});

describe('computer players keep pace with the screen', () => {
  const DELAY = 800;
  /** One person and three computers. */
  function table() {
    const h = harness({ botDelayMs: DELAY });
    h.ctl.join('s1', { name: 'Đức', bots: 3 });
    h.ctl.message('s1', 'setConfig', { characters: false });
    h.ctl.message('s1', 'start', {});
    return h;
  }

  it('none of them acts while a piece is still on its way', () => {
    const h = table();
    const STEP = 20;
    /** Time left over between the end of one move on the screen and the next update. */
    const spare: number[] = [];
    let last = { at: h.clock.now(), events: [] as GameEvent[] };
    let seen = h.out.sent.length;
    for (let i = 0; i < 40_000 && spare.length < 100 && h.ctl.phase === 'playing'; i++) {
      const s = h.ctl.state!;
      if (currentSession(h) === 's1' && h.clock.now() > last.at + 5000) {
        if (s.pending) (h.ctl as any).systemAction({ type: 'timeout' });
        else h.ctl.message('s1', 'action', { action: { type: s.turn.phase === 'roll' ? 'roll' : 'endTurn' } });
      }
      h.clock.advance(STEP);
      for (const m of h.out.sent.slice(seen)) {
        if (m.type !== 'game') continue;
        const playing = playbackMs(last.events, A);
        if (playing) spare.push(h.clock.now() - last.at - playing);
        last = { at: h.clock.now(), events: m.message.events };
      }
      seen = h.out.sent.length;
    }
    expect(spare).toHaveLength(100);
    expect(Math.min(...spare)).toBeGreaterThanOrEqual(-STEP);
  });

  it('after a computer has bought land there is time to see it before the next dice', () => {
    const h = table();
    let bought = 0;
    const gaps: number[] = [];
    let seen = h.out.sent.length;
    for (let i = 0; i < 40_000 && gaps.length < 10; i++) {
      const s = h.ctl.state!;
      if (currentSession(h) === 's1') {
        bought = 0;
        if (s.pending) (h.ctl as any).systemAction({ type: 'timeout' });
        else h.ctl.message('s1', 'action', { action: { type: s.turn.phase === 'roll' ? 'roll' : 'endTurn' } });
      }
      h.clock.advance(20);
      for (const m of h.out.sent.slice(seen)) {
        if (m.type !== 'game') continue;
        const events: GameEvent[] = m.message.events;
        if (bought && events.some((e) => e.type === 'diceRolled')) {
          gaps.push(h.clock.now() - bought);
          bought = 0;
        }
        if (events.some((e) => e.type === 'purchased')) bought = h.clock.now();
      }
      seen = h.out.sent.length;
    }
    expect(gaps).toHaveLength(10);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(A.lookMs - 20);
  });

  it('with no delay (tests, simulations) they play flat out', () => {
    const h = harness({ botDelayMs: 0 });
    h.ctl.join('s1', { bots: 3 });
    h.ctl.message('s1', 'setConfig', { characters: false });
    h.ctl.message('s1', 'start', {});
    const at = h.clock.now();
    h.clock.advance(0);
    expect(currentSession(h)).toBe('s1');
    expect(h.clock.now()).toBe(at);
  });

  it('an offer is answered before its sender plays on', () => {
    const h = table();
    const s = h.ctl.state!;
    const [a, b] = h.ctl.seats.filter((x) => x.bot).map((x) => x.id);
    // The sender sits before the one asked and has a turn to play.
    s.turn.current = s.players.findIndex((p) => p.id === a);
    Object.assign(s.ownables.P03, { owner: b });
    Object.assign(s.ownables.P04, { owner: a });
    Object.assign(s.ownables.P05, { owner: a });
    (h.ctl as any).systemAction({
      type: 'proposeTrade',
      player: a,
      to: b,
      offer: { properties: ['P04', 'P05'] },
      request: { cash: 100 },
    });
    const n = h.ctl.log!.actions.length;
    h.clock.advance(DELAY * 4);
    expect(h.ctl.log!.actions[n].action).toMatchObject({ type: 'respondTrade', player: b, accept: true });
    expect(h.ctl.state!.ownables.P04.owner).toBe(b);
  });
});

describe('an auction nobody else can raise', () => {
  const open = (cash: Record<string, number>) => {
    const h = started(3);
    const cur = currentSession(h);
    h.ctl.state!.riggedDice = [1, 2]; // → P02
    h.ctl.message(cur, 'action', { action: { type: 'roll' } });
    h.ctl.message(cur, 'action', { action: { type: 'declineBuy' } });
    expect(h.ctl.state!.pending?.type).toBe('auction');
    for (const [session, amount] of Object.entries(cash)) {
      h.ctl.state!.players.find((p) => p.id === h.ctl.seatBySession(session)!.id)!.cash = amount;
    }
    h.ctl.message('s2', 'action', { action: { type: 'bid', amount: auctionStartBid(D, 'P02') } });
    return h;
  };

  it('closes after a moment instead of the whole countdown', () => {
    const h = open({ s1: 0, s3: 5 });
    h.clock.advance(sec(AUCTION.settledSec) - 50);
    expect(h.ctl.state!.pending?.type).toBe('auction');
    h.clock.advance(100);
    expect(h.ctl.state!.ownables.P02.owner).toBe(h.ctl.seatBySession('s2')!.id);
    expect(AUCTION.settledSec).toBeLessThan(AUCTION.resetSec);
  });

  it('"Không trả giá": once everybody else has passed, nobody waits any longer; the next auction starts afresh', () => {
    const h = open({});
    h.clock.advance(1000);
    h.ctl.message('s1', 'pass', {});
    h.clock.advance(sec(AUCTION.settledSec) + 100);
    expect(h.ctl.state!.pending?.type).toBe('auction'); // s3 may still bid
    h.ctl.message('s3', 'pass', {});
    expect(h.out.last('clock').clock).toMatchObject({ kind: 'auction', deadline: h.clock.now() + sec(AUCTION.settledSec) });
    h.clock.advance(sec(AUCTION.settledSec) + 50);
    expect(h.ctl.state!.ownables.P02.owner).toBe(h.ctl.seatBySession('s2')!.id);

    (h.ctl as any).afterChange([{ type: 'auctionStarted', propertyId: 'P04' }]);
    expect((h.ctl as any).passed.size).toBe(0);
    expect(h.out.errors('s1').concat(h.out.errors('s3'))).toEqual([]);
  });

  it('passing at the last moment does not add time; with no bid at all the land stays unsold', () => {
    const h = open({ s1: 0 });
    h.clock.advance(sec(AUCTION.resetSec) - 300);
    h.ctl.message('s3', 'pass', {});
    h.clock.advance(350);
    expect(h.ctl.state!.pending?.type).not.toBe('auction');

    const g = started(2);
    const cur = currentSession(g);
    g.ctl.state!.riggedDice = [1, 2];
    g.ctl.message(cur, 'action', { action: { type: 'roll' } });
    g.ctl.message(cur, 'action', { action: { type: 'declineBuy' } });
    g.ctl.message('s1', 'pass', {});
    g.ctl.message('s2', 'pass', {});
    g.clock.advance(sec(AUCTION.settledSec) + 50);
    expect(g.ctl.state!.pending?.type).not.toBe('auction');
    expect(g.ctl.state!.ownables.P02.owner).toBeNull();
  });

  it('one other person with the money is enough to keep the countdown', () => {
    const h = open({ s1: 0 });
    h.clock.advance(sec(AUCTION.resetSec) - 50);
    expect(h.ctl.state!.pending?.type).toBe('auction');
    h.clock.advance(100);
    expect(h.ctl.state!.pending?.type).not.toBe('auction');
  });
});
