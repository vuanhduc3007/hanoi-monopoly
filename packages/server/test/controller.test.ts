import { describe, expect, it } from 'vitest';
import { auctionStartBid, defaultData as D } from '@hanoi-monopoly/engine';
import { RoomError, replay } from '../src';
import { currentSession, harness, lobby, started } from './harness';

const T = D.config.timers;
const sec = (n: number) => n * 1000;

describe('lobby', () => {
  it('first player hosts; extra joiners become spectators; host passes on', () => {
    const { ctl } = harness();
    const max = D.config.room.maxPlayers;
    for (let i = 1; i <= max; i++) expect(ctl.join(`s${i}`, { name: `  A${i}  ` })).toBe('player');
    expect(ctl.seats[0]).toMatchObject({ host: true, name: 'A1' });
    expect(ctl.join(`s${max + 1}`)).toBe('spectator');
    ctl.leave('s1', true);
    expect(ctl.seats).toHaveLength(max - 1);
    expect(ctl.seats[0].host).toBe(true);
  });

  it('refuses joins when full and spectators are off', () => {
    const { ctl } = harness();
    ctl.join('s1');
    ctl.message('s1', 'setConfig', { maxPlayers: 2, allowSpectators: false });
    ctl.join('s2');
    expect(() => ctl.join('s3')).toThrow(RoomError);
  });

  it('only the host configures; bad values are rejected', () => {
    const { ctl, out } = harness();
    ctl.join('s1');
    ctl.join('s2');
    ctl.message('s2', 'setConfig', { scholarshipFund: false });
    expect(out.errors('s2')).toEqual(['NOT_HOST']);
    ctl.message('s1', 'setConfig', { maxPlayers: 9 });
    expect(out.errors('s1')).toEqual(['BAD_CONFIG']);
    expect(ctl.settings).toMatchObject({ scholarshipFund: true, landRush: true });
    ctl.message('s1', 'setConfig', { scholarshipFund: false });
    expect(ctl.settings.scholarshipFund).toBe(false);
  });

  it('Sốt đất: on unless the host says otherwise; the game and its replay follow', () => {
    const { ctl, out } = harness();
    ctl.join('s1', { bots: 1 });
    expect(ctl.settings.landRush).toBe(true);
    ctl.message('s1', 'setConfig', { landRush: 'yes' });
    expect(out.errors('s1')).toEqual(['BAD_CONFIG']);
    ctl.message('s1', 'setConfig', { landRush: false, characters: false });
    ctl.message('s1', 'start', {});
    expect(ctl.state!.config.landRush).toBe(false);
    expect(ctl.log!.config.landRush).toBe(false);
  });

  it('start needs 2+ players, all ready', () => {
    const { ctl, out } = harness();
    ctl.join('s1');
    ctl.message('s1', 'start', {});
    expect(out.errors('s1')).toEqual(['NOT_ENOUGH_PLAYERS']);
    ctl.join('s2');
    ctl.message('s1', 'start', {});
    expect(out.errors('s1')).toContain('NOT_READY');
    ctl.message('s2', 'ready', { ready: true });
    ctl.message('s1', 'start', {});
    expect(ctl.phase).toBe('picking');
  });

  it('a player who drops out of the lobby (phone switched to Zalo to send the link) keeps the seat for minutes', () => {
    const released: string[] = [];
    const { ctl, clock } = harness({ onReleased: (id) => released.push(id) });
    ctl.join('s1', { secret: 'a'.repeat(32) });
    expect(ctl.leave('s1', false)).toBe(true);
    clock.advance(sec(T.lobbyHoldSec) - 1);
    // Alone in the room and long gone: the room, its code and the seat are still there.
    expect(ctl.seats).toMatchObject([{ id: 'u1', host: true, connected: false }]);
    ctl.rejoin('s1');
    clock.advance(sec(T.lobbyHoldSec) * 2);
    expect(ctl.seats).toMatchObject([{ id: 'u1', host: true, connected: true }]);
    // Never came back: the seat goes and the connection is let go, so the room can close.
    ctl.leave('s1', false);
    clock.advance(sec(T.lobbyHoldSec));
    expect(ctl.seats).toHaveLength(0);
    expect(released).toEqual(['s1']);
  });

  it('while the host is away someone else runs the lobby; the host takes it back on return', () => {
    const { ctl, clock } = lobby(3, true);
    ctl.leave('s1', false);
    clock.advance(sec(T.hostAwaySec) - 1);
    expect(ctl.seats.find((s) => s.host)!.id).toBe('u1');
    clock.advance(1);
    expect(ctl.seats.filter((s) => s.host).map((s) => s.id)).toEqual(['u2']);
    ctl.rejoin('s1');
    expect(ctl.seats.filter((s) => s.host).map((s) => s.id)).toEqual(['u1']);
    // Alone when the host left: whoever comes in later can still run the lobby.
    const b = harness();
    b.ctl.join('s1');
    b.ctl.leave('s1', false);
    b.clock.advance(sec(T.hostAwaySec));
    expect(b.ctl.seats.filter((s) => s.host).map((s) => s.id)).toEqual(['u1']);
    b.ctl.join('s2');
    expect(b.ctl.seats.filter((s) => s.host).map((s) => s.id)).toEqual(['u2']);
    b.ctl.leave('s2', false);
    b.ctl.rejoin('s1');
    expect(b.ctl.seats.filter((s) => s.host).map((s) => s.id)).toEqual(['u1']);
  });

  it('the lobby changes hands also when that timer fires a hair early by the wall clock', () => {
    const { ctl, clock } = harness();
    ctl.join('s1');
    ctl.join('s2');
    ctl.leave('s1', false);
    const now = clock.now.bind(clock);
    clock.now = () => now() - 1;
    clock.advance(sec(T.hostAwaySec));
    expect(ctl.seats.find((s) => s.host)!.sessionId).toBe('s2');
  });

  it('starting leaves out people who are gone and never got ready; ready ones are played by a bot until they return', () => {
    const { ctl, out } = lobby(4);
    ctl.message('s3', 'ready', { ready: false });
    ctl.leave('s3', false);
    ctl.leave('s4', false);
    ctl.message('s1', 'start', {});
    expect(out.errors('s1')).toEqual([]);
    expect(ctl.seats.map((s) => s.id).sort()).toEqual(['u1', 'u2', 'u4']);
    expect(ctl.seats.find((s) => s.id === 'u4')).toMatchObject({ control: 'bot', botReason: 'disconnect' });
    ctl.rejoin('s4');
    expect(ctl.seats.find((s) => s.id === 'u4')).toMatchObject({ control: 'human', connected: true });
  });

  it('coming back to a lobby after the seat is gone seats the player again instead of refusing', () => {
    const { ctl, clock } = harness();
    ctl.join('s1', { secret: 'a'.repeat(32) });
    ctl.join('s2', { secret: 'b'.repeat(32), name: 'Lan' });
    ctl.leave('s2', false);
    clock.advance(sec(T.lobbyHoldSec));
    expect(ctl.seats).toHaveLength(1);
    expect(ctl.join('s2b', { secret: 'b'.repeat(32), name: 'Lan', resume: true })).toBe('player');
    expect(ctl.seats[1]).toMatchObject({ name: 'Lan', connected: true });
  });

  it('an absent player can be removed without being banned', () => {
    const { ctl } = harness();
    ctl.join('s1', { secret: 'a'.repeat(32) });
    ctl.join('s2', { secret: 'b'.repeat(32) });
    ctl.leave('s2', false);
    ctl.message('s1', 'kick', { seat: 'u2' });
    expect(ctl.seats).toHaveLength(1);
    expect(ctl.join('s2b', { secret: 'b'.repeat(32) })).toBe('player');
  });
});

