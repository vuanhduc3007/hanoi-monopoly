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
  it('dice, then the walk; a long walk is no longer than the cap', () => {
    expect(playbackMs([roll()], A)).toBe(A.diceMs);
    expect(playbackMs([roll(), moved('a', 3)], A)).toBe(A.diceMs + 3 * A.stepMs);
    expect(playbackMs([roll(), moved('a', 30)], A)).toBe(A.diceMs + A.walkMaxMs);
    expect(playbackMs([moved('a', -3)], A)).toBe(3 * A.stepMs);
    expect(playbackMs([roll(), moved('a', 3), { type: 'jailed', player: 'a' }], A)).toBe(A.diceMs + 3 * A.stepMs + A.arrestMs + A.hopMs);
  });

  it('pieces that change places go at the same time; the dice of a bill move nobody', () => {
    expect(playbackMs([moved('a', 0, { portal: true }), moved('b', 0, { portal: true })], A)).toBe(A.hopMs);
    expect(playbackMs([roll('a', 'utilityRent')], A)).toBe(0);
    // Tăng ca and Bay nhanh do move the piece.
    expect(playbackMs([roll('a', 'overtime'), moved('a', 7)], A)).toBe(A.diceMs + Math.min(A.walkMaxMs, 7 * A.stepMs));
    expect(playbackMs([roll('a', 'thirdDie'), moved('a', 2)], A)).toBe(A.diceMs + 2 * A.stepMs);
    expect(playbackMs([{ type: 'purchased', player: 'a' }], A)).toBe(0);
  });

  it('a card is left face up long enough to read, also when it sends the piece a short way', () => {
    expect(playbackMs([{ type: 'cardDrawn', player: 'a' }], A)).toBe(A.readMs);
    expect(playbackMs([{ type: 'cardDrawn', player: 'a' }, moved('a', 1)], A)).toBe(A.readMs);
    expect(A.readMs).toBeGreaterThan(A.stepMs);
  });
});

describe('skills announced on the board', () => {
  const use = (skill: string): GameEvent => ({ type: 'skillUsed', player: 'a', skill, target: 'b' });
  it('are read after the walk; the ones shown in another way take no time of their own', () => {
    expect(playbackMs([use('block_rent')], A)).toBe(A.readMs);
    expect(playbackMs([use('travel'), moved('a', 3)], A)).toBe(3 * A.stepMs + A.readMs);
    expect(playbackMs([{ type: 'bailout', player: 'a' }], A)).toBe(A.readMs);
    expect(playbackMs([use('flash_sale')], A)).toBe(0);
  });

  it('Đưa đón sân bay: the piece waits before it is flown', () => {
    expect(playbackMs([{ type: 'shuttled', player: 'a' }, moved('a', 0, { portal: true })], A)).toBe(A.pullMs + A.hopMs);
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
