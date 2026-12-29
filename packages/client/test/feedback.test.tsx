/** What the board shows and says when things happen: banners, signs, labels, sounds and the log. */
import { useEffect, useState } from 'react';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { applyActionInPlace, botAction, createGame, publicView, type GameEvent, type GameState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHOWN_OTHERWISE as SERVER_SHOWN_OTHERWISE, playbackMs } from '../../server/src/pace';
import { Board } from '../src/components/Board';
import { cashChanges, DiceResult, moneyReason } from '../src/components/BoardFx';
import { momentsFrom } from '../src/components/Celebration';
import { TileDetail } from '../src/components/TileDetail';
import { formatEvent, money, pct, sideName, SKILL_SAYS, t, teamName, tileName } from '../src/i18n/vi';
import { labelSpot, TEAM_COLORS } from '../src/lib/board';
import { D, setBoard, setTableKind } from '../src/lib/gameData';
import { announcements, SHOWN_OTHERWISE } from '../src/lib/skillSays';
import { setViewMode } from '../src/lib/viewPref';
import type { RoomView } from '../src/net/protocol';
import { soundsFor } from '../src/sound/sound';
import { useGameSounds } from '../src/sound/useSounds';
import { receiveGame, store } from '../src/store';
import { planFromEvents, PULL_MS } from '../src/three/path';

vi.mock('../src/net/connection', () => ({ act: () => undefined, send: () => undefined }));
const heard: { name: string; at: number }[] = [];
vi.mock('../src/sound/sound', async (original) => ({
  ...(await original<typeof import('../src/sound/sound')>()),
  play: (name: string) => heard.push({ name, at: Date.now() }),
}));

const NAMES = ['Đức', 'Lan', 'Minh'];
const name = (id: string) => NAMES[Number(id.slice(1)) - 1] ?? '—';
const room = (you = 'u1'): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  you,
  seats: NAMES.map((n, i) => ({
    id: `u${i + 1}`, name: n, bot: null, host: i === 0, ready: true, character: null, connected: true,
    control: 'human' as const, botReason: null, team: null,
  })),
  spectators: 0,
  picking: null,
});
const start = (set: (s: GameState) => void = () => undefined): GameState => {
  const { state } = createGame({ players: ['C14', 'C04', 'C26'].map((character, i) => ({ id: `u${i + 1}`, character })), seed: 5 });
  set(state);
  setBoard(state.config.board);
  return state;
};
const receive = (s: GameState, events: object[] = []) => act(() => receiveGame({ state: publicView(s), events: events as GameEvent[], clock: null }));
const later = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
/** The board as in a game: it draws what the store last received. */
function Table({ r }: { r: RoomView }) {
  const [, tick] = useState(0);
  useEffect(() => store.subscribe(() => tick((n) => n + 1)), []);
  return <Board state={store.get().game!.state} room={r} onTile={() => undefined} />;
}
function open(s: GameState, r = room()) {
  store.set({ room: r, conn: 'connected' });
  receive(s);
  return render(<Table r={r} />);
}
const banner = () => document.querySelector('.skill-banner');

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  store.reset();
  heard.length = 0;
  setBoard('standard');
  setTableKind({});
});