describe('kick', () => {
  const secret = (n: number) => `secret-of-player-${n}`;

  it('host removes a lobby player, who is told, disconnected and cannot come back', () => {
    const kickedSessions: string[] = [];
    const { ctl, out } = harness({ onKicked: (id) => kickedSessions.push(id) });
    ctl.join('s1', { name: 'A', secret: secret(1) });
    ctl.join('s2', { name: 'B', secret: secret(2) });
    ctl.join('s3', { name: 'C', secret: secret(3) });
    ctl.message('s1', 'kick', { seat: 'u2' });
    expect(ctl.seats.map((s) => s.id)).toEqual(['u1', 'u3']);
    expect(out.sent.some((x) => x.to === 's2' && x.type === 'kicked')).toBe(true);
    expect(kickedSessions).toEqual(['s2']);
    expect(out.last('room', 's1').seats).toHaveLength(2);
    // Same browser: refused as a player, on resume and as a spectator.
    for (const o of [{ name: 'B' }, { resume: true }, { spectator: true }]) {
      expect(() => ctl.join('s2b', { ...o, secret: secret(2) })).toThrow(expect.objectContaining({ code: 'KICKED' }));
    }
    // Someone else can still take the free seat.
    expect(ctl.join('s4', { name: 'D', secret: secret(4) })).toBe('player');
  });

  it('only the host kicks, never themselves, and only in the lobby', () => {
    const { ctl, out } = lobby(3, true);
    ctl.message('s2', 'kick', { seat: 'u3' });
    expect(out.errors('s2')).toEqual(['NOT_HOST']);
    ctl.message('s1', 'kick', { seat: 'u1' });
    ctl.message('s1', 'kick', { seat: 'nobody' });
    expect(out.errors('s1')).toEqual(['BAD_MESSAGE', 'BAD_MESSAGE']);
    expect(ctl.seats).toHaveLength(3);
    ctl.message('s1', 'start', {});
    ctl.message('s1', 'kick', { seat: 'u3' });
    expect(out.errors('s1')).toContain('WRONG_PHASE');
    expect(ctl.seats).toHaveLength(3);
  });
});

describe('turn order and character picks', () => {
  it('picks go in reverse turn order; taken / out-of-turn picks fail; timeout picks at random', () => {
    const { ctl, out, clock } = lobby(3, true);
    ctl.message('s1', 'start', {});
    const order = out.last('turnOrder').order as string[];
    expect([...order].sort()).toEqual(['u1', 'u2', 'u3']);
    const room = out.last('room', 's1');
    expect(room.picking.order).toEqual([...order].reverse());
    const sessionOf = (id: string) => ctl.seats.find((s) => s.id === id)!.sessionId;
    const [first, second] = room.picking.order;
    ctl.message(sessionOf(second), 'pick', { character: 'C01' });
    expect(out.errors(sessionOf(second))).toEqual(['NOT_YOUR_PICK']);
    ctl.message(sessionOf(first), 'pick', { character: 'C01' });
    ctl.message(sessionOf(second), 'pick', { character: 'C01' });
    expect(out.errors(sessionOf(second))).toContain('CHARACTER_TAKEN');
    ctl.message(sessionOf(second), 'pick', { character: 'C02' });
    clock.advance(sec(D.characterRules.pickTimerSec));
    expect(ctl.phase).toBe('playing');
    const chars = ctl.state!.players.map((p) => p.character);
    expect(new Set(chars).size).toBe(3);
    expect(out.last('picked').random).toBe(true);
    expect(ctl.state!.players.map((p) => p.id)).toEqual(order);
  });

  it('characters off → game starts immediately with the room config', () => {
    const { ctl } = started(2);
    expect(ctl.phase).toBe('playing');
    expect(ctl.state!.config.characters).toBe(false);
    expect(ctl.log!.seed).toBe(ctl.state!.seed);
  });
});

