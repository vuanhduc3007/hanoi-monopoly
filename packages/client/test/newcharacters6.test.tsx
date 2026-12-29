/** Cán bộ thuế reworked and C31–C35: what the player sees and what a click sends. */
import { act as settle, cleanup, fireEvent, render, within } from '@testing-library/react';
import { applyAction, createGame, publicView, type Action, type GameEvent, type GameState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { moneyReason } from '../src/components/BoardFx';
import { describeCharacter, formatEvent, money, t, tileName, VEHICLE_ICON } from '../src/i18n/vi';
import { alertsFor } from '../src/lib/alerts';
import { D, setBoard } from '../src/lib/gameData';
import { announcements } from '../src/lib/skillSays';
import { setViewMode } from '../src/lib/viewPref';
import type { RoomView } from '../src/net/protocol';
import { receiveGame, store } from '../src/store';
import { planFromEvents } from '../src/three/path';

const sent: unknown[] = [];
vi.mock('../src/net/connection', () => ({
  send: () => undefined,
  act: (action: unknown) => sent.push(action),
  reconnect: async () => false,
  firstVisit: () => false,
  takeSeat: () => undefined,
  retryNow: () => undefined,
  wakeServer: () => undefined,
  invitedRoom: () => '',
  leftRoom: () => '',
  leaveRoom: async () => undefined,
  createRoom: async () => undefined,
  joinRoom: async () => undefined,
  savedName: () => '',
  setTutorial: () => undefined,
  copyText: async () => true,
  inviteLink: (code: string) => `https://test.example/?room=${code}`,
}));

const NAMES = ['Đức', 'Lan', 'Minh'];
const name = (id: string | null | undefined) => NAMES[Number(String(id).slice(1)) - 1] ?? '—';
const room = (you = 'u1'): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  you,
  seats: NAMES.map((n, i) => ({
    id: `u${i + 1}`, name: n, bot: null, host: i === 0, ready: true, character: null, connected: true, control: 'human' as const, botReason: null, team: null,
  })),
  spectators: 0,
  picking: null,
});

function game(character: string, set: (s: GameState) => void = () => undefined): GameState {
  const { state } = createGame({ players: [character, 'C05', 'C10'].map((c, i) => ({ id: `u${i + 1}`, character: c })), seed: 3 });
  state.turn.current = 0;
  state.turn.phase = 'roll';
  set(state);
  return state;
}
/** Red is sold to three players. */
const red = (s: GameState) => ['P12', 'P13', 'P14'].forEach((id, i) => (s.ownables[id].owner = `u${i + 1}`));

function show(state: GameState, events: GameEvent[] = [], you = 'u1'): void {
  setBoard(state.config.board);
  store.set({ room: room(you), conn: 'connected' });
  settle(() => receiveGame({ state: publicView(state), events, clock: null }));
  settle(() => store.set({ animUntil: 0 }));
  render(<App />);
}
const panel = () => document.querySelector<HTMLElement>('.decision')!;
const button = (text: string) => within(panel()).getByText((_, el) => el?.tagName === 'BUTTON' && !!el.textContent?.includes(text)) as HTMLButtonElement;
const tileAt = (pos: number) => document.querySelector<HTMLElement>(`.tile[data-pos="${pos}"]`)!;
const row = (who: string) => [...document.querySelectorAll<HTMLElement>('.player')].find((x) => x.textContent!.includes(who))!;
const accepted = (s: GameState, player = 'u1') => applyAction(s, { ...(sent.at(-1) as object), player } as Action).state;

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  store.reset();
  setBoard('standard');
  sent.length = 0;
});