describe('pieces go the way the engine went', () => {
  const moves = (from: number, to: number, steps: number, more = {}) =>
    planFromEvents([{ type: 'moved', player: 'a', from, to, steps, ...more }], { a: from }, 10).steps.a;

  it('a trip to a tile just behind, or a very long one, walks all the way round on every board', () => {
    for (const board of ['standard', 'large', 'extended'] as const) {
      setBoard(board);
      const n = D.board.length;
      for (const [from, to, more] of [[3, 0, {}], [8, 0, {}], [n - 2, n - 4, {}], [22, 21, { direct: true }]] as const) {
        const steps = (to - from + n) % n;
        const plan = moves(from, to, steps, more);
        expect(plan.map((s) => s.tile), `${board} ${from} → ${to}`).toEqual(Array.from({ length: steps }, (_, i) => (from + i + 1) % n));
        expect(plan.every((s) => s.mode === 'walk')).toBe(true);
      }
      expect(moves(1, n - 2, -3).map((s) => s.tile)).toEqual([0, n - 1, n - 2]);
      expect(moves(9, 2, 0, { rewind: true })).toEqual([{ tile: 2, mode: 'hop' }]);
    }
  });

  it('Đưa đón sân bay: the piece waits while the board says whose shuttle takes it where', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    const events = [
      { type: 'shuttled', player: 'u1', host: 'u2', from: 4, to: 5 },
      { type: 'moved', player: 'u1', from: 4, to: 5, steps: 0, direct: true, portal: true },
    ];
    expect(planFromEvents(events, { u1: 4 }, 10).steps.u1.map((x) => x.mode)).toEqual(['pause', 'hop']);
    expect(playbackMs(events, D.config.animation)).toBe(D.config.animation.pullMs + D.config.animation.hopMs + D.config.animation.arriveMs);
    const after = structuredClone(s);
    after.players.find((p) => p.id === 'u1')!.position = 5;
    receive(after, events);
    later(50);
    expect(document.querySelector('.pull-banner')!.textContent).toContain(t.shuttle.body('Lan', 'bạn', D.board[5].name));
    later(PULL_MS + 3000);
    expect(document.querySelector('.pull-banner')).toBeNull();
    expect(formatEvent(events[0], { name })).toContain('Lan');
  });

  it('2D: the CSGT banner comes when the piece is caught, not while the dice fall', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    const after = structuredClone(s);
    Object.assign(after.players.find((p) => p.id === 'u2')!, { position: 10, inJail: true });
    receive(after, [
      { type: 'diceRolled', player: 'u2', dice: [2, 4], purpose: 'normal' },
      { type: 'moved', player: 'u2', from: 0, to: 6, steps: 6 },
      { type: 'jailed', player: 'u2' },
    ]);
    later(1000);
    expect(document.querySelector('.arrest')).toBeNull();
    later(1000);
    expect(document.querySelector('.arrest')!.textContent).toContain('Lan');
  });
});

describe('the CSGT banner', () => {
  it('still says who made the arrest when the next update comes while it shows', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    const after = structuredClone(s);
    Object.assign(after.players.find((p) => p.id === 'u3')!, { position: 10, inJail: true });
    receive(after, [{ type: 'skillUsed', skill: 'arrest', player: 'u2', target: 'u3' }, { type: 'jailed', player: 'u3' }]);
    later(20);
    receive(after);
    expect(document.querySelector('.arrest')!.textContent).toContain(t.arrest.byPolice('Lan', 'Minh'));
  });
});