describe('playing', () => {
  it('broadcasts a public view (no deck order / seed) with the clock', () => {
    const { out } = started(2);
    const g = out.last('game');
    expect(g.state.decks).toBeUndefined();
    expect(g.state.seed).toBeNull();
    expect(g.clock).toMatchObject({ kind: 'roll' });
  });

  it('actions are bound to the sender; server-only actions and rule errors are refused', () => {
    const h = started(2);
    const cur = currentSession(h);
    const other = cur === 's1' ? 's2' : 's1';
    h.ctl.message(other, 'action', { action: { type: 'roll', player: h.ctl.seatBySession(cur)!.id } });
    expect(h.out.errors(other)).toEqual(['RULE']); // rolled as itself → not its turn
    h.ctl.message(cur, 'action', { action: { type: 'timeout' } });
    expect(h.out.errors(cur)).toEqual(['BAD_MESSAGE']);
    h.ctl.state!.riggedDice = [3, 4];
    h.ctl.message(cur, 'action', { action: { type: 'roll' } });
    expect(h.ctl.state!.turn.dice).toEqual([3, 4]);
    expect(h.ctl.log!.actions).toHaveLength(1);
  });

  it('a learner (tutorial on) is marked for the table and gets learnerExtraSec more on decisions', () => {
    const h = lobby(2, false);
    h.ctl.message('s1', 'learner', { on: true });
    h.ctl.message('s2', 'learner', { on: true });
    expect(h.out.last('room', 's1').seats.map((x: { learner: boolean }) => x.learner)).toEqual([true, true]);
    h.ctl.message('s1', 'start', {});
    h.ctl.state!.riggedDice = [3, 4];
    h.clock.advance(sec(T.rollSec) + 10);
    expect(h.ctl.state!.turn.dice).toBeNull(); // still thinking
    h.clock.advance(sec(T.learnerExtraSec));
    expect(h.ctl.state!.turn.dice).toEqual([3, 4]);
    h.ctl.message('s1', 'learner', { on: false });
    expect(h.ctl.seatBySession('s1')!.learner).toBe(false);
  });

  it('roll clock: auto-roll after 15s, then the turn ends by itself', () => {
    const h = started(2);
    const first = h.ctl.state!.turn.current;
    h.ctl.state!.riggedDice = [3, 4]; // → Cơ hội, no purchase decision
    h.clock.advance(sec(T.rollSec));
    expect(h.ctl.state!.turn.dice).toEqual([3, 4]);
    h.clock.advance(sec(T.revealCardSec) + sec(T.idleEndTurnSec));
    expect(h.ctl.state!.turn.current).not.toBe(first);
  });

  it('buy clock → auction; each bid resets the auction clock to 5s', () => {
    const h = started(3);
    const cur = currentSession(h);
    h.ctl.state!.riggedDice = [1, 2]; // → P02
    h.ctl.message(cur, 'action', { action: { type: 'roll' } });
    expect(h.out.last('game').clock.kind).toBe('buy');
    h.clock.advance(sec(T.buyDecisionSec));
    expect(h.ctl.state!.pending?.type).toBe('auction');
    h.clock.advance(sec(D.economy.auction.timerSec) - 100);
    h.ctl.message('s2', 'action', { action: { type: 'bid', amount: auctionStartBid(D, 'P02') } });
    h.clock.advance(sec(D.economy.auction.resetSec) - 100);
    expect(h.ctl.state!.pending?.type).toBe('auction');
    h.clock.advance(200);
    expect(h.ctl.state!.ownables.P02.owner).toBe(h.ctl.seatBySession('s2')!.id);
  });

  it('a drawn card stays face down for clients, flips on click or after the reveal clock', () => {
    const h = started(2);
    const cur = currentSession(h);
    h.ctl.state!.riggedDice = [3, 4]; // → 7 Cơ hội
    h.ctl.message(cur, 'action', { action: { type: 'roll' } });
    const g = h.out.last('game');
    expect(g.state.pending).toMatchObject({ type: 'revealCard', cardId: '' });
    expect(g.clock.kind).toBe('reveal');
    h.clock.advance(sec(T.revealCardSec));
    expect(h.ctl.state!.pending?.type).not.toBe('revealCard');
    expect(h.out.sent.some((m) => m.type === 'game' && m.message.events.some((e: any) => e.type === 'cardDrawn'))).toBe(true);
  });

  it('rent waits for the pay button, then pays itself when the clock runs out', () => {
    const h = started(2);
    const cur = currentSession(h);
    const me = h.ctl.seatBySession(cur)!.id;
    const other = h.ctl.seats.find((x) => x.id !== me)!.id;
    h.ctl.state!.ownables.P02 = { owner: other, mortgaged: false, level: 0 };
    h.ctl.state!.riggedDice = [1, 2];
    h.ctl.message(cur, 'action', { action: { type: 'roll' } });
    expect(h.out.last('game').clock.kind).toBe('rent');
    const before = h.ctl.state!.players.find((p) => p.id === me)!.cash;
    h.clock.advance(sec(T.payRentSec));
    expect(h.ctl.state!.players.find((p) => p.id === me)!.cash).toBe(before - 4);
  });

  it('a tax waits too for the one who may turn back time, on the same clock', () => {
    const h = lobby(2, true);
    h.ctl.message('s1', 'start', {});
    // Picks go in reverse turn order: the second to pick plays first.
    for (const character of ['C02', 'C20']) {
      const { current } = h.out.last('room', 's1').picking;
      h.ctl.message(h.ctl.seats.find((s) => s.id === current)!.sessionId, 'pick', { character });
    }
    const cur = currentSession(h);
    const me = h.ctl.state!.players.find((p) => p.character === 'C20')!.id;
    expect(h.ctl.seatBySession(cur)!.id).toBe(me);
    h.ctl.state!.riggedDice = [1, 3]; // → TAX1
    const before = h.ctl.state!.players.find((p) => p.id === me)!.cash;
    h.ctl.message(cur, 'action', { action: { type: 'roll' } });
    expect(h.out.last('game')).toMatchObject({ clock: { kind: 'rent' }, state: { pending: { type: 'payTax', player: me } } });
    h.clock.advance(sec(T.payRentSec));
    expect(h.ctl.state!.players.find((p) => p.id === me)!.cash).toBe(before - D.economy.taxes.TAX1);
  });

  it('trade offers expire after 30s', () => {
    const h = started(2);
    h.ctl.message('s1', 'action', {
      action: { type: 'proposeTrade', to: h.ctl.seatBySession('s2')!.id, offer: { cash: 10 }, request: {} },
    });
    expect(h.ctl.state!.trades).toHaveLength(1);
    h.clock.advance(sec(T.tradeOfferSec) - 1);
    expect(h.ctl.state!.trades).toHaveLength(1);
    h.clock.advance(1);
    expect(h.ctl.state!.trades).toHaveLength(0);
  });

  it('a player who let a clock run out does not make the table wait out the whole turn', () => {
    const h = started(2);
    const first = h.ctl.state!.turn.current;
    h.ctl.state!.riggedDice = [3, 4]; // → Cơ hội, no purchase decision
    h.clock.advance(sec(T.rollSec));
    h.clock.advance(sec(T.revealCardSec));
    expect(h.ctl.state!.turn).toMatchObject({ current: first, phase: 'end' });
    h.clock.advance(sec(T.idleEndTurnSec) - 1);
    expect(h.ctl.state!.turn.current).toBe(first);
    h.clock.advance(1);
    expect(h.ctl.state!.turn.current).not.toBe(first);
  });

  it('touching anything during the turn shows the player is here: the normal turn clock is back', () => {
    const h = started(2);
    const first = h.ctl.state!.turn.current;
    const cur = currentSession(h);
    h.ctl.state!.riggedDice = [3, 4];
    h.clock.advance(sec(T.rollSec) + sec(T.revealCardSec));
    h.clock.advance(sec(T.idleEndTurnSec) - 1);
    // A message the browser sends by itself proves nothing…
    h.ctl.message(cur, 'thinking', { mode: null });
    expect(h.ctl.clockInfo()!.deadline).toBe(h.clock.now() + 1);
    // …saying or opening something does.
    h.ctl.message(cur, 'chat', { text: 'tôi đây' });
    expect(h.out.last('clock').clock.deadline).toBeGreaterThan(h.clock.now() + sec(T.turnSec) / 2);
    h.clock.advance(sec(T.turnSec) / 2);
    expect(h.ctl.state!.turn.current).toBe(first);
    // Here but slow: letting the turn clock run out every time does not bring in a bot.
    h.clock.advance(h.ctl.clockInfo()!.deadline - h.clock.now());
    expect(h.ctl.state!.turn.current).not.toBe(first);
    expect(h.ctl.seatBySession(cur)!.afkTurns).toBe(0);
  });

  it(`${T.afkTurnsBeforeBot} timed-out turns in a row → a bot takes over until the player is back`, () => {
    const h = started(2);
    const afk = h.ctl.seats.find((s) => s.id === h.ctl.state!.players[h.ctl.state!.turn.current].id)!;
    const otherSession = h.ctl.seats.find((s) => s !== afk)!.sessionId;
    for (let turn = 0; turn < T.afkTurnsBeforeBot; turn++) {
      // AFK player's turn: let every clock run out (second by second, not into the other one's turn).
      while (h.ctl.seats.find((s) => s.id === afk.id)!.control === 'human' && currentSession(h) === afk.sessionId) {
        h.clock.advance(sec(1));
      }
      if (afk.control === 'bot') break;
      // Other player plays quickly.
      while (currentSession(h) === otherSession && h.ctl.phase === 'playing') {
        const s = h.ctl.state!;
        if (s.pending) h.clock.advance(sec(1));
        else h.ctl.message(otherSession, 'action', { action: { type: s.turn.phase === 'roll' ? 'roll' : 'endTurn' } });
      }
    }
    expect(afk).toMatchObject({ control: 'bot', botReason: 'afk' });
    expect(h.out.last('botTakeover')).toEqual({ seat: afk.id, reason: 'afk' });
    // Coming back and pressing anything (or "Tôi chơi tiếp") gives the seat back.
    h.ctl.message(afk.sessionId, 'reclaim', {});
    expect(afk).toMatchObject({ control: 'human', botReason: null, afkTurns: 0 });
    expect(h.out.last('humanBack')).toEqual({ seat: afk.id });
  });

  it('a player who pressed Rời phòng and comes back with the same browser plays again', () => {
    const h = harness();
    h.ctl.join('s1', { secret: 'a'.repeat(32) });
    h.ctl.join('s2', { secret: 'b'.repeat(32) });
    h.ctl.message('s1', 'setConfig', { characters: false });
    h.ctl.message('s2', 'ready', { ready: true });
    h.ctl.message('s1', 'start', {});
    h.ctl.leave('s2', true);
    expect(h.ctl.seats.find((x) => x.id === 'u2')).toMatchObject({ control: 'bot', botReason: 'left' });
    h.ctl.join('s2b', { secret: 'b'.repeat(32), resume: true });
    expect(h.ctl.seats.find((x) => x.id === 'u2')).toMatchObject({ control: 'human', botReason: null, connected: true });
  });

  it('disconnect: bot after 60s, human again on reconnection', () => {
    const h = started(2);
    const s2 = h.ctl.seatBySession('s2')!;
    expect(h.ctl.leave('s2', false)).toBe(true);
    h.clock.advance(sec(T.disconnectBotSec) - 1);
    expect(s2.control).toBe('human');
    h.clock.advance(1);
    expect(s2).toMatchObject({ control: 'bot', botReason: 'disconnect' });
    h.ctl.rejoin('s2');
    expect(s2).toMatchObject({ control: 'human', connected: true, botReason: null });
    expect(h.out.last('game', 's2')).toBeTruthy();
  });

  it('leaving on purpose hands the seat to a bot right away', () => {
    const h = started(2);
    expect(h.ctl.leave('s2', true)).toBe(false);
    expect(h.ctl.seatBySession('s2')).toMatchObject({ control: 'bot', botReason: 'left' });
  });

  it('bots play an abandoned game; it ends after 10 min alone; the log replays to the same state', () => {
    const h = started(4, { botDelayMs: 500 });
    for (const s of ['s1', 's2', 's3', 's4']) h.ctl.leave(s, true);
    h.clock.advance(sec(60) * 10 - 1);
    if (h.ctl.phase === 'playing') {
      expect(h.ctl.log!.actions.length).toBeGreaterThan(100);
      h.clock.advance(1);
    }
    // Everyone left: the room is back in an empty lobby.
    expect(h.ctl.phase).toBe('lobby');
    expect(h.finished).toHaveLength(1);
    const log = JSON.parse(JSON.stringify(h.finished[0]));
    const final = replay(log);
    expect(final.winner).toBe(h.out.last('gameOver').winner);
    expect(final.players).toEqual(h.out.last('game').state.players);
    expect(h.out.last('gameOver').seed).toBe(log.seed);
  });

  it('cards the room saw in its last game start the next one at the bottom, in the replay too', () => {
    const h = started(2);
    expect(h.ctl.log!.recentCards).toEqual([]);
    h.ctl.state!.riggedDice = [3, 4]; // → 7 Cơ hội
    h.ctl.state!.decks.chance = ['CH12', ...h.ctl.state!.decks.chance.filter((id) => id !== 'CH12')];
    h.ctl.message(currentSession(h), 'action', { action: { type: 'roll' } });
    h.clock.advance(sec(T.revealCardSec));
    (h.ctl as any).systemAction({ type: 'endGame' });
    h.ctl.message(h.ctl.seats.find((s) => !s.host)!.sessionId, 'ready', { ready: true });
    h.ctl.message('s1', 'start', {});
    expect(h.ctl.log!.recentCards).toEqual(['CH12']);
    expect(h.ctl.state!.decks.chance.at(-1)).toBe('CH12');
    const decks = h.ctl.state!.decks;
    (h.ctl as any).systemAction({ type: 'endGame' });
    expect(replay(JSON.parse(JSON.stringify(h.finished[1]))).decks).toEqual(decks);
  });
});