describe('every sheet', () => {
  it('reads in Vietnamese, without a hole', () => {
    for (const id of ['C19', 'C31', 'C32', 'C33', 'C34', 'C35']) {
      const c = describeCharacter(id, 4);
      for (const line of [...c.passives, ...c.drawbacks, c.skill]) expect(line, id).not.toMatch(/undefined|NaN|_|\[object/);
      expect(t.pick.taglines[id], id).toBeTruthy();
    }
  });
});

describe('Cán bộ thuế', () => {
  it('stamps show on the tiles, the next bill in the player list, on the tile’s card and in Giao dịch', () => {
    show(game('C19', (s) => (red(s), void (s.ownables.P13.stamps = 2))));
    expect(tileAt(D.ownables.P13.position).querySelector('.tile-stamp')!.textContent).toBe('2');
    const due = Math.min(D.economy.goSalary * 1.25, D.ownables.P13.price * 0.3);
    expect(row('Lan').textContent).toContain(t.board.idleTax(money(due), 1));
    fireEvent.click(tileAt(D.ownables.P13.position));
    expect(document.querySelector('.modal, dialog, [role=dialog]')!.textContent).toContain(t.tile.idle(2, money(D.ownables.P13.price * 0.3)));
  });

  it('Cưỡng chế: only fully stamped tiles are lit; the owner is told why he cannot bid', () => {
    const s = game('C19', (x) => (red(x), void (x.ownables.P13.stamps = 3), void (x.ownables.P14.stamps = 1)));
    show(s);
    fireEvent.click(button(D.characters.C19.skill.name));
    expect([...document.querySelectorAll('.tile-pick-on')].map((x) => Number((x as HTMLElement).dataset.pos))).toEqual([D.ownables.P13.position]);
    fireEvent.click(tileAt(D.ownables.P13.position));
    fireEvent.click(tileAt(D.ownables.P13.position));
    const next = accepted(s);
    cleanup();
    show(next, [], 'u2');
    expect(panel().textContent).toContain(t.act.foreclosedYou);
    expect(within(panel()).queryByText(t.act.pass)).toBeNull();
    cleanup();
    show(next);
    expect(panel().textContent).toContain(t.act.foreclosed('Lan'));
    expect(button(money(330))).toBeTruthy(); // half as much again, in tens
  });
});

describe('Phiên chợ', () => {
  const open = () => applyAction(game('C34', red), { type: 'useSkill', player: 'u1' }).state;

  it('everybody picks at the same time; whoever is asked is called', () => {
    const s = game('C34', red);
    show(s);
    fireEvent.click(button(D.characters.C34.skill.name));
    const next = accepted(s);
    expect(alertsFor(publicView(s), publicView(next), [], 'u3')).toEqual(['ask']);
    cleanup();
    show(next);
    // I choose what Minh sells; the others are still choosing.
    expect(panel().textContent).toContain(t.act.market.pick('Minh'));
    fireEvent.click(button(tileName('P14')));
    expect(sent.at(-1)).toEqual({ type: 'marketPick', seller: 'u3', propertyId: 'P14' });
    cleanup();
    show(accepted(next));
    expect(panel().textContent).toContain(t.act.market.waiting(2));
    expect(panel().textContent).toContain(t.act.market.chosen('Minh', tileName('P14')));
  });

  it('a tile being sold cannot be traded, and the panel says so', () => {
    const s = open();
    s.trades.push({ id: 't9', from: 'u1', to: 'u2', offer: { cash: 300, properties: [], jailCards: [] }, request: { cash: 0, properties: ['P13'], jailCards: [] }, unmortgage: [] } as never);
    show(s, [], 'u2');
    fireEvent.click([...document.querySelectorAll('button')].find((b) => b.textContent!.startsWith('Giao dịch'))!);
    const deal = document.querySelector<HTMLElement>('.trade-offer.incoming')!;
    expect(deal.textContent).toContain(t.trade.waitSelling(tileName('P13')));
    expect((within(deal).getByText(t.trade.accept) as HTMLButtonElement).disabled).toBe(true);
    const mine = [...document.querySelectorAll('.trade-cols label')].find((l) => l.textContent!.includes(tileName('P13')))!;
    expect(mine.textContent).toContain(t.trade.selling);
    expect(mine.querySelector('input')!.disabled).toBe(true);
  });

  it('the buyer sees what each tile does for him, his own is not for him; the others see the stall', () => {
    const s = applyAction(open(), { type: 'timeout' }).state;
    expect(s.pending).toMatchObject({ type: 'marketBuy', player: 'u3' });
    show(s, [], 'u3');
    expect(button(tileName('P14')).disabled).toBe(true);
    expect(button(tileName('P13')).disabled).toBe(false);
    fireEvent.click(button(tileName('P13')));
    const next = accepted(s, 'u3');
    expect(next.ownables.P13.owner).toBe('u3');
    cleanup();
    show(s);
    expect(panel().textContent).toContain(t.act.market.buyTurn('Minh'));
    expect(button(tileName('P12')).disabled).toBe(true);
  });

  it('says why there is no market', () => {
    show(game('C34'));
    expect(button(D.characters.C34.skill.name).disabled).toBe(true);
    expect(panel().textContent).toContain(t.act.market.none);
  });
});

describe('tips', () => {
  it('the auction of a seized tile and Sốt đất tell the rules of a game with Cán bộ thuế', () => {
    const seized = t.tutorial.tips.auction({ tile: 'P13', seller: 'Lan', floor: 330 }).body.join(' ');
    expect(seized).toContain('Lan');
    expect(seized).toContain(money(330));
    expect(seized).not.toContain('nửa giá');
    const rush = (idle: boolean) => t.tutorial.tips.landRush({ started: true, factor: 2, round: 30, every: 10, idle }).body.join(' ');
    expect(rush(true)).not.toContain('thuế đầu cơ');
    expect(rush(false)).toContain('thuế đầu cơ');
  });
});

describe('the street', () => {
  it('Đi bão: says who may be taken along, and afterwards who was', () => {
    const s = game('C31', (x) => (void (x.players[1].position = 2), void (x.players[2].position = 20)));
    show(s);
    expect(panel().textContent).toContain(t.act.parade.hint('Lan'));
    s.riggedDice = [5];
    const { events } = applyAction(s, { type: 'useSkill', player: 'u1' });
    const [said] = announcements(events, 'u2', name);
    expect(said.aimed).toBe(true);
    expect(said.dice).toEqual([{ name: 'Đức', dice: [5] }]);
    expect(planFromEvents(events, { u1: 0, u2: 2, u3: 20 }, 10).steps.u2.map((x) => x.tile)).toEqual([3, 4, 5]);
    expect(moneyReason(events, 'u1').toLowerCase()).toBe(t.reasons.parade);
  });

  it('vía xui: how many in the list; the button says what burning them brings', () => {
    show(game('C32', (x) => void (x.players[0].luck = 3)));
    expect(row('Đức').textContent).toContain(t.board.luck(3, 5));
    expect(button(D.characters.C32.skill.name).textContent).toContain(money(75));
  });

  it('quán trà đá on the board: a drawn stall with a stool for every chair, faded while it is shut', () => {
    const stall = (chairs: number, shut = false) => {
      const s = game('C33', (x) => void Object.assign(x.players[0].stall!, { chairs, shut }));
      show(s);
      const svg = tileAt(s.players[0].stall!.position).querySelector('.tile-stall svg.tea-stall')!;
      const out = { stools: svg.querySelectorAll('g').length, shut: svg.classList.contains('shut') };
      cleanup();
      return out;
    };
    expect(stall(0)).toEqual({ stools: 0, shut: false });
    expect(stall(2)).toEqual({ stools: 2, shut: false });
    expect(stall(2, true)).toEqual({ stools: 2, shut: true });
  });

  it('quán trà đá: on the board, in the list, and moved by choosing a tile', () => {
    const s = game('C33');
    show(s);
    const at = s.players[0].stall!.position;
    expect(tileAt(at).querySelector('.tile-stall svg.tea-stall')).toBeTruthy();
    expect(row('Đức').textContent).toContain('🍵');
    fireEvent.click(button(D.characters.C33.skill.name));
    fireEvent.click(tileAt(at));
    expect(panel().textContent).toContain(t.act.pick.why.here);
    fireEvent.click(tileAt(3));
    fireEvent.click(tileAt(3));
    expect(accepted(s).players[0].stall!.position).toBe(3);
  });
});

describe('Dân độ xe', () => {
  const at = (round: number) => game('C35', (s) => void (s.turn.round = round));

  it('the list says what he drives and when the next one comes; Về số offers the older ones', () => {
    show(at(1));
    expect(row('Đức').textContent).toContain(t.board.vehicle(0, 5));
    expect(panel().textContent).toContain(t.act.gear.noOlder(D.characters.C35.skill.name));
    cleanup();
    const s = at(10);
    show(s);
    fireEvent.click(button(D.characters.C35.skill.name));
    fireEvent.click(button('Xe lăn'));
    const next = accepted(s);
    cleanup();
    show(next);
    expect(panel().textContent).toContain(t.act.gear.next(0));
  });

  it('Về số is not offered while a card has everybody roll one die', () => {
    const s = at(10);
    s.activeEffects.push({ uid: 99, source: { kind: 'card', cardId: 'EV05' }, effect: D.cards.EV05.effect, exempt: [], activator: 'u2' } as never);
    show(s);
    expect(panel().textContent).toContain(t.act.gear.oneDie(D.characters.C35.skill.name));
  });

  it('all the dice he throws fall, and the log says which one was left out', () => {
    const roll = (more: object) => ({ type: 'diceRolled', player: 'u1', purpose: 'normal', ...more }) as GameEvent;
    const car = roll({ dice: [6, 4], dropped: 1, vehicle: 2 });
    expect(planFromEvents([car], { u1: 0 }, 10).dice).toEqual([6, 4, 1]);
    expect(formatEvent(car, { name })).toBe('Đức tung 6 + 4 (bỏ con 1)');
    expect(planFromEvents([roll({ dice: [6, 6], extra: 2, vehicle: 3 })], { u1: 0 }, 10).dice).toEqual([6, 6, 2]);
    // Bay nhanh's third die lies there already when the two are thrown again.
    expect(planFromEvents([roll({ dice: [6, 6], extra: 2, purpose: 'reroll' })], { u1: 0 }, 10).dice).toEqual([6, 6]);
  });

  it('one die and the one Bay nhanh adds are no double', () => {
    const s = game('C35', (x) => void (x.turn.dice = [4, 4] as never));
    show(s, [{ type: 'diceRolled', player: 'u1', dice: [4], purpose: 'thirdDie' }]);
    settle(() => void vi.waitFor(() => document.querySelector('.dice-result')));
    expect(document.body.textContent).not.toContain(t.doubles);
  });

  it('a better vehicle is announced to everybody', () => {
    const [said] = announcements([{ type: 'vehicleUpgraded', player: 'u1', stage: 2 }], 'u2', name);
    expect(said.text).toContain(name('u1'));
    expect(said.text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