describe('the skill banner', () => {
  const use = (skill: string, more = {}) => ({ type: 'skillUsed', player: 'u2', skill, ...more });

  it('says who did what to whom, and "bạn" to the one it is done to', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    receive(s, [use('block_rent', { target: 'u1' })]);
    expect(banner()!.textContent).toContain('Lan bóc phốt bạn');
    expect(banner()!.className).toContain('at-me');
    // Time to read it, and gone before the computers go on.
    later(2000);
    expect(banner()).not.toBeNull();
    later(D.config.animation.readMs - 2000);
    expect(banner()).toBeNull();
    receive(s, [use('block_rent', { target: 'u3' })]);
    expect(banner()!.textContent).toContain('Lan bóc phốt Minh');
    expect(banner()!.className).not.toContain('at-me');
  });

  it('every skill has words, or is shown in another way; a new one still gets a line', () => {
    const more = { target: 'u3', propertyId: 'P05', from: 'P03', to: 60, amount: 50, group: 'brown', side: 1, position: 5, raises: 1, cardId: 'EV01', luck: 2, stage: 0, die: 4, swept: ['u3'] };
    const skills = Object.values(D.characters).flatMap((c) => [c.skill, ...(c.extraSkill ? [c.extraSkill] : [])]);
    for (const skill of skills) {
      const type = skill.type as string;
      const said = announcements([use(type, type === 'rent_discount' ? { from: 120, to: 60 } : more)] as GameEvent[], 'u1', name);
      if (SHOWN_OTHERWISE.includes(type)) expect(said, type).toEqual([]);
      else {
        expect(SKILL_SAYS[type], type).toBeTypeOf('function');
        expect(said[0].title, type).toBe(`${skill.name}!`);
        expect(said[0].text, type).not.toMatch(/undefined|NaN|_/);
      }
    }
    expect(announcements([use('brand_new', { target: 'u1' })] as GameEvent[], 'u1', name)[0]).toMatchObject({ aimed: true });
  });

  it('a solar panel on my land is said to me', () => {
    vi.useFakeTimers();
    const s = start((x) => void (x.ownables.P05.owner = 'u1'));
    open(s);
    receive(s, [use('solar_panel', { propertyId: 'P05' })]);
    expect(banner()!.textContent).toContain(`${tileName('P05')} của bạn`);
    expect(banner()!.className).toContain('at-me');
  });

  it('PK trực tiếp: both throws, and who pays what', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    const pk = { type: 'pkRolled', player: 'u2', target: 'u1', mine: [6, 4], theirs: [2, 3], won: true, gift: 50, stake: 80 };
    receive(s, [use('pk_live', { target: 'u1' }), pk]);
    expect(banner()!.querySelectorAll('.die-face')).toHaveLength(4);
    expect(banner()!.textContent).toContain(`bạn thua, nộp ${money(80)}`);
    expect(formatEvent(pk, { name })).toContain('10 – 5');
    expect(formatEvent(use('pk_live', { target: 'u1' }), { name })).toBeNull();
  });

  it('one after the other, after the walk, and never together with another banner', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    const after = structuredClone(s);
    after.players.find((p) => p.id === 'u2')!.position = 6;
    receive(after, [use('travel', { position: 6 }), { type: 'moved', player: 'u2', from: 0, to: 6, steps: 6 }]);
    expect(banner()).toBeNull();
    later(2000);
    expect(banner()!.textContent).toContain(D.board[6].name);
    // Sốt đất breaks in: it makes way, and is said again afterwards.
    receive(after, [{ type: 'landRush', round: 20, factor: 2 }, use('flood', { side: 1 })]);
    expect(document.querySelector('.land-rush')).not.toBeNull();
    expect(banner()).toBeNull();
    later(4100);
    const texts: string[] = [];
    for (let i = 0; i < 60; i++) {
      expect(document.querySelectorAll('.arrest').length).toBeLessThanOrEqual(1);
      const text = banner()?.querySelector('.skill-words')?.textContent;
      if (text && text !== texts.at(-1)) texts.push(text);
      later(100);
    }
    expect(texts.at(-1)).toContain(sideName(1));
    expect(banner()).toBeNull();
  });

  it('lights up the tiles it is about', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    receive(s, [use('solar_panel', { propertyId: 'P05' })]);
    expect(document.querySelectorAll('.tile-flash')).toHaveLength(1);
    const at = (e: object) => announcements([use('x', e)] as GameEvent[], null, name)[0].tiles;
    expect(at({ group: 'brown' })).toEqual(D.groups.brown.properties.map((id) => D.ownables[id].position));
    expect(at({ from: 'P01', propertyId: 'P03' })).toEqual([D.ownables.P01.position, D.ownables.P03.position]);
    expect(at({ side: 0 })).toHaveLength(D.board.length / 4);
    expect(at({ from: 120, to: 60 })).toEqual([]);
  });

  it('the two last-second rescues are announced with the drum', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    receive(s, [{ type: 'bailout', player: 'u2', amount: 70 }]);
    expect(banner()!.textContent).toContain(money(70));
    expect(heard.map((x) => x.name)).toEqual(['drum']);
    const revived = announcements([{ type: 'revived', player: 'u1', amount: 300 }], 'u1', name)[0];
    expect(revived).toMatchObject({ sound: 'drum', title: t.rescue.revivedTitle });
    expect(revived.text).toContain('chủ nợ không nhận được gì');
  });

  it('computer players wait until it has been read', () => {
    const A = D.config.animation;
    expect(SERVER_SHOWN_OTHERWISE).toEqual(SHOWN_OTHERWISE);
    expect(playbackMs([use('block_rent', { target: 'u1' })], A)).toBe(A.readMs);
    expect(playbackMs([use('travel'), { type: 'moved', player: 'u2', from: 0, to: 2, steps: 2 }], A)).toBe(2 * A.stepMs + A.readMs);
    expect(playbackMs([use('flash_sale')], A)).toBe(A.readMs); // no banner, but a scene on its tile
  });
});