describe('end of game', () => {
  it('gameOver carries rent stats; the room goes straight back to its lobby with the players still here', () => {
    const h = started(3, { botDelayMs: 500 });
    for (const sid of ['s1', 's2', 's3']) h.ctl.leave(sid, false);
    h.clock.advance(sec(T.disconnectBotSec));
    h.ctl.rejoin('s1');
    h.ctl.rejoin('s2');
    // s1 and s2 are back but let the bots finish quickly: end by host-less time limit
    (h.ctl as any).systemAction({ type: 'endGame' });
    const over = h.out.last('gameOver');
    expect(over.stats).toHaveProperty('rentByTile');
    expect(h.ctl.phase).toBe('lobby');
    expect(h.out.last('room', 's2').phase).toBe('lobby');
    expect(h.ctl.seats.map((s) => s.sessionId)).toEqual(expect.arrayContaining(['s1', 's2']));
    expect(h.ctl.seats).toHaveLength(2);
    expect(h.ctl.seats.every((s) => !s.character && s.control === 'human' && !s.ready)).toBe(true);
    h.ctl.message(h.ctl.seats.find((s) => !s.host)!.sessionId, 'ready', { ready: true });
    h.ctl.message('s1', 'setConfig', { characters: false });
    h.ctl.message('s1', 'start', {});
    expect(h.ctl.phase).toBe('playing');
    expect(h.ctl.log!.actions).toHaveLength(0);
  });
});

