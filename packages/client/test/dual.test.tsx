/** Song nhân vật on screen: switched on in the lobby, two rounds of picks, two skills in play. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { applyAction, characterFor, createGame, publicView, type GameEvent, type GameState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { charName, charNames, describeCharacter, formatEvent, money, pct, t } from '../src/i18n/vi';
import { TileDetail } from '../src/components/TileDetail';
import { D, setTableKind } from '../src/lib/gameData';
import { nextTip, TIP_IDS } from '../src/lib/tutorial';
import { setViewMode } from '../src/lib/viewPref';
import type { RoomView } from '../src/net/protocol';
import { initialState, receiveGame, store } from '../src/store';

const sent: { type: string; payload?: unknown }[] = [];
vi.mock('../src/net/connection', async (original) => ({
  ...(await original<typeof import('../src/net/connection')>()),
  send: (type: string, payload?: unknown) => void sent.push({ type, payload }),
  act: (action: unknown) => void sent.push({ type: 'action', payload: { action } }),
  reconnect: async () => false,
}));

const MAX = D.config.room.dualMaxPlayers;
const room = (n: number, patch: Partial<RoomView> = {}): RoomView => ({
  code: 'ABC234', phase: 'playing', you: 'u1', spectators: 0, picking: null,
  settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 8, allowSpectators: true, teams: 0, draft: 'pick', dual: true },
  seats: Array.from({ length: n }, (_, i) => ({ id: `u${i + 1}`, name: `Tên ${i + 1}`, host: i === 0, ready: true, character: null, second: null, connected: true, control: 'human' as const, botReason: null, team: null })),
  ...patch,
});

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  act(() => store.set(initialState));
  store.reset();
  setTableKind({});
  localStorage.clear();
  sent.length = 0;
});

describe('lobby', () => {
  const open = (n: number, settings: Partial<RoomView['settings']> = {}) => {
    const r = room(n, { phase: 'lobby' });
    store.set({ conn: 'connected', room: { ...r, settings: { ...r.settings, ...settings } } });
    render(<App />);
  };

  it('the host switches it on; it says what it does, and when the table is too big for it', () => {
    open(2, { dual: false });
    fireEvent.click(screen.getByLabelText(t.lobby.dual(MAX)));
    expect(sent).toContainEqual({ type: 'setConfig', payload: { dual: true } });
    expect(screen.queryByText(t.lobby.dualHint)).toBeNull();
    cleanup();
    open(MAX);
    expect(screen.getByText(t.lobby.dualHint)).toBeTruthy();
    cleanup();
    open(MAX + 1);
    expect(screen.getByText(t.lobby.dualTooMany(MAX + 1))).toBeTruthy();
  });

  it('is not offered in a game without characters', () => {
    open(2, { characters: false });
    expect(screen.queryByLabelText(t.lobby.dual(MAX))).toBeNull();
  });
});

describe('picking', () => {
  const pick = (index: number, mine: [string | null, string | null], theirs: [string | null, string | null]) => {
    const order = ['u2', 'u1', 'u1', 'u2'];
    const r = room(2, { phase: 'picking', picking: { order, index, current: order[index], available: Object.keys(D.characters).filter((id) => ![...mine, ...theirs].includes(id)), clock: null } });
    [r.seats[0].character, r.seats[0].second] = mine;
    [r.seats[1].character, r.seats[1].second] = theirs;
    store.set({ conn: 'connected', room: r });
    render(<App />);
  };
  const now = () => [...document.querySelectorAll('.pick-order > span')].map((x) => x.classList.contains('pick-now'));

  it('says which of the two is being picked, next to the first one', () => {
    pick(1, [null, null], ['C05', null]);
    expect(screen.getByText(t.pick.yourFirst)).toBeTruthy();
    expect(now()).toEqual([false, true, false, false]);
    cleanup();
    pick(2, ['C10', null], ['C05', null]);
    expect(screen.getByText(t.pick.yourSecond(charName('C10')))).toBeTruthy();
    expect(now()).toEqual([false, false, true, false]);
    fireEvent.click(screen.getByText(charName('C13')));
    fireEvent.click(screen.getByText(t.pick.choose(charName('C13'))));
    expect(sent).toContainEqual({ type: 'pick', payload: { character: 'C13' } });
  });

  it('on a phone the sheet of my first pick makes way for the grid when I pick again; taken ones can still be read', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    try {
      pick(1, [null, null], ['C05', null]);
      fireEvent.click(screen.getByText(charName('C10')));
      expect(screen.getByLabelText(charName('C10'), { selector: '.pick-detail' })).toBeTruthy();
      const r = store.get().room!;
      act(() => store.set({ room: { ...r, seats: [{ ...r.seats[0], character: 'C10' }, r.seats[1]], picking: { ...r.picking!, index: 2 } } }));
      expect(document.querySelector('.pick-detail')).toBeNull();
      fireEvent.click(screen.getByText(charName('C05')));
      expect(screen.getByLabelText(charName('C05'), { selector: '.pick-detail' })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('a second character is taken too, and each place in the order shows its own pick', () => {
    pick(3, ['C10', 'C13'], ['C05', null]);
    expect(screen.getByText(t.pick.waiting('Tên 2'))).toBeTruthy();
    const card = screen.getAllByText(charName('C13')).map((x) => x.closest('.pick-card')).find(Boolean)!;
    expect(card.className).toContain('taken');
    const order = [...document.querySelectorAll('.pick-order > span')].map((x) => x.textContent);
    expect(order).toEqual([`Tên 2 (${charName('C05')})`, ` → Tên 1 (${charName('C10')})`, ` → Tên 1 (${charName('C13')})`, ' → Tên 2']);
  });
});

describe('in the game', () => {
  const game = (mutate?: (s: GameState) => void) => {
    const { state } = createGame({
      players: [{ id: 'u1', character: 'C07', second: 'C33' }, { id: 'u2', character: 'C05', second: 'C10' }],
      seed: 3,
    });
    mutate?.(state);
    return state;
  };
  const show = (s: GameState, events: GameEvent[] = []) => {
    store.set({ room: room(2), conn: 'connected' });
    act(() => receiveGame({ state: publicView(s), events, clock: null }));
    render(<App />);
  };
  const skills = () => [...document.querySelectorAll('.skill')].map((x) => x.textContent ?? '');

  it('a button for each skill, each sending its own', () => {
    show(game((s) => void (s.fund = 500)));
    expect(skills()).toHaveLength(2);
    fireEvent.click(screen.getByText(new RegExp(`${t.act.skills}: ${D.characters.C07.skill.name}`)));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'useSkill', skill: 'scholarship' } } });
    fireEvent.click(screen.getByText(new RegExp(`${t.act.skills}: .*${D.characters.C33.skill.name}`)));
    fireEvent.click(document.querySelector('.tile[data-pos="3"]')!);
    fireEvent.click(document.querySelector('.tile[data-pos="3"]')!);
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'useSkill', skill: 'move_stall', position: 3 } } });
  });

  it('a used skill says when it is back while the other one is still there', () => {
    show(game((s) => Object.assign(s.players[0].second!, { skillUsed: true, skillCooldown: 4 })));
    expect(skills()).toHaveLength(1);
    expect(screen.getByText(t.act.skillCooldown(D.characters.C33.skill.name, 4))).toBeTruthy();
  });

  it('the player list and the character sheet show both, each with its own skill status', () => {
    show(game((s) => Object.assign(s.players[0].second!, { skillUsed: true, skillCooldown: 4 })));
    const mine = [...document.querySelectorAll('.player')].find((x) => x.textContent?.includes('Tên 1'))!;
    expect(mine.textContent).toContain(`${charName('C07')} + ${charName('C33')}`);
    expect(mine.querySelector('.token-second')).toBeTruthy();
    fireEvent.click(screen.getByText(t.characters.button));
    const cards = [...document.querySelectorAll('.char-list')][0].querySelectorAll('.char-card');
    expect([...cards].map((c) => c.querySelector('h3')!.textContent)).toEqual(
      [['C07', 1], ['C33', 1], ['C05', 2], ['C10', 2]].map(([id, n]) => `${charName(id as string)} · Tên ${n}`),
    );
    expect(cards[0].textContent).toContain(t.characters.ready);
    expect(cards[1].textContent).toContain(t.characters.cooldown(4));
  });

  it('the log names the skill that was used or is back, whoever’s it is', () => {
    const who = { name: () => 'An' };
    expect(formatEvent({ type: 'skillReady', player: 'u1', skill: 'move_stall' }, who)).toBe('An hồi kỹ năng Dọn hàng');
    expect(formatEvent({ type: 'skillUsed', player: 'u1', skill: 'overtime' }, who)).toBe('An tăng ca: lượt này đi hai lần');
  });

  it('the tip introduces both characters', () => {
    const s = game((g) => void (g.turn.phase = 'end'));
    const ctx = { state: publicView(s), self: s.players[0], myTurn: true, events: [], name: String };
    const tip = nextTip(ctx, 'game', new Set(TIP_IDS.filter((id) => id !== 'skill')))!;
    expect(tip.tip.id).toBe('skill');
    const text = t.tutorial.tips.skill(tip.params);
    expect(text.title).toContain(charNames(['C07', 'C33']));
    expect(text.body[0]).toContain(`${D.characters.C07.skill.name}, ${D.characters.C33.skill.name}`);
  });

  it('numbers of its own are announced on the character', () => {
    // Rules of its own, not just its own starting cash (most have that).
    const rules = (id: string) => D.characters[id].byMode?.find((m) => m.dual && (m.passives || m.drawbacks || m.skill));
    const id = Object.keys(D.characters).find(rules)!;
    const n = rules(id)!.players![0];
    setTableKind({ dual: true });
    expect(describeCharacter(id, n).tableNote).toContain('Song nhân vật');
    setTableKind({});
    expect(describeCharacter(id, n).tableNote ?? '').not.toContain('Song nhân vật');
  });
});

describe('Chủ trọ + Đại Ái Tiên Tôn', () => {
  /** Mine: Chủ trọ and Đại Ái Tiên Tôn; theirs: Thiếu gia Vin and Ninja Lead. */
  const game = () =>
    createGame({ players: [{ id: 'u1', character: 'C14', second: 'C20' }, { id: 'u2', character: 'C01', second: 'C02' }], seed: 3 }).state;

  it('landing on a rent: the rewind is offered right there, before paying', () => {
    let s = game();
    Object.assign(s.ownables.P02, { owner: 'u2', level: 3 });
    // Their turn first, so mine starts with these houses already standing.
    s.turn.current = 1;
    s.turn.phase = 'end';
    s = applyAction(s, { type: 'endTurn', player: 'u2' }).state;
    s.riggedDice = [1, 2];
    const r = applyAction(s, { type: 'roll', player: 'u1' });
    expect(r.state.players[0].position).toBe(D.ownables.P02.position);
    store.set({ room: room(2), conn: 'connected' });
    act(() => receiveGame({ state: publicView(r.state), events: r.events, clock: null }));
    act(() => store.set({ animUntil: 0 }));
    render(<App />);
    fireEvent.click(screen.getByText(t.act.rewindUse(D.characters.C20.skill.name)));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'useSkill', skill: 'rewind' } } });
  });

  it('the tile shows the rents as raised by Chủ trọ: his groups, and Tăng giá phòng except on a hotel', () => {
    setTableKind({ dual: true });
    const s = game();
    Object.assign(s.ownables.P01, { owner: 'u1' });
    s.players[0].rentBoosts = { P01: 1 };
    const me = characterFor(D, 'C14', 2, { dual: true });
    const bonus = 1 + (me.passives.find((x) => x.type === 'rent_bonus_groups')!.rate as number);
    const room1 = bonus * (1 + (me.skill.rate as number));
    expect(D.ownables.P01.group).toBe('brown');
    render(<TileDetail pos={D.ownables.P01.position} state={publicView(s)} room={room(2)} onClose={() => undefined} />);
    const rent = D.ownables.P01.rent!;
    expect(screen.getByText(money(Math.ceil(rent.base * room1 - 1e-9)))).toBeTruthy();
    expect(screen.getByText(money(Math.ceil(rent.h1 * room1 - 1e-9)))).toBeTruthy();
    expect(screen.getByText(money(Math.ceil(rent.hotel * bonus - 1e-9)))).toBeTruthy();
    expect(document.querySelector('.tile-rush')!.textContent).toContain(t.tile.ownerBoostRooms(pct(room1 - 1)));
  });
});