describe('land changing hands', () => {
  it('Mua đứt and Bắt đáy have the pop-up and the sound of a purchase, and say whose land it was', () => {
    vi.useFakeTimers();
    const buyout = { type: 'skillUsed', skill: 'buyout', player: 'u2', propertyId: 'P05', from: 'u1', amount: 150 };
    const cheap = { type: 'mortgageBought', player: 'u2', propertyId: 'P03', from: 'u1', price: 40, skill: true };
    expect(momentsFrom([buyout, cheap]).map((m) => [m.kind, m.player, m.propertyId, m.price, m.from])).toEqual([
      ['buy', 'u2', 'P05', 150, 'u1'],
      ['buy', 'u2', 'P03', 40, 'u1'],
    ]);
    expect(soundsFor([buyout], null)).toEqual(['ting']);
    const s = start((x) => void (x.ownables.P05.owner = 'u2'));
    open(s);
    receive(s, [buyout]);
    expect(document.querySelector('.celebration')!.textContent).toContain(t.celebrate.takenOver('Lan', tileName('P05'), 'bạn'));
    expect(banner()).toBeNull();
  });
});

describe('signs for what is in force', () => {
  const skill = (character: string, activator: string, effect: object, uid: number) =>
    ({ uid, source: { kind: 'skill', character }, activator, effect, exempt: [] }) as unknown as GameState['activeEffects'][number];
  const tile = (id: string) => document.querySelector<HTMLElement>(`[data-pos="${D.ownables[id].position}"]`)!;
  const card = (s: GameState, id: string) => {
    const ui = render(<TileDetail pos={D.ownables[id].position} state={publicView(s)} room={room()} onClose={() => undefined} />);
    const text = screen.getByRole('dialog').textContent!;
    ui.unmount();
    return text;
  };

  it('Bóc phốt, Tung tin quy hoạch, Tăng giá phòng: on the tiles they change, and a line on the card', () => {
    const [a, b] = D.groups.brown.properties;
    const s = start((x) => {
      x.ownables[a].owner = 'u1';
      x.ownables.P05.owner = 'u3';
      x.players.find((p) => p.id === 'u1')!.rentBoosts = { [a]: 2 };
      x.activeEffects.push(
        skill('C05', 'u2', { type: 'rent_multiplier', groups: ['brown'], multiplier: 2 }, 91),
        skill('C04', 'u2', { type: 'block_rent', target: 'u3' }, 92),
        skill('C04', 'u2', { type: 'close_tile', propertyId: 'P08' }, 93),
      );
    });
    open(s);
    expect(within(tile(a)).getByTitle(t.tile.rentSign(2))).toBeTruthy();
    expect(within(tile(a)).getByTitle(t.tile.raisedSign(2))).toBeTruthy();
    expect(within(tile('P05')).getByTitle(t.tile.blockedSign)).toBeTruthy();
    expect(within(tile('P08')).getByTitle(t.tile.closedSign)).toBeTruthy();
    // Land nobody owns earns nothing anyway.
    expect(tile(b).querySelector('.tile-signs')).toBeNull();
    cleanup();
    expect(card(s, a)).toContain(t.tile.inForce.rent(1));
    expect(card(s, 'P05')).toContain(t.tile.inForce.blocked(0));
    expect(card(s, 'P08')).toContain(t.tile.inForce.closed(0));
  });

  it('a card that exempts the owner, and mortgaged land, get no sign', () => {
    const [a, b] = D.groups.brown.properties;
    const s = start((x) => {
      x.ownables[a].owner = 'u1';
      Object.assign(x.ownables[b], { owner: 'u2', mortgaged: true });
      x.activeEffects.push({ ...skill('C05', 'u3', { type: 'rent_multiplier', groups: ['brown'], multiplier: 2 }, 91), exempt: ['u1'] });
    });
    open(s);
    for (const id of [a, b]) expect(tile(id).querySelector('.tile-signs'), id).toBeNull();
  });

  it('Dâng nước: land that earns more does not look like land that earns less; a team is named as a team', () => {
    const s = start((x) => {
      x.ownables.P01.owner = 'u3';
      x.ownables.P02.owner = 'u1';
      x.activeEffects.push(skill('C26', 'u3', { type: 'flood', side: 0, rate: 0.5, ownBonus: 0.5 }, 91));
    });
    open(s);
    expect(within(tile('P01')).getByTitle(t.tile.rentSign(1.5))).toBeTruthy();
    expect(within(tile('P02')).getByTitle(t.tile.rentSign(0.5))).toBeTruthy();
    expect(card(s, 'P01')).toContain(t.tile.inForce.rent(0.5));
    expect(card(s, 'P02')).toContain(t.tile.inForce.rent(-0.5));
    setTableKind({ teams: true });
    expect(t.board.flood('x', 0.5, 0.5, 'Minh')).toContain('đội Minh');
  });
});