describe('thinking time', () => {
  it('opening Tài sản adds 2 minutes to your clock, once per decision', () => {
    const h = started(2);
    const cur = currentSession(h);
    const before = h.ctl.clockInfo()!.deadline;
    h.ctl.message(cur, 'thinking', { mode: 'assets' });
    expect(h.ctl.clockInfo()!.deadline - before).toBe(sec(T.assetsExtraSec));
    expect(h.out.last('clock').clock).toMatchObject({ extended: true });
    h.ctl.message(cur, 'thinking', { mode: null });
    h.ctl.message(cur, 'thinking', { mode: 'assets' });
    expect(h.ctl.clockInfo()!.deadline - before).toBe(sec(T.assetsExtraSec)); // not twice
    h.clock.advance(sec(T.rollSec));
    expect(h.ctl.state!.turn.dice).toBeNull(); // still thinking
    h.clock.advance(sec(T.assetsExtraSec));
    expect(h.ctl.state!.turn.dice).not.toBeNull(); // then the roll clock fires
  });

  it('opening Giao dịch pauses your clock until you close it', () => {
    const h = started(2);
    const cur = currentSession(h);
    h.ctl.message(cur, 'thinking', { mode: 'trade' });
    expect(h.out.last('clock').clock).toMatchObject({ paused: true });
    h.clock.advance(sec(T.tradePauseMaxSec) - 1);
    expect(h.ctl.state!.turn.dice).toBeNull();
    h.ctl.message(cur, 'thinking', { mode: null });
    h.clock.advance(sec(T.rollSec) - 100);
    expect(h.ctl.state!.turn.dice).toBeNull();
    h.clock.advance(200);
    expect(h.ctl.state!.turn.dice).not.toBeNull();
  });

  it('a player who leaves Giao dịch open and walks away cannot stop the table for good', () => {
    const h = started(2);
    const cur = currentSession(h);
    h.ctl.message(cur, 'thinking', { mode: 'trade' });
    h.clock.advance(sec(T.tradePauseMaxSec) - 1);
    expect(h.ctl.clockInfo()).toMatchObject({ paused: true });
    h.clock.advance(1);
    expect(h.ctl.clockInfo()!.paused).toBeUndefined();
    // Closing and opening it again does not buy another pause for the same decision.
    h.ctl.message(cur, 'thinking', { mode: null });
    h.ctl.message(cur, 'thinking', { mode: 'trade' });
    h.clock.advance(sec(T.rollSec));
    expect(h.ctl.state!.turn.dice).not.toBeNull();
  });

  it('only the player on the clock bends it; offers wait while the recipient is in Giao dịch', () => {
    const h = started(2);
    const cur = currentSession(h);
    const other = cur === 's1' ? 's2' : 's1';
    const before = h.ctl.clockInfo()!.deadline;
    h.ctl.message(other, 'thinking', { mode: 'assets' });
    expect(h.ctl.clockInfo()!.deadline).toBe(before);
    h.ctl.message(cur, 'action', {
      action: { type: 'proposeTrade', to: h.ctl.seatBySession(other)!.id, offer: { cash: 10 }, request: {} },
    });
    h.ctl.message(other, 'thinking', { mode: 'trade' });
    h.ctl.message(cur, 'thinking', { mode: 'trade' });
    h.clock.advance(sec(T.tradeOfferSec) * 3);
    expect(h.ctl.state!.trades).toHaveLength(1);
    h.ctl.message(other, 'thinking', { mode: null });
    h.clock.advance(sec(T.tradeOfferSec));
    expect(h.ctl.state!.trades).toHaveLength(0);
  });
});

