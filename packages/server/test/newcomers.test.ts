import { describe, expect, it } from 'vitest';
import { defaultData as D } from '@hanoi-monopoly/engine';
import { harness, started } from './harness';

const T = D.config.timers;
const sec = (n: number) => n * 1000;

describe('a computer standing in for an absent person', () => {
  it('gives nothing of his away, and he hears what happened while he was gone', () => {
    const h = started(2);
    const [a, b] = h.ctl.seats;
    h.ctl.leave(b.sessionId, false);
    h.clock.advance(sec(T.disconnectBotSec));
    expect(b.control).toBe('bot');
    const s = h.ctl.state!;
    s.ownables.P21.owner = b.id;
    s.ownables.P22.owner = a.id;
    s.players.find((p) => p.id === a.id)!.cash = 1500;
    h.ctl.message(a.sessionId, 'action', { action: { type: 'proposeTrade', to: b.id, offer: { cash: 10 }, request: { properties: ['P21'] } } });
    h.clock.advance(10);
    expect(h.ctl.state!.ownables.P21.owner).toBe(b.id);
    expect(h.ctl.state!.trades).toHaveLength(0);
    h.ctl.state!.players.find((p) => p.id === b.id)!.cash -= 100;
    h.ctl.rejoin(b.sessionId);
    expect(h.out.last('away', b.sessionId)).toMatchObject({ cash: expect.any(Number), cashBefore: expect.any(Number) });
  });
});

describe('Ván đầu tiên', () => {
  it('starts at once: the chosen character, two gentle computers, the newcomer first', () => {
    const h = harness();
    expect(h.ctl.join('s1', { name: 'Lan', first: 'C10' })).toBe('player');
    expect(h.ctl.phase).toBe('playing');
    expect(h.ctl.seats).toHaveLength(1 + D.config.firstGame!.bots);
    expect(h.ctl.seats.filter((x) => x.bot)).toHaveLength(D.config.firstGame!.bots);
    const s = h.ctl.state!;
    expect(s.players[s.turn.current]).toMatchObject({ id: h.ctl.seats[0].id, character: 'C10' });
    expect(h.ctl.seats[0].sessionId).toBe('s1');
    expect(h.ctl.settings.botLevel).toBe('gentle');
  });

  it('refuses a character that is not among the starters', () => {
    const h = harness();
    h.ctl.join('s1', { name: 'Lan', first: 'C99' });
    expect(h.ctl.phase).toBe('lobby');
  });
});

describe('a friend who arrives during a game', () => {
  it('may take a computer player’s seat, and everybody is told', () => {
    const h = harness();
    h.ctl.join('s1', { name: 'An', bots: 2 });
    h.ctl.message('s1', 'setConfig', { characters: false, allowSpectators: false });
    h.ctl.message('s1', 'start', {});
    expect(h.ctl.join('s2', { name: 'Lan' })).toBe('spectator');
    const bot = h.ctl.seats.find((x) => x.bot)!;
    h.ctl.message('s2', 'takeSeat', { seat: bot.id });
    expect(bot).toMatchObject({ sessionId: 's2', name: 'Lan', bot: null, control: 'human', connected: true });
    expect(h.out.last('seatTaken')).toMatchObject({ seat: bot.id, name: 'Lan' });
    expect(h.out.last('joined', 's2')).toMatchObject({ role: 'player' });
    // Taken: nobody else gets it.
    h.ctl.join('s3', { name: 'Minh' });
    h.ctl.message('s3', 'takeSeat', { seat: bot.id });
    expect(h.out.errors('s3')).toEqual(['SEAT_TAKEN']);
  });

  it('who only watched sits down in the lobby after the game', () => {
    const h = harness();
    h.ctl.join('s1', { name: 'An', bots: 1 });
    h.ctl.message('s1', 'setConfig', { characters: false });
    h.ctl.message('s1', 'start', {});
    h.ctl.join('s2', { name: 'Lan' });
    (h.ctl as unknown as { systemAction(a: unknown): void }).systemAction({ type: 'endGame' });
    expect(h.ctl.phase).toBe('lobby');
    expect(h.ctl.seats.map((x) => x.sessionId)).toContain('s2');
  });
});

describe('results', () => {
  it('count the rent that bankrupts somebody', () => {
    const h = started(2);
    (h.ctl as unknown as { collectStats(e: unknown[]): void }).collectStats([
      { type: 'bankrupt', player: 'u1', creditor: 'u2', paid: 300, kind: 'rent', reason: 'P21' },
    ]);
    expect(h.ctl.stats).toMatchObject({ rentPaid: { u1: 300 }, rentEarned: { u2: 300 }, rentByTile: { P21: 300 }, knockouts: [{ player: "u1", by: "u2", tile: "P21", amount: 300 }] });
  });
});

describe('computer level', () => {
  it('is a room setting the host changes', () => {
    const h = harness();
    h.ctl.join('s1', { bots: 1 });
    h.ctl.message('s1', 'setConfig', { botLevel: 'gentle' });
    expect(h.ctl.settings.botLevel).toBe('gentle');
    h.ctl.message('s1', 'setConfig', { botLevel: 'evil' });
    expect(h.out.errors('s1')).toEqual(['BAD_CONFIG']);
  });
});