describe('money labels', () => {
  it('two players on one tile: one label above the other, still in place when the first one goes', () => {
    vi.useFakeTimers();
    const s = start();
    open(s);
    const paid = (from: GameState, a: number, b: number) => {
      const next = structuredClone(from);
      next.players[0].cash += a;
      next.players[1].cash += b;
      return next;
    };
    receive(paid(s, -50, 50));
    later(20);
    const spots = () => [...document.querySelectorAll<HTMLElement>('.money-float')].map((x) => x.style.translate);
    const both = spots();
    expect(both).toHaveLength(2);
    expect(new Set(both).size).toBe(2);
    later(1000);
    receive(paid(s, -50, 80));
    later(20);
    const three = spots();
    expect(new Set(three).size).toBe(3);
    later(1700);
    expect(spots()).toEqual([three[2]]);
  });

  it('labels that do not fit above a tile go below it', () => {
    const board = { left: 0, top: 0, width: 600, height: 600 };
    const top = { left: 200, top: 2, width: 40, height: 60 };
    const spot = (tile: typeof top, slot: number) => {
      const p = labelSpot(tile, board, slot);
      return { top: p.top, y: parseFloat(p.translate.split(' ')[1]) };
    };
    expect(spot(top, 1)).toEqual({ top: 62, y: 106 });
    const upper = { ...top, top: 70 };
    expect(spot(upper, 0)).toEqual({ top: 70, y: -100 });
    expect(spot(upper, 1)).toEqual({ top: 130, y: 0 });
  });

  it('no cash moves without a reason, in whole games on every board', { timeout: 60_000 }, () => {
    const missing: string[] = [];
    let changes = 0;
    const ids = Object.keys(D.characters);
    for (let g = 0; g < 12; g++) {
      const n = 4 + (g % 3);
      const board = (['standard', 'large', 'extended'] as const)[g % 3];
      const players = Array.from({ length: n }, (_, i) => ({ id: `u${i + 1}`, character: ids[(g * 7 + i * 5) % ids.length] }));
      const s = createGame({ players, seed: 100 + g, config: { board } } as Parameters<typeof createGame>[0]).state;
      setBoard(s.config.board);
      for (let i = 0; i < 700 && s.status === 'playing'; i++) {
        const before = s.players.map((p) => p.cash);
        const { events } = applyActionInPlace(s, botAction(s)!);
        for (const [k, p] of s.players.entries()) {
          const delta = p.cash - before[k];
          if (!delta) continue;
          changes++;
          if (!moneyReason(events, p.id)) missing.push(`${p.id} ${delta}: ${events.map((e) => `${e.type}${e.skill ? `/${e.skill}` : ''}`).join(' ')}`);
        }
      }
    }
    expect(changes).toBeGreaterThan(1000);
    expect(missing.slice(0, 15)).toEqual([]);
  });

  const teams = () => {
    const { state } = createGame({ players: ['C14', 'C04', 'C26', 'C01'].map((character, i) => ({ id: `u${i + 1}`, character, team: i % 2 })), seed: 5 });
    setBoard(state.config.board);
    return state;
  };
  const moved = (s: GameState, by: Record<number, number>): GameState => {
    const after = structuredClone(s);
    for (const p of after.players) p.cash += by[p.team!] ?? 0;
    return after;
  };
  const wallets = (s: GameState) => Object.fromEntries(s.players.map((p) => [p.id, p.cash]));

  it('a team has one wallet: one label for one payment, in the name and colour of the team', () => {
    vi.useFakeTimers();
    const s = teams();
    open(s);
    // u3 buys: the label is at his piece, not at his teammate's who sits first.
    receive(moved(s, { 0: -60 }), [{ type: 'purchased', player: 'u3', propertyId: 'P01', price: 60 }]);
    later(50);
    const labels = [...document.querySelectorAll<HTMLElement>('.money-float')];
    expect(labels.map((x) => x.querySelector('span')!.textContent)).toEqual([`${teamName(0)} · ${t.money.bought(tileName('P01'))}`]);
    expect(labels[0].textContent).toContain(money(60));
    const colour = document.createElement('i');
    colour.style.borderColor = TEAM_COLORS[0];
    expect(labels[0].style.borderColor).toBe(colour.style.borderColor);
    expect(store.get().money).toMatchObject([{ player: 'u3', team: 0, delta: -60 }]);
  });

  it('teams: rent is one label for each side; a member who is out does not hide what the others paid', () => {
    const s = teams();
    const rent = [{ type: 'payment', from: 'u3', to: { kind: 'player', id: 'u2' }, amount: 40, kind: 'rent', reason: 'P01' }] as GameEvent[];
    const why = t.money.rent(tileName('P01'));
    expect(cashChanges(wallets(s), publicView(moved(s, { 0: -40, 1: 40 })), rent)).toEqual([
      { player: 'u3', team: 0, delta: -40, reason: why },
      { player: 'u2', team: 1, delta: 40, reason: why },
    ]);
    const out = moved(s, { 0: -40 });
    Object.assign(out.players[0], { bankrupt: true, cash: 0 });
    expect(cashChanges(wallets(s), publicView(out), rent)).toEqual([{ player: 'u3', team: 0, delta: -40, reason: why }]);
    // Money between teammates stays in the wallet.
    expect(cashChanges(wallets(s), publicView(s), rent)).toEqual([]);
  });

  it('without teams everybody has a label of his own', () => {
    const s = start();
    const after = structuredClone(s);
    after.players[0].cash -= 40;
    after.players[1].cash += 40;
    expect(cashChanges(wallets(s), publicView(after), [])).toEqual([{ player: 'u1', delta: -40, reason: '' }, { player: 'u2', delta: 40, reason: '' }]);
  });

  it('PK trực tiếp: the winner is not told he lost', () => {
    const pay = [{ type: 'payment', from: 'u2', to: { kind: 'player', id: 'u1' }, amount: 80, kind: 'other', reason: 'pk' }] as GameEvent[];
    expect([moneyReason(pay, 'u1'), moneyReason(pay, 'u2')]).toEqual([t.money.pkWon, 'Thua PK']);
  });

  it('forced loans, Mua đứt, học bổng and turning time back name themselves', () => {
    const why = (e: object, p: string) => moneyReason([e as GameEvent], p);
    const loan = { type: 'loan', player: 'u1', lender: 'u2', amount: 150, owed: 240, forced: true };
    expect([why(loan, 'u1'), why(loan, 'u2')]).toEqual([t.money.borrowed, t.money.lent]);
    const buyout = { type: 'skillUsed', skill: 'buyout', player: 'u1', from: 'u2', propertyId: 'P05', amount: 150 };
    expect([why(buyout, 'u1'), why(buyout, 'u2')]).toEqual([t.money.bought(tileName('P05')), t.money.boughtOut(tileName('P05'))]);
    expect(why({ type: 'skillUsed', skill: 'scholarship', player: 'u1', amount: 80 }, 'u1')).toBe(t.money.scholarship);
    expect(why({ type: 'skillUsed', skill: 'rewind', player: 'u1' }, 'u2')).toBe(t.money.rewind);
    expect(why({ type: 'revived', player: 'u1', amount: 80 }, 'u1')).toBe(t.money.revived);
    expect(why({ type: 'bailout', player: 'u1', amount: 80 }, 'u1')).toBe(t.money.bailout);
  });
});