describe('page reload', () => {
  it('the same secret takes the seat back on a new connection, even mid-game', () => {
    const replaced: string[] = [];
    const h = harness({ onReplaced: (old) => replaced.push(old) });
    h.ctl.join('s1', { secret: 'a'.repeat(32) });
    h.ctl.join('s2', { secret: 'b'.repeat(32) });
    h.ctl.message('s1', 'setConfig', { characters: false });
    h.ctl.message('s2', 'ready', { ready: true });
    h.ctl.message('s1', 'start', {});
    // Old socket still "alive" (proxy did not report the close yet): reload joins with the secret.
    expect(h.ctl.join('s2-new', { secret: 'b'.repeat(32), resume: true })).toBe('player');
    expect(replaced).toEqual(['s2']);
    expect(h.ctl.seats.find((x) => x.id === 'u2')).toMatchObject({ sessionId: 's2-new', connected: true });
    expect(h.out.last('room', 's2-new').you).toBe('u2');
    expect(h.out.last('game', 's2-new')).toBeTruthy();
    // The old connection closing later changes nothing.
    expect(h.ctl.leave('s2', false)).toBe(false);
  });

  it('re-entering the room code (reclaim) takes back an empty seat but never one still open in another tab', () => {
    const h = harness();
    h.ctl.join('s1', { secret: 'a'.repeat(32) });
    h.ctl.join('s2', { secret: 'b'.repeat(32) });
    h.ctl.message('s1', 'setConfig', { characters: false });
    h.ctl.message('s2', 'ready', { ready: true });
    h.ctl.message('s1', 'start', {});
    // The other tab is still connected: refused, and it keeps its seat.
    expect(() => h.ctl.join('tab2', { secret: 'b'.repeat(32), reclaim: true })).toThrow(RoomError);
    expect(h.ctl.seats.find((x) => x.id === 'u2')).toMatchObject({ sessionId: 's2', connected: true });
    // Tab closed (and a bot took over meanwhile): the code brings the player back to their seat.
    h.ctl.leave('s2', true);
    expect(h.ctl.join('tab3', { secret: 'b'.repeat(32), reclaim: true })).toBe('player');
    expect(h.ctl.seats.find((x) => x.id === 'u2')).toMatchObject({ sessionId: 'tab3', connected: true, control: 'human' });
    // An unknown secret never becomes a spectator through reclaim.
    expect(() => h.ctl.join('x', { secret: 'z'.repeat(32), reclaim: true })).toThrow(RoomError);
  });

  it('resume with an unknown secret is refused (no seat stolen, no spectator)', () => {
    const h = started(2);
    expect(() => h.ctl.join('x', { secret: 'z'.repeat(32), resume: true })).toThrow(RoomError);
  });

  it('a player replaced by a bot after disconnecting gets control back', () => {
    const h = harness();
    h.ctl.join('s1', { secret: 'a'.repeat(32) });
    h.ctl.join('s2', { secret: 'b'.repeat(32) });
    h.ctl.message('s1', 'setConfig', { characters: false });
    h.ctl.message('s2', 'ready', { ready: true });
    h.ctl.message('s1', 'start', {});
    h.ctl.leave('s2', false);
    h.clock.advance(sec(T.disconnectBotSec));
    expect(h.ctl.seats[1].control === 'bot' || h.ctl.seats[0].control === 'bot').toBe(true);
    h.ctl.join('s2b', { secret: 'b'.repeat(32), resume: true });
    expect(h.ctl.seats.find((x) => x.sessionId === 's2b')).toMatchObject({ control: 'human', botReason: null });
  });
});

describe('chat', () => {
  it('trims, limits length and rate', () => {
    const { ctl, out, clock } = harness();
    ctl.join('s1');
    ctl.join('v', { spectator: true });
    ctl.message('s1', 'chat', { text: '  xin chào  ' });
    expect(out.last('chat')).toMatchObject({ from: 'u1', text: 'xin chào', spectator: false });
    ctl.message('s1', 'chat', { text: 'spam' });
    expect(out.errors('s1')).toEqual(['RATE_LIMIT']);
    clock.advance(1000);
    ctl.message('s1', 'chat', { text: 'x'.repeat(500) });
    expect(out.last('chat').text).toHaveLength(200);
    ctl.message('v', 'emote', { emote: 'clap' });
    expect(out.last('emote')).toMatchObject({ from: null, spectator: true, emote: 'clap' });
  });
});

describe('board choice', () => {
  it('auto: standard board for up to 4 players, 48 tiles from 5', () => {
    const four = started(4);
    expect(four.ctl.state!.config.board).toBe('standard');
    const five = started(5);
    expect(five.ctl.state!.config.board).toBe('extended');
    expect(Object.keys(five.ctl.state!.ownables)).toHaveLength(35);
  });

  it('the host can force a board; bad values are rejected', () => {
    const h = lobby(2);
    h.ctl.message('s1', 'setConfig', { board: 'huge' });
    expect(h.out.errors('s1')).toEqual(['BAD_CONFIG']);
    h.ctl.message('s1', 'setConfig', { board: 'extended' });
    expect(h.ctl.settings.board).toBe('extended');
    h.ctl.message('s1', 'start', {});
    expect(h.ctl.state!.config.board).toBe('extended');
    expect(h.ctl.state!.players.every((p) => p.position === 0)).toBe(true);
  });
});

