import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { applyAction, createGame, defaultData, publicView, salaryOf, taxOf, type GameState } from '@hanoi-monopoly/engine';
import { App } from '../src/App';
import { charName, money, t } from '../src/i18n/vi';
import { D } from '../src/lib/gameData';
import type { RoomView } from '../src/net/protocol';
import { receiveGame, store } from '../src/store';

const sent: { type: string; payload: unknown }[] = [];
vi.mock('../src/net/connection', () => ({
  send: (type: string, payload: unknown) => sent.push({ type, payload }),
  act: (action: unknown) => sent.push({ type: 'action', payload: { action } }),
  reconnect: async () => false,
  firstVisit: () => false,
  playFirstGame: async () => undefined,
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

afterEach(() => {
  cleanup();
  store.reset();
  sent.length = 0;
});

const seats = (n: number, you = 'u1'): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: {
    board: 'auto',
    characters: true,
    scholarshipFund: true,
    buildingLimit: true,
    maxPlayers: 6,
    allowSpectators: true,
    teams: 0,
    draft: 'pick',
  },
  you,
  seats: Array.from({ length: n }, (_, i) => ({
    id: `u${i + 1}`,
    name: `Người ${i + 1}`,
    host: i === 0,
    ready: true,
    character: null,
    connected: true,
    control: 'human',
    botReason: null,
    team: null,
  })),
  spectators: 0,
  picking: null,
});

function playing(mutate?: (s: GameState) => void) {
  const { state } = createGame({ players: [{ id: 'u1', character: 'C08' }, { id: 'u2', character: 'C05' }], seed: 3 });
  mutate?.(state);
  store.set({ room: seats(2), conn: 'connected' });
  receiveGame({ state: publicView(state), events: [], clock: { kind: 'roll', deadline: Date.now() + 15000 } });
  return state;
}

describe('screens', () => {
  it('S1 home when not in a room', () => {
    render(<App />);
    expect(screen.getByText(t.home.create)).toBeTruthy();
  });

  it('S2 lobby: host sees settings and start', () => {
    store.set({ room: { ...seats(2), phase: 'lobby' } });
    render(<App />);
    expect(screen.getByText(t.lobby.start)).toBeTruthy();
    fireEvent.click(screen.getByText(t.lobby.start));
    expect(sent).toContainEqual({ type: 'start', payload: undefined });
  });

  it('S3 pick: every character at a glance, each with a line of its own; one is read and picked', () => {
    const r = seats(2);
    r.seats[1].character = 'C03';
    store.set({ room: { ...r, phase: 'picking', picking: { order: ['u2', 'u1'], current: 'u1', available: ['C01', 'C02'], clock: null } } });
    render(<App />);
    const cards = document.querySelectorAll('.pick-card');
    const ids = Object.keys(defaultData.characters);
    expect(cards).toHaveLength(ids.length);
    for (const id of ids) expect(t.pick.taglines[id], id).toBeTruthy();
    expect(new Set(ids.map((id) => t.pick.taglines[id])).size).toBe(ids.length);
    fireEvent.click(screen.getByText(charName('C02')));
    fireEvent.click(screen.getByText(t.pick.choose(charName('C02'))));
    expect(sent).toContainEqual({ type: 'pick', payload: { character: 'C02' } });
    // Taken: says by whom, cannot be picked.
    fireEvent.click(screen.getAllByText(charName('C03')).at(-1)!);
    expect(screen.getAllByText(t.pick.taken('Người 2'))).toHaveLength(2);
    expect(document.querySelector('.pick-choose button')).toBeNull();
  });

  it('S3 pick: moving the mouse over the others on the way to the button does not change who gets picked', () => {
    store.set({ room: { ...seats(2), phase: 'picking', picking: { order: ['u2', 'u1'], current: 'u1', available: ['C01', 'C02', 'C05'], clock: null } } });
    render(<App />);
    fireEvent.click(screen.getByText(charName('C02')));
    const other = screen.getByText(charName('C05')).closest('.pick-card')!;
    fireEvent.mouseEnter(other);
    fireEvent.mouseOver(other);
    fireEvent.click(document.querySelector('.pick-choose button')!);
    expect(sent).toContainEqual({ type: 'pick', payload: { character: 'C02' } });
  });

  it('S3 pick on a phone: the grid first; a tap opens the details over it, × closes them', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('900px'), addEventListener: () => undefined, removeEventListener: () => undefined }));
    store.set({ room: { ...seats(2), phase: 'picking', picking: { order: ['u2', 'u1'], current: 'u2', available: ['C01', 'C02'], clock: null } } });
    render(<App />);
    expect(document.querySelector('.pick-detail')).toBeNull();
    fireEvent.click(screen.getByText(charName('C02')));
    const button = screen.getByText(t.pick.choose(charName('C02'))) as HTMLButtonElement;
    expect(button.disabled).toBe(true); // Người 2 is choosing
    fireEvent.click(screen.getByLabelText(t.tile.close));
    expect(document.querySelector('.pick-detail')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('S3 pick: the player on the clock can pick at random; Bốc thăm hides the choose buttons', () => {
    const picking = { order: ['u2', 'u1'], current: 'u1', available: ['C01', 'C02'], clock: null };
    store.set({ room: { ...seats(2), phase: 'picking', picking } });
    render(<App />);
    fireEvent.click(screen.getByText(new RegExp(t.pick.random)));
    expect(sent).toContainEqual({ type: 'pick', payload: { random: true } });
    cleanup();
    const draw = seats(2);
    store.set({ room: { ...draw, settings: { ...draw.settings, draft: 'random' }, phase: 'picking', picking } });
    render(<App />);
    expect(screen.queryByText(new RegExp(t.pick.random))).toBeNull();
    expect(screen.getByText(t.pick.drawing('Người 1'))).toBeTruthy();
    expect(document.querySelector<HTMLButtonElement>('.pick-choose button')!.disabled).toBe(true);
  });

  it('S2 lobby with teams: seats listed per team, join another team, host shuffles; uneven teams block start', () => {
    const r = seats(4);
    r.seats.forEach((x, i) => (x.team = i < 3 ? 0 : 1));
    store.set({ room: { ...r, settings: { ...r.settings, teams: 2 }, phase: 'lobby' } });
    render(<App />);
    expect(screen.getAllByText(t.teams.names[0]).length).toBeGreaterThan(0);
    expect(screen.getByText(t.lobby.unevenTeams)).toBeTruthy();
    expect((screen.getByText(t.lobby.start) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByText(t.lobby.joinTeam));
    expect(sent).toContainEqual({ type: 'setTeam', payload: { team: 1 } });
    fireEvent.click(screen.getByText(new RegExp(t.lobby.shuffleTeams)));
    expect(sent).toContainEqual({ type: 'shuffleTeams', payload: undefined });
  });

  it('S4 board: 40 tiles, roll button on my turn sends roll', () => {
    playing();
    render(<App />);
    expect(document.querySelectorAll('.tile')).toHaveLength(40);
    fireEvent.click(screen.getByText(t.act.roll));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'roll' } } });
  });

  it('S5 tile detail opens on click', () => {
    playing();
    render(<App />);
    fireEvent.click(screen.getByTitle('Hồ Gươm'));
    expect(screen.getByRole('dialog', { name: 'Hồ Gươm' })).toBeTruthy();
    // The hotel rent row of the tile itself (from the board data).
    expect(screen.getAllByText(money(D.ownables.P22.rent!.hotel)).length).toBeGreaterThan(0);
  });

  it('S5 every tile that cannot be bought says what happens there, in the player’s own numbers', () => {
    playing((s) => {
      s.players[0].character = 'C01';
      s.players[1].character = 'C02';
      s.fund = 345;
    });
    render(<App />);
    const read = (ref: string) => {
      const tile = D.board.find((x) => x.ref === ref)!;
      fireEvent.click(screen.getAllByTitle(tile.name)[0]);
      const text = screen.getByRole('dialog', { name: tile.name }).textContent!.replace(tile.name, '');
      fireEvent.click(screen.getByLabelText(t.tile.close));
      return text;
    };
    const s = store.get().game!.state;
    expect(read('GO')).toContain(t.tile.go(money(salaryOf(s, 'u1'))));
    expect(read('TAX1')).toContain(t.tile.tax(money(taxOf(s, 'u1', 'TAX1')), true));
    expect(read('CH')).toContain(t.tile.card('Cơ hội'));
    expect(read('EV')).toContain(t.tile.card('Hanoi Event'));
    expect(read('PARK')).toContain(t.tile.park(money(345)));
    expect(read('JAIL')).toContain(money(D.economy.jailFine));
    expect(read('GOTOJAIL')).toContain(D.board.find((x) => x.ref === 'JAIL')!.name);
    for (const x of D.board.filter((y) => !D.ownables[y.ref])) expect(read(x.ref).length, x.ref).toBeGreaterThan(20);
    // Nô lệ tư bản pays nothing for parking (as C08 in this seat before).
    const free = D.characters.C08.passives.find((x) => x.type === 'tax_override');
    if (free?.amount === 0) {
      cleanup();
      playing();
      render(<App />);
      expect(read(String(free.tax))).toContain(t.tile.taxFree);
      playing((s2) => void (s2.players[1].character = 'C02'));
    }
    // Ninja Lead is not arrested there.
    cleanup();
    store.set({ room: seats(2, 'u2') });
    render(<App />);
    expect(read('GOTOJAIL')).toContain(t.tile.goToJailImmune);
  });

  it('S6 buy decision', () => {
    const s = playing((st) => {
      st.riggedDice = [1, 2];
    });
    const r = applyAction(s, { type: 'roll', player: 'u1' });
    receiveGame({ state: publicView(r.state), events: r.events, clock: null });
    store.set({ animUntil: 0 });
    render(<App />);
    fireEvent.click(screen.getByText(t.act.buy('60 tỷ')));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'buy' } } });
  });

  it('S6 rent: a pay button, not just a log line', () => {
    const s = playing((st) => {
      st.riggedDice = [1, 2];
      st.ownables.P02.owner = 'u2';
    });
    const r = applyAction(s, { type: 'roll', player: 'u1' });
    receiveGame({ state: publicView(r.state), events: r.events, clock: null });
    store.set({ animUntil: 0 });
    render(<App />);
    fireEvent.click(screen.getByText(t.act.payRent('4 tỷ')));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'payRent' } } });
  });

  it('card draw: face-down card, the drawer clicks to flip', () => {
    const s = playing((st) => {
      st.riggedDice = [3, 4];
    });
    const r = applyAction(s, { type: 'roll', player: 'u1' });
    receiveGame({ state: publicView(r.state), events: r.events, clock: null });
    store.set({ animUntil: 0 });
    render(<App />);
    fireEvent.click(screen.getByRole('dialog', { name: t.cardDraw.title }).querySelector('button')!);
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'revealCard' } } });
  });

  it('S8 explains why a tile cannot be built yet', () => {
    playing((st) => {
      st.ownables.P01.owner = 'u1'; // a two-tile group: all of it
      st.ownables.P03.owner = 'u1'; // a three-tile group: two are enough to start
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.assets));
    expect(screen.getByText(t.assets.why.needWholeGroup)).toBeTruthy();
    expect(screen.getByText(t.assets.why.needFullGroup)).toBeTruthy();
    expect(screen.getByText(t.assets.rulesTitle)).toBeTruthy();
  });

  it('when a bot plays for you, "Tôi chơi tiếp" takes the seat back', () => {
    playing();
    const room = store.get().room!;
    store.set({ room: { ...room, seats: room.seats.map((x) => (x.id === 'u1' ? { ...x, control: 'bot', botReason: 'afk' } : x)) } });
    render(<App />);
    fireEvent.click(screen.getByText(t.act.reclaim));
    expect(sent).toContainEqual({ type: 'reclaim', payload: undefined });
  });

  it('Thợ xây: a lone tile is offered for the "nhà chui"; once one stands, the reason names it', () => {
    const { state } = createGame({ players: [{ id: 'u1', character: 'C10' }, { id: 'u2', character: 'C05' }], seed: 3 });
    state.ownables.P01.owner = 'u1';
    state.ownables.P03.owner = 'u1';
    store.set({ room: seats(2), conn: 'connected' });
    receiveGame({ state: publicView(state), events: [], clock: null });
    render(<App />);
    const skill = new RegExp(`${t.act.skills}: \\S* Tự tay xây`);
    fireEvent.click(screen.getByText(skill));
    expect([...document.querySelectorAll('.tile-pick-on')].map((b) => b.getAttribute('title'))).toEqual(['Đông Anh', 'Hoàng Mai']);
    cleanup();
    state.ownables.P01.level = 1;
    receiveGame({ state: publicView(state), events: [], clock: null });
    render(<App />);
    expect((screen.getByText(skill) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(t.act.noTargetsWhy(t.act.chuiUsed('Đông Anh')))).toBeTruthy();
  });

  it('Tín dụng đen: a short debtor sees Vay nóng; the player list shows what is owed', () => {
    const { state } = createGame({ players: [{ id: 'u1', character: null }, { id: 'u2', character: 'C16' }, { id: 'u3', character: null }], seed: 3 });
    state.ownables.P03 = { owner: 'u3', mortgaged: false, level: 2 };
    state.ownables.P04 = { owner: 'u3', mortgaged: false, level: 2 };
    state.ownables.P05 = { owner: 'u3', mortgaged: false, level: 2 };
    state.players[0].cash = 10;
    state.riggedDice = [2, 4];
    const r = applyAction(state, { type: 'roll', player: 'u1' });
    // Short of cash: straight to the raise-cash menu, no separate "Trả tiền" step.
    const r2 = r;
    expect(r2.state.pending?.type).toBe('liquidation');
    store.set({ room: seats(3), conn: 'connected' });
    receiveGame({ state: publicView(r2.state), events: [], clock: null });
    render(<App />);
    const rent = D.ownables.P03.rent!.h2;
    expect(screen.getByText(t.act.rentDue('Hoàng Mai', 'Người 3', money(rent)))).toBeTruthy();
    fireEvent.click(document.querySelector('.decision button[data-coach="assets"]')!);
    expect(screen.getByRole('dialog', { name: t.assets.title })).toBeTruthy();
    fireEvent.click(screen.getByLabelText(t.tile.close));
    const owed = Math.ceil((rent - 10) * (1 + D.characters.C16.passives[0].rate) - 1e-9);
    fireEvent.click(screen.getByText(t.act.borrow('Người 2', money(rent - 10), money(owed))));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'borrow' } } });
    cleanup();
    const r3 = applyAction(r2.state, { type: 'borrow', player: 'u1' });
    receiveGame({ state: publicView(r3.state), events: [], clock: null });
    render(<App />);
    expect(screen.getAllByText(new RegExp(t.board.owes('Người 2', money(owed)))).length).toBeGreaterThan(0);
  });

  it('Bác sĩ lạ: Mở cổng picks the opponent to swap with; Thầy phong thủy picks from, then to', () => {
    const { state } = createGame({ players: [{ id: 'u1', character: 'C17' }, { id: 'u2', character: 'C05' }], seed: 3 });
    state.players[1].position = 11;
    store.set({ room: seats(2), conn: 'connected' });
    receiveGame({ state: publicView(state), events: [], clock: null });
    render(<App />);
    fireEvent.click(screen.getByText(`${t.act.skills}: ${t.act.portal('Mở cổng')}`));
    expect(screen.getByText(t.act.portalPick)).toBeTruthy();
    fireEvent.click(screen.getByText(new RegExp(`^Người 2 · `)));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'useSkill', skill: 'portal', target: 'u2' } } });
    cleanup();
    const g = createGame({ players: [{ id: 'u1', character: 'C15' }, { id: 'u2', character: 'C05' }], seed: 3 }).state;
    for (const id of ['P01', 'P02']) g.ownables[id] = { owner: 'u1', mortgaged: false, level: 2 };
    for (const id of ['P03', 'P04', 'P05']) g.ownables[id] = { owner: 'u1', mortgaged: false, level: 1 };
    receiveGame({ state: publicView(g), events: [], clock: null });
    render(<App />);
    fireEvent.click(screen.getByText(new RegExp(`${t.act.skills}: \\S* Dời nhà`)));
    fireEvent.click(screen.getByTitle('Đông Anh'));
    expect(screen.getByText(t.act.pick.moveTo('Đông Anh'))).toBeTruthy();
    fireEvent.click(screen.getByTitle('Hoàng Mai'));
    fireEvent.click(screen.getByText(t.act.pick.go.move_house));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'useSkill', skill: 'move_house', from: 'P01', propertyId: 'P03' } } });
  });

  it('Thánh săn sale: Flash sale picks an unowned tile on the board', () => {
    const { state } = createGame({ players: [{ id: 'u1', character: 'C13' }, { id: 'u2', character: 'C05' }], seed: 3 });
    state.ownables.P21.owner = 'u2';
    store.set({ room: seats(2), conn: 'connected' });
    receiveGame({ state: publicView(state), events: [], clock: null });
    render(<App />);
    fireEvent.click(screen.getByText(new RegExp(`${t.act.skills}: 🏷 Flash sale`)));
    expect(screen.getByText(t.act.pick.hint.flash_sale)).toBeTruthy();
    fireEvent.click(screen.getByTitle('Phố cổ Hà Nội')); // owned: refused, and nothing is bought
    expect(sent.some((m) => m.type === 'action')).toBe(false);
    fireEvent.click(screen.getByTitle('Hồ Gươm'));
    expect(sent.some((m) => m.type === 'action')).toBe(false);
    fireEvent.click(screen.getByText(t.act.pick.go.flash_sale));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'useSkill', skill: 'flash_sale', propertyId: 'P22' } } });
  });

  it('Thiếu gia Vin: Mua đứt lists only lone opponent tiles; SVBK: Săn học bổng is one click', () => {
    const { state } = createGame({ players: [{ id: 'u1', character: 'C01' }, { id: 'u2', character: 'C07' }], seed: 3 });
    state.ownables.P06.owner = 'u1';
    state.ownables.P07.owner = 'u2'; // lone tile of a group u1 started: offered
    state.ownables.P03.owner = 'u2';
    state.ownables.P04.owner = 'u2'; // u2 holds two of the group: not offered
    store.set({ room: seats(2), conn: 'connected' });
    receiveGame({ state: publicView(state), events: [], clock: null });
    render(<App />);
    fireEvent.click(screen.getByText(new RegExp(`${t.act.skills}: \\S* Mua đứt`)));
    const offered = [...document.querySelectorAll('.tile-pick-on')].map((b) => b.getAttribute('title') ?? '');
    expect(offered.some((x) => x.startsWith('Mỹ Đình'))).toBe(true);
    expect(offered.some((x) => x.startsWith('Hoàng Mai') || x.startsWith('Hà Đông'))).toBe(false);
    cleanup();
    const g = createGame({ players: [{ id: 'u1', character: 'C07' }, { id: 'u2', character: 'C01' }], seed: 3 }).state;
    g.fund = 500;
    receiveGame({ state: publicView(g), events: [], clock: null });
    render(<App />);
    fireEvent.click(screen.getByText(new RegExp(`${t.act.skills}: Săn học bổng`)));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'useSkill', skill: 'scholarship' } } });
  });

  it('the character sheet says when a mode uses its own numbers', () => {
    const r = seats(4);
    const id = Object.keys(D.characters).find((x) => D.characters[x].byMode?.some((m) => m.teams && m.players?.includes(4)))!;
    store.set({
      room: {
        ...r,
        settings: { ...r.settings, teams: 2 },
        phase: 'picking',
        picking: { order: ['u2', 'u1', 'u3', 'u4'], current: 'u1', available: [id], clock: null },
      },
    });
    render(<App />);
    expect(screen.getAllByText(/Chỉ số riêng cho .*chế độ Đội/).length).toBeGreaterThan(0);
  });

  it('S8: the Sell button says what selling a house brings back', () => {
    playing((st) => {
      for (const id of ['P01', 'P02']) st.ownables[id] = { owner: 'u1', mortgaged: false, level: 1 };
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.assets));
    const back = money(Math.floor(D.ownables.P01.buildCost! * D.economy.buildingSellRate));
    expect(screen.getAllByText(`${t.assets.sell} (+${back})`).length).toBeGreaterThan(0);
  });

  it('clicking a player in the list lights up the tile they stand on', () => {
    playing((st) => {
      st.players[1].position = 11;
    });
    render(<App />);
    const row = [...document.querySelectorAll('.players .player')].find((x) => x.textContent?.includes('Người 2'))!;
    fireEvent.click(row);
    const tile = document.querySelector('.tile[data-pos="11"]')!;
    expect(tile.classList.contains('tile-spotlight')).toBe(true);
    expect(tile.textContent).toContain(t.board.here('Người 2'));
  });

  it('team game: one wallet shown for the team; Tài sản manages a teammate’s tile too', () => {
    const s = createGame({ players: [0, 1, 0, 1].map((team, i) => ({ id: `u${i + 1}`, team })), seed: 3 }).state;
    s.ownables.P01.owner = 'u3';
    s.turn.current = s.players.findIndex((p) => p.id === 'u1');
    store.set({ room: seats(4), conn: 'connected' });
    receiveGame({ state: publicView(s), events: [], clock: null });
    render(<App />);
    expect(screen.getAllByText(t.teams.wallet(money(s.players[0].cash))).length).toBe(2);
    fireEvent.click(screen.getByText(t.board.assets));
    expect(screen.getByText(new RegExp(t.assets.teammateTile('Người 3')))).toBeTruthy();
    fireEvent.click(screen.getByText(`${t.assets.mortgage} (+${money(D.ownables.P01.mortgage)})`));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'mortgage', propertyId: 'P01' } } });
  });

  it('team game: Giao dịch lists the other teams only; an offer to a teammate shows for me too', () => {
    const s = createGame({ players: [0, 1, 0, 1, 2, 2].map((team, i) => ({ id: `u${i + 1}`, team })), seed: 3 }).state;
    s.ownables.P01.owner = 'u3';
    s.ownables.P06.owner = 'u4';
    s.turn.current = s.players.findIndex((p) => p.id === 'u1');
    s.trades = [
      { id: 'TR1', from: 'u5', to: 'u3', offer: { cash: 20, properties: [], jailCards: [] }, request: { cash: 0, properties: ['P01'], jailCards: [] }, unmortgage: [] },
    ];
    const room = seats(6);
    room.seats.forEach((x, i) => (x.team = [0, 1, 0, 1, 2, 2][i]));
    room.seats[1].control = 'bot';
    store.set({ room, conn: 'connected' });
    receiveGame({ state: publicView(s), events: [], clock: null });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.trade));
    const options = [...screen.getByRole('combobox').querySelectorAll('option')].map((o) => o.textContent);
    expect(options).toEqual([`${t.teams.names[1]} (Người 2, Người 4)`, `${t.teams.names[2]} (Người 5, Người 6)`]);
    // My teammate's tile is mine to offer; theirs (any member's) to ask for.
    expect(screen.getByText(new RegExp('· Người 3'))).toBeTruthy();
    expect(screen.getByText(new RegExp('· Người 4'))).toBeTruthy();
    fireEvent.click(screen.getByText(new RegExp('· Người 4')).closest('label')!.querySelector('input')!);
    fireEvent.click(screen.getByText(t.trade.send));
    // Sent to the team's human member, not the bot.
    expect(sent).toContainEqual(expect.objectContaining({ payload: { action: expect.objectContaining({ type: 'proposeTrade', to: 'u4' }) } }));
    fireEvent.click(screen.getByText(t.trade.accept));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'respondTrade', tradeId: 'TR1', accept: true, unmortgage: [] } } });
  });

  it('Đầu hàng asks first, then sends surrender; blocked while a decision of mine waits', () => {
    playing();
    render(<App />);
    fireEvent.click(screen.getByLabelText(t.surrender.button));
    expect(screen.getByRole('dialog', { name: t.surrender.title })).toBeTruthy();
    fireEvent.click(screen.getByText(t.surrender.cancel));
    expect(sent.some((m) => (m.payload as { action?: { type: string } })?.action?.type === 'surrender')).toBe(false);
    fireEvent.click(screen.getByLabelText(t.surrender.button));
    fireEvent.click(document.querySelector('.modal button.danger')!);
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'surrender' } } });
    cleanup();
    playing((st) => {
      st.pending = { type: 'buy', player: 'u1', propertyId: 'P01', price: 60 };
    });
    render(<App />);
    expect((screen.getByLabelText(t.surrender.button) as HTMLButtonElement).disabled).toBe(true);
  });

  it("Mua đất thế chấp: a sign on the board, the price and the split on the tile and in Tài sản", () => {
    const st = playing((g) => {
      g.ownables.P03 = { owner: 'u2', mortgaged: true, level: 0, redeem: { owner: 'u2', since: 0, turns: 0 } };
      g.turn.current = g.players.findIndex((p) => p.id === 'u1');
    });
    render(<App />);
    const price = D.ownables.P03.price;
    const loan = Math.ceil(D.ownables.P03.mortgage * (1 + D.economy.unmortgageInterest) - 1e-9);
    const name = D.board[D.ownables.P03.position].name;
    // The owner may still redeem it: no sign, the button says why it is off.
    expect(document.querySelector('.tile-sale')).toBeNull();
    fireEvent.click(screen.getByTitle(name));
    expect((screen.getByText(t.tile.buyMortgaged(money(price))) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(t.tile.buyMortgagedWhy.grace)).toBeTruthy();
    fireEvent.click(screen.getByLabelText(t.tile.close));
    st.ownables.P03.redeem!.turns = D.economy.mortgageSale!.graceTurns;
    act(() => receiveGame({ state: publicView(st), events: [], clock: null }));
    expect(document.querySelector('.tile-sale')!.textContent).toBe(t.tile.saleSign);
    fireEvent.click(screen.getByText(t.board.assets));
    expect(screen.getByText(t.assets.saleTitle)).toBeTruthy();
    expect(screen.getByText(t.tile.mortgageSplit(money(loan), money(price - loan)))).toBeTruthy();
    fireEvent.click(screen.getByText(t.tile.buyMortgaged(money(price))));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'buyMortgaged', propertyId: 'P03' } } });
  });

  it('S8 Tài sản: my own mortgaged tile warns that others can buy it', () => {
    playing((g) => {
      g.ownables.P03 = { owner: 'u1', mortgaged: true, level: 0, redeem: { owner: 'u1', since: 0, turns: 0 } };
      g.ownables.P04 = { owner: 'u1', mortgaged: true, level: 0, redeem: { owner: 'u1', since: 0, turns: 5 } };
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.assets));
    expect(screen.getByText(t.assets.redeemSoon)).toBeTruthy();
    expect(screen.getByText(t.assets.onSaleNow)).toBeTruthy();
  });

  it('S8 Tài sản shows the bank stock; when the houses run out, it says whose tiles hold them', () => {
    playing((st) => {
      st.ownables.P01.owner = 'u1';
      st.ownables.P02.owner = 'u1';
      // Every house is on u2's tiles (4 each), so u1 cannot build although the stock has hotels.
      const tiles = Object.keys(D.ownables).filter((id) => D.ownables[id].kind === 'property' && !['P01', 'P02'].includes(id));
      for (const id of tiles.slice(0, D.economy.buildingLimit.houses / 4)) Object.assign(st.ownables[id], { owner: 'u2', level: 4 });
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.assets));
    const L = D.economy.buildingLimit;
    expect(screen.getByText(t.assets.stock(0, L.houses, L.hotels, L.hotels))).toBeTruthy();
    expect(screen.getByText(`— ${t.assets.housesOn(`Người 2 (${L.houses})`)}`)).toBeTruthy();
    expect(screen.getAllByText(t.assets.why.noHousesLeft).length).toBeGreaterThan(0);
  });

  it('2D / 3D switch: the player choice is kept; the 2D board draws a piece per player', () => {
    playing();
    render(<App />);
    expect(document.querySelectorAll('.piece-2d')).toHaveLength(2);
    const toggle = document.querySelector('.view-toggle') as HTMLButtonElement;
    const before = toggle.textContent;
    fireEvent.click(toggle);
    expect(toggle.textContent).not.toBe(before);
    expect(localStorage.getItem('hm.view')).toBe(before === '3D' ? '2d' : '3d');
    fireEvent.click(toggle);
  });

  it('Giao dịch: Trả giá fills the form the other way round and sends it as a counter-offer', () => {
    playing((st) => {
      st.ownables.P01.owner = 'u2';
      st.trades = [
        { id: 'TR1', from: 'u2', to: 'u1', offer: { cash: 0, properties: ['P01'], jailCards: [] }, request: { cash: 100, properties: [], jailCards: [] }, unmortgage: [] },
      ];
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.trade));
    fireEvent.click(screen.getByText(t.trade.counter));
    fireEvent.click(screen.getByText(t.trade.sendCounter));
    const msg = sent.find((m) => (m.payload as { action?: { type: string } }).action?.type === 'proposeTrade');
    expect((msg!.payload as { action: unknown }).action).toMatchObject({
      to: 'u2',
      offer: { cash: 100 },
      request: { properties: ['P01'] },
      replaces: 'TR1',
    });
  });

  it('Hỏi mua ô này: from an opponent tile to Giao dịch, asking for it', () => {
    playing((st) => {
      st.ownables.P01.owner = 'u2';
    });
    render(<App />);
    fireEvent.click(screen.getByTitle(D.board[D.ownables.P01.position].name));
    fireEvent.click(screen.getByText(t.trade.askBuy));
    expect(screen.getByRole('dialog', { name: t.trade.title })).toBeTruthy();
    fireEvent.click(screen.getByText(t.trade.send));
    const msg = sent.find((m) => (m.payload as { action?: { type: string } }).action?.type === 'proposeTrade');
    expect((msg!.payload as { action: unknown }).action).toMatchObject({ to: 'u2', request: { properties: ['P01'] } });
  });

  it('Giao dịch sends only what is ticked on screen: a ticked tile that changed hands drops out', () => {
    const st = playing((g) => {
      g.ownables.P01.owner = 'u1';
      g.ownables.P02.owner = 'u1';
      g.ownables.P03.owner = 'u2';
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.trade));
    const tick = (id: string) =>
      fireEvent.click(
        [...document.querySelectorAll('.trade-item')].find((l) => l.textContent?.startsWith(D.board[D.ownables[id].position].name))!.querySelector('input')!,
      );
    expect((screen.getByText(t.trade.send) as HTMLButtonElement).disabled).toBe(true);
    tick('P01');
    tick('P02');
    tick('P03');
    // P02 goes to u2 while the form is open: it is no longer listed, so it is not sent either.
    st.ownables.P02.owner = 'u2';
    act(() => receiveGame({ state: publicView(st), events: [], clock: null }));
    expect(document.querySelector('.trade-sending')!.textContent).not.toContain(D.board[D.ownables.P02.position].name);
    fireEvent.click(screen.getByText(t.trade.send));
    const msg = sent.find((m) => (m.payload as { action?: { type: string } }).action?.type === 'proposeTrade');
    expect((msg!.payload as { action: unknown }).action).toMatchObject({
      to: 'u2',
      offer: { cash: 0, properties: ['P01'], jailCards: [] },
      request: { cash: 0, properties: ['P03'], jailCards: [] },
    });
  });

  it('Hỏi mua fills Giao dịch once: opened again later, the form starts empty', () => {
    playing((st) => {
      st.ownables.P01.owner = 'u2';
    });
    render(<App />);
    fireEvent.click(screen.getByTitle(D.board[D.ownables.P01.position].name));
    fireEvent.click(screen.getByText(t.trade.askBuy));
    fireEvent.click(screen.getByLabelText(t.tile.close));
    fireEvent.click(screen.getByText(t.board.trade));
    expect(document.querySelectorAll('.trade-item input:checked')).toHaveLength(0);
  });

  it('Gợi ý: a swap that completes a group for both fills the form', () => {
    playing((st) => {
      for (const id of ['P02', 'P04']) st.ownables[id].owner = 'u1';
      for (const id of ['P01', 'P03', 'P05']) st.ownables[id].owner = 'u2';
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.trade));
    fireEvent.click(screen.getByText(t.trade.suggest));
    fireEvent.click(document.querySelector('.trade-suggestion') as HTMLButtonElement);
    fireEvent.click(screen.getByText(t.trade.send));
    const msg = sent.find((m) => (m.payload as { action?: { type: string } }).action?.type === 'proposeTrade');
    expect((msg!.payload as { action: unknown }).action).toMatchObject({ to: 'u2', offer: { properties: ['P04'] }, request: { properties: ['P01'] } });
  });

  it('Giao dịch: one waiting offer per partner — Send is off and says why', () => {
    playing((st) => {
      st.trades = [
        { id: 'TR1', from: 'u1', to: 'u2', offer: { cash: 10, properties: [], jailCards: [] }, request: { cash: 0, properties: [], jailCards: [] }, unmortgage: [] },
      ];
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.trade));
    expect((screen.getByText(t.trade.send) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(t.trade.limit.open('Người 2', 0))).toBeTruthy();
  });

  it('S7 trade and S8 assets open from the side panel', () => {
    playing((st) => {
      st.ownables.P01.owner = 'u1';
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.board.assets));
    expect(screen.getByRole('dialog', { name: t.assets.title })).toBeTruthy();
    fireEvent.click(screen.getByText(t.assets.mortgage + ' (+30 tỷ)'));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'mortgage', propertyId: 'P01' } } });
    fireEvent.click(screen.getByLabelText(t.tile.close));
    fireEvent.click(screen.getByText(t.board.trade));
    expect(screen.getByRole('dialog', { name: t.trade.title })).toBeTruthy();
  });

  it('S9 game over: results show over the lobby the room returns to; closing them leaves the lobby', () => {
    const s = playing();
    const r = applyAction(s, { type: 'endGame' });
    const over = { winner: r.state.winner, ranking: r.state.ranking, seed: 3, stats: { rentPaid: {}, rentEarned: {}, rentByTile: { P22: 50 } } };
    store.set({ room: { ...seats(2), phase: 'lobby' }, game: null, lastResult: { over, state: publicView(r.state), room: seats(2) } });
    render(<App />);
    expect(screen.getByRole('dialog', { name: t.over.title })).toBeTruthy();
    expect(screen.getByText(t.lobby.title)).toBeTruthy();
    fireEvent.click(screen.getByText(t.over.settings));
    expect(screen.queryByRole('dialog', { name: t.over.title })).toBeNull();
    expect(store.get().lastResult).toBeNull();
  });

  it('team game: Đầu hàng offers the whole team; a teammate sees the proposal and agrees', () => {
    const s = createGame({ players: [0, 1, 0, 1].map((team, i) => ({ id: `u${i + 1}`, team })), seed: 3 }).state;
    const room = seats(4);
    room.seats.forEach((x, i) => (x.team = [0, 1, 0, 1][i]));
    store.set({ room, conn: 'connected' });
    receiveGame({ state: publicView(s), events: [], clock: null });
    render(<App />);
    fireEvent.click(screen.getByLabelText(t.surrender.button));
    fireEvent.click(screen.getByText(t.surrender.team));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'teamSurrender', agree: true } } });
    cleanup();
    sent.length = 0;
    const voted = applyAction(s, { type: 'teamSurrender', player: 'u3', agree: true }).state;
    receiveGame({ state: publicView(voted), events: [], clock: null });
    render(<App />);
    expect(screen.getByText(t.surrender.proposed('Người 3', 1, 2))).toBeTruthy();
    fireEvent.click(screen.getByText(t.surrender.agree));
    expect(sent).toContainEqual({ type: 'action', payload: { action: { type: 'teamSurrender', agree: true } } });
  });

  it('S9 team game: the winning team and its players are named', () => {
    const s = createGame({ players: [0, 1, 0, 1].map((team, i) => ({ id: `u${i + 1}`, team })), seed: 3 }).state;
    const r = applyAction(s, { type: 'endGame' });
    receiveGame({ state: publicView(r.state), events: r.events, clock: null });
    store.set({ room: seats(4), gameOver: { winner: r.state.winner, winnerTeam: r.state.winnerTeam, ranking: r.state.ranking, seed: 3 } });
    render(<App />);
    const team = r.state.winnerTeam!;
    const names = r.state.players.filter((p) => p.team === team).map((p) => `Người ${p.id.slice(1)}`);
    expect(screen.getByText(t.teams.won(t.teams.names[team], names.join(', ')))).toBeTruthy();
  });

  it('Nhân vật button: reads every character at the table, with skill status and the duel numbers', () => {
    playing((st) => {
      st.players[1].skillUsed = true;
      st.players[1].skillCooldown = 2;
    });
    render(<App />);
    fireEvent.click(screen.getByText(t.characters.button));
    expect(screen.getByText(t.characters.title)).toBeTruthy();
    expect(screen.getAllByText(/Nô lệ tư bản|Cò đất/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(t.characters.cooldown(2))).toBeTruthy();
    expect(screen.getByText(t.characters.ready)).toBeTruthy();
    expect(screen.getAllByText('Chỉ số riêng cho bàn 2 người').length).toBeGreaterThan(0);
    expect(screen.getByText(t.characters.others)).toBeTruthy();
  });
});