describe('dice and sounds', () => {
  it('two dice thrown again after Bay nhanh: the third one still counts', () => {
    vi.useFakeTimers();
    const r = room();
    const s = start();
    store.set({ room: r });
    receive(s);
    render(<DiceResult room={r} />);
    const roll = { type: 'diceRolled', player: 'u2', dice: [6, 1], extra: 6, purpose: 'reroll' };
    receive(s, [roll]);
    later(10);
    expect(document.querySelector('.dice-result')!.textContent).toBe(t.diceResult('Lan', [6, 1, 6], 13));
    expect(formatEvent(roll, { name })).toContain('6 + 1 + 6');
  });

  it('the salary bell waits for the piece; the dice are heard at once', () => {
    vi.useFakeTimers();
    const s = start();
    const r = room();
    store.set({ room: r });
    receive(s);
    const Ears = () => (useGameSounds('u1'), null);
    render(
      <>
        <Ears />
        <Table r={r} />
      </>,
    );
    const at = Date.now();
    const after = structuredClone(s);
    after.players.find((p) => p.id === 'u2')!.position = 2;
    receive(after, [
      { type: 'diceRolled', player: 'u2', dice: [2, 4], purpose: 'normal' },
      { type: 'moved', player: 'u2', from: D.board.length - 4, to: 2, steps: 6 },
      { type: 'salary', player: 'u2', amount: 200 },
    ]);
    const lands = store.get().animUntil - at;
    expect(lands).toBeGreaterThan(1000);
    later(4000);
    expect(heard.map((x) => x.name)).toEqual(['dice', 'bell']);
    expect(heard[0].at - at).toBe(0);
    expect(heard[1].at - at).toBeGreaterThanOrEqual(lands);
    // No dice: a card is heard as it is turned over, although it then moves the piece.
    heard.length = 0;
    const turned = Date.now();
    receive(s, [{ type: 'cardDrawn', player: 'u2', cardId: 'CH01' }, { type: 'moved', player: 'u2', from: 2, to: 9, steps: 7 }]);
    later(4000);
    expect(heard[0]).toEqual({ name: 'flip', at: turned });
  });
});