describe('eight seats and the 56-tile board', () => {
  it('auto: 7–8 players get the 56-tile board', () => {
    const h = started(8);
    expect(h.ctl.state!.config.board).toBe('large');
    expect(h.ctl.state!.players).toHaveLength(8);
    expect(started(7).ctl.state!.config.board).toBe('large');
  });

  it('a fixed board too small for the table refuses to start', () => {
    const h = lobby(7);
    h.ctl.message('s1', 'setConfig', { board: 'standard' });
    h.ctl.message('s1', 'start', {});
    expect(h.out.errors('s1')).toEqual(['BAD_CONFIG']);
    expect(h.ctl.phase).toBe('lobby');
  });

  it('Con bạc’s Mở sòng: everyone bets at once on one clock; undecided bets are placed when it runs out', () => {
    const h = started(3);
    const s = h.ctl.state!;
    const host = s.players[s.turn.current];
    host.character = 'C09';
    s.config.characters = true;
    const hostSession = currentSession(h);
    h.ctl.message(hostSession, 'action', { action: { type: 'useSkill' } });
    const pend = h.ctl.state!.pending;
    expect(pend?.type).toBe('sicboBet');
    const waiting = (pend as { waiting: string[] }).waiting;
    expect(waiting).toHaveLength(2);
    // The last bettor answers first; the table still waits for the other one.
    const last = h.ctl.seats.find((x) => x.id === waiting[1])!;
    h.ctl.message(last.sessionId, 'action', { action: { type: 'placeBet', pick: 'tai' } });
    expect(h.ctl.state!.pending).toMatchObject({ type: 'sicboBet', waiting: [waiting[0]] });
    h.clock.advance(D.config.timers.sicboBetSec * 1000 + 10);
    expect(h.ctl.state!.pending?.type ?? null).not.toBe('sicboBet');
  });

  it('Bà trùm chợ’s market: everyone picks at once on one clock, then each buyer has a clock of their own', () => {
    const h = started(3);
    const s = h.ctl.state!;
    const host = s.players[s.turn.current];
    host.character = 'C34';
    s.config.characters = true;
    ['P12', 'P13', 'P14'].forEach((id, i) => (s.ownables[id].owner = s.players[i].id));
    h.ctl.message(currentSession(h), 'action', { action: { type: 'useSkill' } });
    const pick = h.ctl.state!.pending as { type: string; waiting: string[]; picks: { seller: string; chooser: string; options: string[] }[] };
    expect(pick).toMatchObject({ type: 'marketPick' });
    expect(pick.waiting).toHaveLength(3);
    const T = D.config.timers;
    // One picks late: the clock of the others does not start again.
    h.clock.advance((T.marketPickSec - 1) * 1000);
    const one = pick.picks[1];
    h.ctl.message(h.ctl.seats.find((x) => x.id === one.chooser)!.sessionId, 'action', { action: { type: 'marketPick', seller: one.seller, propertyId: one.options[0] } });
    expect((h.ctl.state!.pending as { waiting: string[] }).waiting).toHaveLength(2);
    h.clock.advance(1100);
    const first = h.ctl.state!.pending as { type: string; player: string };
    expect(first.type).toBe('marketBuy');
    // A buyer who says nothing buys nothing, and the next one has the full time.
    h.clock.advance(T.marketBuySec * 1000 + 100);
    const second = h.ctl.state!.pending as { type: string; player: string };
    expect(second.type).toBe('marketBuy');
    expect(second.player).not.toBe(first.player);
    h.clock.advance((T.marketBuySec * 2) * 1000 + 200);
    expect(h.ctl.state!.pending).toBeNull();
    expect(['P12', 'P13', 'P14'].map((id) => h.ctl.state!.ownables[id].owner)).toEqual([null, null, null]);
  });

  it('the turn’s own clock stands still while the others are at the market', () => {
    const h = started(3);
    const s = h.ctl.state!;
    const host = s.players[s.turn.current];
    host.character = 'C34';
    s.config.characters = true;
    s.turn.phase = 'end';
    ['P12', 'P13', 'P14'].forEach((id, i) => (s.ownables[id].owner = s.players[i].id));
    const turn = s.turn.number;
    const T = D.config.timers;
    h.ctl.message(currentSession(h), 'action', { action: { type: 'useSkill' } });
    const t0 = h.clock.now();
    for (let i = 0; i < 200 && h.ctl.state!.pending; i++) {
      const p = h.ctl.state!.pending;
      if (p.type === 'marketBuy' && p.player === host.id) h.ctl.message(currentSession(h), 'action', { action: { type: 'marketBuy', propertyId: null } });
      else h.clock.advance(500);
    }
    expect(h.clock.now() - t0).toBeGreaterThan(T.marketPickSec * 1000);
    // At most the time he had to pick himself came off it.
    h.clock.advance((T.turnSec - T.marketPickSec - 2) * 1000);
    expect(h.ctl.state!.turn.number).toBe(turn);
  });
});

describe('teams', () => {
  it('turning teams on deals seats evenly; newcomers join the smallest team; players switch teams', () => {
    const h = lobby(4);
    h.ctl.message('s1', 'setConfig', { teams: 2 });
    expect(h.ctl.seats.map((s) => s.team)).toEqual([0, 1, 0, 1]);
    h.ctl.join('s5');
    expect(h.ctl.seats[4].team).toBe(0);
    h.ctl.message('s5', 'setTeam', { team: 1 });
    expect(h.ctl.seats[4].team).toBe(1);
    h.ctl.message('s5', 'setTeam', { team: 2 });
    expect(h.out.errors('s5')).toEqual(['BAD_CONFIG']);
    h.ctl.message('s1', 'setConfig', { teams: 5 });
    expect(h.out.errors('s1')).toEqual(['BAD_CONFIG']);
    h.ctl.message('s1', 'setConfig', { teams: 0 });
    expect(h.ctl.seats.every((s) => s.team === null)).toBe(true);
  });

  it('uneven teams cannot start; the host shuffle evens them out', () => {
    const h = lobby(4);
    h.ctl.message('s1', 'setConfig', { teams: 2 });
    h.ctl.message('s3', 'setTeam', { team: 1 });
    h.ctl.message('s3', 'ready', { ready: true });
    h.ctl.message('s1', 'start', {});
    expect(h.out.errors('s1')).toEqual(['BAD_CONFIG']);
    h.ctl.message('s2', 'shuffleTeams', {});
    expect(h.out.errors('s2')).toEqual(['NOT_HOST']);
    h.ctl.message('s1', 'shuffleTeams', {});
    const counts = [0, 1].map((t) => h.ctl.seats.filter((s) => s.team === t).length);
    expect(counts).toEqual([2, 2]);
    for (let i = 2; i <= 4; i++) h.ctl.message(`s${i}`, 'ready', { ready: true });
    h.ctl.message('s1', 'start', {});
    expect(h.ctl.phase).toBe('playing');
  });

  it('teams alternate around the table and carry into the game and its log', () => {
    const h = lobby(6);
    h.ctl.message('s1', 'setConfig', { teams: 3 });
    h.ctl.message('s1', 'start', {});
    const st = h.ctl.state!;
    const teamsInOrder = st.players.map((p) => p.team);
    expect(new Set(teamsInOrder.slice(0, 3)).size).toBe(3);
    expect(teamsInOrder.slice(3)).toEqual(teamsInOrder.slice(0, 3));
    for (const p of st.players) expect(p.team).toBe(h.ctl.seats.find((s) => s.id === p.id)!.team);
    expect(h.ctl.log!.players.every((p) => p.team !== undefined)).toBe(true);
  });

  it('a team game played out by bots ends with a winning team and replays to the same state', () => {
    const h = lobby(4);
    h.ctl.message('s1', 'setConfig', { teams: 2 });
    h.ctl.message('s1', 'start', {});
    for (let i = 1; i <= 4; i++) h.ctl.leave(`s${i}`, true);
    for (let i = 0; i < 4000 && h.ctl.phase === 'playing'; i++) h.clock.advance(sec(60));
    expect(h.ctl.phase).toBe('lobby');
    const over = h.out.last('gameOver');
    expect([0, 1]).toContain(over.winnerTeam);
    expect(replay(h.finished[0]).winnerTeam).toBe(over.winnerTeam);
  });
});

describe('Song nhân vật', () => {
  const picks = (h: ReturnType<typeof lobby>, ...chars: string[]) => {
    for (const character of chars) {
      const room = h.out.last('room', 's1');
      h.ctl.message(h.ctl.seats.find((s) => s.id === room.picking.current)!.sessionId, 'pick', { character });
    }
  };

  it('a second round of picks in turn order; both characters are in the game, its log and its replay', () => {
    const h = lobby(2, true);
    h.ctl.message('s1', 'setConfig', { dual: true });
    h.ctl.message('s1', 'start', {});
    const order = h.out.last('turnOrder').order as string[];
    const [a, b] = order;
    expect(h.out.last('room', 's1').picking).toMatchObject({ order: [b, a, a, b], index: 0, current: b });
    picks(h, 'C01', 'C04');
    // Nobody can take a character somebody has, be it their first or second.
    const me = h.ctl.seats.find((s) => s.id === a)!.sessionId;
    h.ctl.message(me, 'pick', { character: 'C04' });
    expect(h.out.errors(me)).toEqual(['CHARACTER_TAKEN']);
    expect(h.out.last('room', 's1').picking).toMatchObject({ index: 2, current: a });
    picks(h, 'C07', 'C08');
    expect(h.ctl.phase).toBe('playing');
    const both = (id: string) => {
      const p = h.ctl.state!.players.find((x) => x.id === id)!;
      return [p.character, p.second!.character];
    };
    expect([both(a), both(b)]).toEqual([['C04', 'C07'], ['C01', 'C08']]);
    expect(h.out.last('room', 's1').seats.map((s: any) => [s.id, s.second])).toEqual(expect.arrayContaining([[a, 'C07'], [b, 'C08']]));
    // The player names the skill; played out by bots it ends, replays, and the next lobby starts clean.
    h.ctl.message(me, 'action', { action: { type: 'useSkill', skill: 'scholarship' } });
    expect(h.out.errors(me)).toEqual(['CHARACTER_TAKEN']);
    expect(h.ctl.state!.players.find((x) => x.id === a)!.second!.skillUsed).toBe(true);
    for (let i = 1; i <= 2; i++) h.ctl.leave(`s${i}`, true);
    for (let i = 0; i < 4000 && h.ctl.phase === 'playing'; i++) h.clock.advance(sec(60));
    const over = h.out.last('gameOver');
    expect(h.finished[0].players.map((p) => p.second).sort()).toEqual(['C07', 'C08']);
    expect(replay(h.finished[0]).winner).toBe(over.winner);
    expect(h.ctl.seats.every((s) => s.second === null && s.character === null)).toBe(true);
  });

  it('is for small tables: with more players (or characters off) everybody plays one', () => {
    const limit = D.config.room.dualMaxPlayers;
    const full = lobby(limit + 1, true);
    full.ctl.message('s1', 'setConfig', { dual: true });
    full.ctl.message('s1', 'start', {});
    expect(full.out.last('room', 's1').picking.order).toHaveLength(limit + 1);
    const fits = lobby(limit, true);
    fits.ctl.message('s1', 'setConfig', { dual: true });
    fits.ctl.message('s1', 'start', {});
    expect(fits.out.last('room', 's1').picking.order).toHaveLength(2 * limit);
    const off = lobby(2, true);
    off.ctl.message('s1', 'setConfig', { dual: true, characters: false });
    off.ctl.message('s1', 'start', {});
    expect(off.ctl.phase).toBe('playing');
    expect(off.ctl.state!.players.every((p) => !p.character && !p.second)).toBe(true);
  });

  it('Bốc thăm draws two for everyone, and computer players pick twice', () => {
    const drawn = lobby(3, true);
    drawn.ctl.message('s1', 'setConfig', { dual: true, draft: 'random' });
    drawn.ctl.message('s1', 'start', {});
    drawn.clock.advance(sec(T.drawRevealSec) * 6);
    expect(drawn.ctl.phase).toBe('playing');
    expect(new Set(drawn.ctl.seats.flatMap((s) => [s.character, s.second])).size).toBe(6);

    const { ctl, clock } = harness({ botDelayMs: 500 });
    ctl.join('s1', { bots: 1 });
    ctl.message('s1', 'setConfig', { dual: true });
    ctl.message('s1', 'start', {});
    for (let i = 0; i < 20 && ctl.phase === 'picking'; i++) {
      ctl.message('s1', 'pick', { random: true });
      clock.advance(500);
    }
    expect(ctl.phase).toBe('playing');
    expect(new Set(ctl.state!.players.flatMap((p) => [p.character, p.second!.character])).size).toBe(4);
  });
});

describe('Bốc thăm (random draft)', () => {
  it('draws a character for everyone, one by one, without anyone choosing', () => {
    const h = lobby(3, true);
    h.ctl.message('s1', 'setConfig', { draft: 'random' });
    h.ctl.message('s1', 'start', {});
    expect(h.ctl.phase).toBe('picking');
    const picker = h.ctl.seats.find((s) => s.id === h.out.last('room', 's1').picking.current)!;
    h.ctl.message(picker.sessionId, 'pick', { character: 'C01' });
    expect(h.out.errors(picker.sessionId)).toEqual([]); // still allowed to take one early
    h.clock.advance(sec(T.drawRevealSec) * 3);
    expect(h.ctl.phase).toBe('playing');
    const chars = h.ctl.seats.map((s) => s.character);
    expect(new Set(chars).size).toBe(3);
    expect(chars.every((c) => c && D.characters[c])).toBe(true);
  });

  it('in normal picks, the player on the clock can ask for a random character', () => {
    const h = lobby(2, true);
    h.ctl.message('s1', 'start', {});
    const room = h.out.last('room', 's1');
    const first = h.ctl.seats.find((s) => s.id === room.picking.current)!;
    const other = h.ctl.seats.find((s) => s.id !== first.id)!;
    h.ctl.message(other.sessionId, 'pick', { random: true });
    expect(h.out.errors(other.sessionId)).toEqual(['NOT_YOUR_PICK']);
    h.ctl.message(first.sessionId, 'pick', { random: true });
    expect(first.character).not.toBeNull();
    expect(h.out.last('picked')).toMatchObject({ seat: first.id, random: true });
  });
});