describe('the log', () => {
  const say = (e: object) => formatEvent(e as GameEvent, { name });
  const used = (skill: string, more: object) => say({ type: 'skillUsed', player: 'u1', skill, ...more });

  it('Bóc phốt, Tung tin quy hoạch, Ăn vạ, Giải hạn say whom, what and how much', () => {
    expect(used('block_rent', { target: 'u2' })).toContain('bóc phốt Lan');
    expect(used('rent_multiplier', { group: 'brown' })).toContain(D.groups.brown.name);
    expect(used('rent_discount', { from: 300, to: 150 })).toBe('Đức ăn vạ: tiền thuê 300 còn 150 tỷ');
    expect(used('cancel_event_for_self', { cardId: 'EV01' })).toContain(D.cards.EV01.name);
  });

  it('one line for Tự tay xây and for Flash sale', () => {
    const lines = (...events: object[]) => events.map(say).filter(Boolean);
    expect(lines({ type: 'skillUsed', player: 'u1', skill: 'free_build', propertyId: 'P05' }, { type: 'built', player: 'u1', propertyId: 'P05', free: true })).toHaveLength(1);
    expect(
      lines(
        { type: 'skillUsed', player: 'u1', skill: 'flash_sale', propertyId: 'P05', amount: 90 },
        { type: 'purchased', player: 'u1', propertyId: 'P05', price: 90, flash: true },
      ),
    ).toEqual([expect.stringContaining('Flash sale')]);
  });

  it('5.5% is not told as 6%', () => {
    expect([pct(0.055), pct(0.5), pct(0.1), pct(0.07 * 1)]).toEqual(['5,5%', '50%', '10%', '7%']);
  });
});
