/**
 * C21–C30, Đại Ái Tiên Tôn before a tax, works on stations and utilities, and buying a tile off
 * its owner: what the player sees and what a click sends.
 */
import { act as settle, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  applyAction,
  characterFor,
  concertTicketOf,
  createGame,
  forceBuyOffer,
  publicView,
  salaryOf,
  sideOfTile,
  type Action,
  type GameEvent,
  type GameState,
} from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { moneyReason } from '../src/components/BoardFx';
import { momentsFrom } from '../src/components/Celebration';
import { describeCharacter, formatEvent, money, pct, sideName, t, tileName, worksName } from '../src/i18n/vi';
import { D, setBoard, setTableKind } from '../src/lib/gameData';
import { pairPicked } from '../src/lib/pair';
import { setViewMode } from '../src/lib/viewPref';
import type { RoomView } from '../src/net/protocol';
import { receiveGame, store } from '../src/store';
import { planFromEvents } from '../src/three/path';

const sent: unknown[] = [];
vi.mock('../src/net/connection', () => ({
  send: () => undefined,
  act: (action: unknown) => sent.push(action),
  reconnect: async () => false,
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

const NAMES = ['Đức', 'Lan', 'Minh', 'Hoa'];
const name = (id: string | null | undefined) => NAMES[Number(String(id).slice(1)) - 1] ?? '—';
const room = (n: number): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  you: 'u1',
  seats: Array.from({ length: n }, (_, i) => ({
    id: `u${i + 1}`,
    name: NAMES[i],
    bot: null,
    host: i === 0,
    ready: true,
    character: null,
    connected: true,
    control: 'human' as const,
    botReason: null,
    team: null,
  })),
  spectators: 0,
  picking: null,
});

/** u1 (me, to roll) plays `character`; the others have no character that gets in the way. */
function game(character: string, set: (s: GameState) => void = () => undefined, n = 3): GameState {
  const others = ['C05', 'C10', 'C13'];
  const { state } = createGame({ players: [character, ...others.slice(0, n - 1)].map((c, i) => ({ id: `u${i + 1}`, character: c })), seed: 3 });
  state.turn.current = state.players.findIndex((p) => p.id === 'u1');
  state.turn.phase = 'roll';
  set(state);
  return state;
}

function show(state: GameState, events: GameEvent[] = []): void {
  setBoard(state.config.board);
  store.set({ room: room(state.players.length), conn: 'connected' });
  settle(() => receiveGame({ state: publicView(state), events, clock: null }));
  settle(() => store.set({ animUntil: 0 }));
  render(<App />);
}

const skillOf = (id: string, n = 3) => characterFor(D, id, n).skill;
const me = (s: GameState) => s.players.find((p) => p.id === 'u1')!;
const panel = () => document.querySelector<HTMLElement>('.decision')!;
/** The skill's button on the decision panel. */
const skillButton = (text: string) => within(panel()).getByText((_, el) => el?.tagName === 'BUTTON' && !!el.textContent?.includes(text)) as HTMLButtonElement;
const own = (s: GameState, owner: string, ...ids: string[]) => ids.forEach((id) => (s.ownables[id].owner = owner));
const tileAt = (pos: number) => document.querySelector<HTMLElement>(`.tile[data-pos="${pos}"]`)!;
const tileOf = (id: string) => tileAt(D.ownables[id].position);
/** Chooses a tile on the board for the skill: the first press says what it means, the second does it. */
const pickTile = (id: string) => {
  fireEvent.click(tileOf(id));
  fireEvent.click(tileOf(id));
};
const button = (text: string) => within(panel()).queryByText((_, el) => el?.tagName === 'BUTTON' && !!el.textContent?.includes(text));
const openTile = (id: string) => {
  fireEvent.click(document.querySelector(`[data-pos="${D.ownables[id].position}"]`)!);
  return screen.getByRole('dialog');
};
/** What I sent is a move the rules accept. */
const accepted = (s: GameState) => applyAction(s, { ...(sent.at(-1) as object), player: 'u1' } as Action);

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  store.reset();
  setBoard('standard');
  setTableKind({});
  sent.length = 0;
});

describe('the skill buttons of C21–C30', () => {
  it('Tài xế Grab in jail: no ±1 on a roll that keeps him there, and the button says he stays', () => {
    const jailed = (a: number, b: number) => {
      const s = game('C03', (x) => Object.assign(me(x), { inJail: true, jailTurns: 0 }));
      s.riggedDice = [a, b];
      show(applyAction(s, { type: 'roll', player: 'u1' }).state);
    };
    jailed(1, 2);
    expect(within(panel()).queryByText(t.act.stepPlus)).toBeNull();
    fireEvent.click(within(panel()).getByText(t.act.stayInJail));
    expect(sent).toEqual([{ type: 'confirmRoll' }]);
    cleanup();
    jailed(2, 2);
    expect(within(panel()).getByText(t.act.stepPlus)).toBeTruthy();
    expect(within(panel()).queryByText(t.act.stayInJail)).toBeNull();
  });

  it('Cảnh sát: pick whom to arrest; somebody in jail already is not offered', () => {
    const s = game('C21', (x) => (x.players.find((p) => p.id === 'u3')!.inJail = true));
    show(s);
    fireEvent.click(skillButton(skillOf('C21').name));
    expect(within(panel()).getByText(t.act.arrestPick)).toBeTruthy();
    expect(within(panel()).queryByText(/^Minh/)).toBeNull();
    fireEvent.click(within(panel()).getByText(/^Lan/));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'arrest', target: 'u2' }]);
    expect(accepted(s).state.players.find((p) => p.id === 'u2')!.inJail).toBe(true);
  });

  it('Hướng dẫn viên: says how many would buy a ticket', () => {
    const s = game('C22', (x) => {
      me(x).position = 10;
      x.players.find((p) => p.id === 'u2')!.position = 20;
      x.players.find((p) => p.id === 'u3')!.position = 5;
    });
    show(s);
    fireEvent.click(skillButton(t.act.tour(skillOf('C22').name, 1, money(skillOf('C22').ticket as number))));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'tour' }]);
    expect(me(accepted(s).state).position).toBe(0);
  });

  it('Hướng dẫn viên at the start already: no tour', () => {
    show(game('C22'));
    expect(skillButton(skillOf('C22').name).disabled).toBe(true);
  });

  it.each([
    ['C23', 'overtime'],
    ['C24', 'self_jail'],
  ])('%s: one click, before the roll only, never from jail', (id, type) => {
    const s = game(id);
    show(s);
    fireEvent.click(skillButton(skillOf(id).name));
    expect(sent).toEqual([{ type: 'useSkill', skill: type }]);
    expect(() => accepted(s)).not.toThrow();
    cleanup();
    show(game(id, (x) => (x.turn.phase = 'end')));
    expect(button(skillOf(id).name)).toBeNull();
    expect(panel().textContent).toContain(t.act.beforeRoll(skillOf(id).name));
    cleanup();
    show(game(id, (x) => (me(x).inJail = true)));
    expect(button(skillOf(id).name)).toBeNull();
    expect(panel().textContent).toContain(t.act.notInJail(skillOf(id).name));
  });

  it('Phú thợ điện: the panel goes on a tile picked on the board; one nobody owns is refused, with the reason', () => {
    const s = game('C25', (x) => own(x, 'u2', 'P05'));
    show(s);
    fireEvent.click(skillButton(skillOf('C25').name));
    expect(within(panel()).getByText(t.act.pick.hint.solar_panel)).toBeTruthy();
    fireEvent.click(tileOf('P01'));
    expect(sent).toEqual([]);
    expect(panel().textContent).toContain(t.act.pick.refused(tileName('P01'), t.act.pick.why.unowned));
    pickTile('P05');
    expect(sent).toEqual([{ type: 'useSkill', skill: 'solar_panel', propertyId: 'P05' }]);
    expect(accepted(s).state.ownables.P05.solar).toBe('u1');
  });

  it('Phú thợ điện with nothing owned on the board: says so', () => {
    show(game('C25'));
    expect(skillButton(skillOf('C25').name).disabled).toBe(true);
    expect(panel().textContent).toContain(t.act.pick.none.solar_panel);
  });

  it('Thủy Tinh: the four sides, with whose land the water reaches', () => {
    const s = game('C26', (x) => {
      own(x, 'u2', 'P05', 'P06');
      own(x, 'u1', 'P07');
    });
    const side = sideOfTile(D, D.ownables.P05.position);
    const on = (ids: string[]) => ids.filter((id) => sideOfTile(D, D.ownables[id].position) === side).length;
    show(s);
    fireEvent.click(skillButton(skillOf('C26').name));
    fireEvent.click(within(panel()).getByText(t.act.floodSide(sideName(side), on(['P05', 'P06']), on(['P07']))));
    fireEvent.click(within(panel()).getByText(t.act.pick.go.flood));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'flood', side }]);
    expect(accepted(s).state.activeEffects.at(-1)!.effect).toMatchObject({ type: 'flood', side });
  });

  it('MC danh hài: one click; while one waits, no second', () => {
    const s = game('C27');
    show(s);
    fireEvent.click(skillButton(skillOf('C27').name));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'promote' }]);
    const after = accepted(s).state;
    me(after).skillUsed = false;
    cleanup();
    show(after);
    expect(panel().textContent).toContain(t.act.promoteWaiting(skillOf('C27').name));
    expect(within(panel()).queryByText((_, el) => el?.tagName === 'BUTTON' && !!el.textContent?.includes(skillOf('C27').name))).toBeNull();
  });

  it('Thuyền trưởng: every station but the one he stands on, and whose it is', () => {
    const s = game('C28', (x) => {
      me(x).position = D.ownables.T01.position;
      own(x, 'u1', 'T02');
      own(x, 'u2', 'T03');
    });
    show(s);
    fireEvent.click(skillButton(skillOf('C28').name));
    expect(tileOf('T01').className).toContain('tile-pick-off');
    expect(tileOf('T02').textContent).toContain(t.act.pick.ownTag);
    expect(tileOf('T04').querySelector('.tile-pick-tag')!.textContent).toBe(money(D.ownables.T04.price));
    fireEvent.click(tileOf('T03'));
    expect(panel().textContent).toContain('Lan');
    fireEvent.click(within(panel()).getByText(t.act.pick.go.sail));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'sail', position: D.ownables.T03.position }]);
    expect(me(accepted(s).state).position).toBe(D.ownables.T03.position);
  });

  it('J79: own tiles that are not mortgaged are lit on the board, each with its ticket', () => {
    const s = game('C29', (x) => {
      own(x, 'u1', 'P01', 'P22', 'P10');
      x.ownables.P22.level = 3;
      x.ownables.P10.mortgaged = true;
    });
    const ticket = (id: string) => money(concertTicketOf(s, 'u1', id, D));
    show(s);
    fireEvent.click(skillButton(skillOf('C29').name));
    const lit = [...document.querySelectorAll('.tile-pick-on')].map((b) => b.querySelector('.tile-pick-tag')!.textContent);
    expect(lit).toEqual([ticket('P01'), ticket('P22')]);
    expect(tileOf('P10').className).toContain('tile-pick-off');
    expect([...panel().querySelectorAll('button')].map((b) => b.textContent)).toEqual([t.act.pick.cancel]);
    pickTile('P22');
    expect(sent).toEqual([{ type: 'useSkill', skill: 'concert', propertyId: 'P22' }]);
    expect(accepted(s).state.activeEffects.at(-1)!.effect).toMatchObject({ type: 'concert', propertyId: 'P22' });
  });

  it('J79 without land: says why there is no stage', () => {
    show(game('C29'));
    expect(skillButton(skillOf('C29').name).disabled).toBe(true);
    expect(panel().textContent).toContain(t.act.pick.none.concert);
  });

  it('Tiếp viên hàng không: the third die after the roll, added to the steps', () => {
    const s = game('C30', (x) => (x.riggedDice = [2, 3, 4]));
    const rolled = applyAction(s, { type: 'roll', player: 'u1' });
    expect(rolled.state.pending).toMatchObject({ type: 'postRoll', dice: [2, 3] });
    show(rolled.state, rolled.events);
    expect(panel().textContent).toContain(t.act.postRoll(5));
    fireEvent.click(within(panel()).getByText(t.act.thirdDie(skillOf('C30').name)));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'third_die' }]);
    expect(me(accepted(rolled.state).state).position).toBe(9);
  });
});

describe('Tín dụng đen: Giải ngân', () => {
  it('he picks the borrower, and sees how far each one is from paying back', () => {
    const s = game('C16', (x) => {
      x.players.find((p) => p.id === 'u2')!.position = 38;
      x.players.find((p) => p.id === 'u3')!.position = 4;
    });
    show(s);
    const sk = skillOf('C16');
    const owed = Math.ceil((sk.amount as number) * (sk.repayRate as number) - 1e-9);
    fireEvent.click(skillButton(t.act.forcedLoan(sk.name, money(sk.amount as number), money(owed))));
    expect(within(panel()).getByText(`Lan · ${t.act.forcedLoanFar(2)}`)).toBeTruthy();
    fireEvent.click(within(panel()).getByText(`Minh · ${t.act.forcedLoanFar(36)}`));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'forced_loan', target: 'u3' }]);
    expect(accepted(s).state.players.find((p) => p.id === 'u3')!.debts).toEqual([{ to: 'u1', amount: owed }]);
  });

  it('short of cash: says what it takes', () => {
    const s = game('C16', (x) => (me(x).cash = 10));
    show(s);
    const amount = money(skillOf('C16').amount as number);
    expect(skillButton(skillOf('C16').name).disabled).toBe(true);
    expect(within(panel()).getByText(t.act.forcedLoanPoor(amount))).toBeTruthy();
  });
});

describe('Đại Ái Tiên Tôn on a tax tile', () => {
  it('may turn the turn back before paying', () => {
    const s = game('C20', (x) => (x.riggedDice = [1, 3]));
    // Somebody else's turn first: the rewind goes back to the start of a turn it has seen begin.
    s.turn.current = s.players.findIndex((p) => p.id === 'u3');
    s.turn.phase = 'end';
    let now = applyAction(s, { type: 'endTurn', player: 'u3' }).state;
    while (now.players[now.turn.current].id !== 'u1') {
      now.turn.phase = 'end';
      now = applyAction(now, { type: 'endTurn', player: now.players[now.turn.current].id }).state;
    }
    const taxed = applyAction(now, { type: 'roll', player: 'u1' });
    const pend = taxed.state.pending;
    if (pend?.type !== 'payTax') throw new Error(`expected a tax, got ${pend?.type}`);
    show(taxed.state, taxed.events);
    expect(panel().textContent).toContain(t.act.taxDue(tileName(pend.task.reason), money(pend.task.amount)));
    fireEvent.click(within(panel()).getByText(t.act.payRent(money(pend.task.amount))));
    fireEvent.click(within(panel()).getByText(t.act.rewindUse(skillOf('C20').name)));
    expect(sent).toEqual([{ type: 'payRent' }, { type: 'useSkill', skill: 'rewind' }]);
    expect(me(accepted(taxed.state).state).position).toBe(0);
  });
});

describe('Cảnh sát on the way to Bãi giữ xe', () => {
  it('is asked: stay out, or go in', () => {
    const s = game('C21', (x) => {
      x.turn.phase = 'end';
      x.pending = { type: 'jailChoice', player: 'u1' };
    });
    show(s);
    fireEvent.click(skillButton(t.act.jailSkip));
    expect(sent.at(-1)).toEqual({ type: 'jailChoice', go: false });
    expect(me(accepted(s).state).inJail).toBe(false);
    fireEvent.click(skillButton(t.act.jailGo));
    expect(me(accepted(s).state).inJail).toBe(true);
  });
});

describe('a salary that grows', () => {
  it('Hướng dẫn viên: the next salary and how much it has grown, for the whole table', () => {
    const s = game('C01', (x) => {
      const guide = x.players.find((p) => p.id === 'u2')!;
      guide.character = 'C22';
      guide.goPasses = 3;
    });
    const step = characterFor(D, 'C22', 3).passives.find((x) => x.type === 'salary_growth')!.step as number;
    const text = t.board.salaryUp(money(salaryOf(publicView(s), 'u2', D)), money(3 * step));
    show(s);
    expect(document.querySelector('.player-extra')!.textContent).toBe(text);
    expect(document.querySelectorAll('.player-extra')).toHaveLength(1);
  });
});

describe('works, forced purchases and signs on the board', () => {
  const assets = () => {
    fireEvent.click(screen.getByText(t.board.assets));
    return screen.getByRole('dialog');
  };

  it('Phú thợ điện builds on Điện lực: the price on the button, the levels on the tile, the badge on the board', () => {
    const s = game('C25', (x) => {
      own(x, 'u1', 'U01');
      x.ownables.U01.works = 1;
    });
    const rule = characterFor(D, 'C25', 3).passives.find((x) => x.type === 'tile_works')!;
    show(s);
    expect(document.querySelector('.tile-works')!.getAttribute('title')).toBe(worksName('U01', 1));
    const dialog = assets();
    fireEvent.click(within(dialog).getByText(`${t.assets.buildWorks(worksName('U01', 2))} (${money((rule.costs as number[])[1])})`));
    expect(sent).toEqual([{ type: 'build', propertyId: 'U01' }]);
    expect(accepted(s).state.ownables.U01.works).toBe(2);
    fireEvent.click(within(dialog).getByText((_, el) => el?.tagName === 'BUTTON' && el.textContent!.startsWith(`${t.assets.sell} (+`)));
    const sold = accepted(s).state;
    expect(sold.ownables.U01.works ?? 0).toBe(0);
    // The button said what it brings back.
    expect(dialog.textContent).toContain(`(+${money(me(sold).cash - me(s).cash)})`);
    const mortgage = within(dialog).getByText((_, el) => el?.tagName === 'BUTTON' && el.textContent!.startsWith(t.assets.mortgage)) as HTMLButtonElement;
    expect(mortgage.disabled).toBe(true);
    fireEvent.click(within(dialog).getByLabelText(t.assets.close));
    const tile = openTile('U01');
    for (const level of rule.levels as string[]) expect(tile.textContent).toContain(level);
    expect([...tile.querySelectorAll('tr.current')].some((r) => r.textContent!.includes(worksName('U01', 1)))).toBe(true);
  });

  it("the tile's card shows the rent that is charged: works, and the airport of a Tiếp viên", () => {
    const s = game('C28', (x) => {
      own(x, 'u1', 'T01');
      x.ownables.T01.works = 2;
    });
    const rule = characterFor(D, 'C28', 3).passives.find((x) => x.type === 'tile_works')!;
    show(s);
    const current = () => screen.getByRole('dialog').querySelector('tr.current')!.textContent;
    openTile('T01');
    expect(current()).toContain(money(D.economy.transportRent[0] + (rule.bonus as number[])[1]));
    cleanup();
    show(game('C30', (x) => own(x, 'u1', 'T04')));
    const bonus = characterFor(D, 'C30', 3).passives.find((x) => x.type === 'rent_bonus_properties')!.rate as number;
    openTile('T04');
    expect(current()).toContain(money(Math.ceil(D.economy.transportRent[0] * (1 + bonus) - 1e-9)));
  });

  it('Thủy Tinh takes Nước sạch from its owner: from the tile and from Tài sản', () => {
    const s = game('C26', (x) => own(x, 'u2', 'U02'));
    const { price } = forceBuyOffer(s, 'u1', 'U02', D)!;
    show(s);
    fireEvent.click(within(openTile('U02')).getByText(t.tile.forceBuy(money(price))));
    expect(sent).toEqual([{ type: 'forceBuy', propertyId: 'U02' }]);
    const after = accepted(s);
    expect(after.state.ownables.U02.owner).toBe('u1');
    expect(me(after.state).cash).toBe(me(s).cash - price);
    const dialog = assets();
    expect(dialog.textContent).toContain(t.assets.forceTitle);
    fireEvent.click(within(dialog).getByText(t.tile.forceBuy(money(price))));
    expect(sent).toHaveLength(2);
  });

  it("not in somebody else's turn, and nobody else sees the offer", () => {
    const s = game('C26', (x) => {
      own(x, 'u2', 'U02');
      x.turn.current = x.players.findIndex((p) => p.id === 'u2');
    });
    show(s);
    const button = within(openTile('U02')).getByText(new RegExp('^Ép mua lại')) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByRole('dialog').textContent).toContain(t.tile.forceBuyWhy.notYourTurn);
    cleanup();
    show(game('C01', (x) => own(x, 'u2', 'U02')));
    expect(within(openTile('U02')).queryByText(/Ép mua lại/)).toBeNull();
  });

  it('a solar panel, a concert and a flood are seen on the board, and explained on the tile', () => {
    let s = game('C25', (x) => own(x, 'u2', 'P05'));
    s = applyAction(s, { type: 'useSkill', player: 'u1', skill: 'solar_panel', propertyId: 'P05' }).state;
    s.ownables.P01.owner = 'u2'; // a concert sells tickets on his own land
    s.activeEffects.push(
      { uid: 91, source: { kind: 'skill', character: 'C29' }, activator: 'u2', effect: { type: 'concert', propertyId: 'P01', ticket: 40 }, exempt: [] },
      { uid: 92, source: { kind: 'skill', character: 'C26' }, activator: 'u3', effect: { type: 'flood', side: 2, rate: 0.5, ownBonus: 0.5 }, exempt: [], turns: 2 },
    );
    show(s);
    const tile = (pos: number) => document.querySelector(`[data-pos="${pos}"]`)!;
    expect(within(tile(D.ownables.P05.position) as HTMLElement).getByTitle(t.tile.solarSign('Đức'))).toBeTruthy();
    expect(within(tile(D.ownables.P01.position) as HTMLElement).getByTitle(t.tile.concertSign(money(40)))).toBeTruthy();
    const wet = [...document.querySelectorAll<HTMLElement>('.tile-flooded')].map((x) => Number(x.dataset.pos));
    expect(wet.sort((a, b) => a - b)).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
    const rate = skillOf('C25').rate as number;
    expect(openTile('P05').textContent).toContain(t.tile.solar('Đức', pct(rate)));
  });
});

describe('told in words', () => {
  const say = (e: object) => formatEvent(e as GameEvent, { name })!;

  it('the log: what happened, to whom, for how much', () => {
    expect(say({ type: 'forceBought', player: 'u1', from: 'u2', propertyId: 'U01', price: 225, toOwner: 225 })).toBe(`Đức ép mua lại ${tileName('U01')} của Lan giá 225 tỷ`);
    expect(say({ type: 'promoted', player: 'u2', host: 'u1', from: 'P22', propertyId: 'P05', was: 100 })).toContain(`${tileName('P22')} sang ${tileName('P05')}`);
    expect(say({ type: 'shuttled', player: 'u2', from: 34, to: 35 })).toContain(D.board[35].name);
    expect(say({ type: 'built', player: 'u1', propertyId: 'U01', level: 3, hotel: false, cost: 100, works: true })).toContain(worksName('U01', 3));
    expect(say({ type: 'skillUsed', player: 'u1', skill: 'tour', guests: 2, amount: 50 })).toContain('2 khách');
    expect(say({ type: 'skillUsed', player: 'u1', skill: 'flood', side: 3 })).toContain(sideName(3));
    expect(say({ type: 'leftJail', player: 'u1', how: 'amnesty' })).toContain('đặc xá');
    expect(say({ type: 'diceRolled', player: 'u1', dice: [2, 3], purpose: 'overtime' })).toContain('tăng ca');
  });

  it('why money moved: in the log and over the cash, the same reason', () => {
    const moved = { type: 'payment', from: 'u2', to: { kind: 'player', id: 'u1' }, amount: 60, kind: 'other' };
    for (const reason of ['jailBounty', 'tour', 'concert', 'buildFee', 'solar']) {
      const e = { ...moved, reason } as GameEvent;
      expect(say(e), reason).toContain(`(${t.reasons[reason]})`);
      expect(moneyReason([e], 'u2').toLowerCase(), reason).toBe(t.reasons[reason].toLowerCase());
    }
    for (const reason of ['jailWage', 'royalty', 'showFee', 'streamGift', 'solar']) {
      const e = { type: 'gain', player: 'u1', amount: 20, reason } as GameEvent;
      expect(say(e), reason).toContain(`(${t.reasons[reason]})`);
      expect(moneyReason([e], 'u1').toLowerCase(), reason).toBe(t.reasons[reason].toLowerCase());
    }
    const bought = [{ type: 'forceBought', player: 'u1', from: 'u2', propertyId: 'U02', price: 225, toOwner: 225 }] as GameEvent[];
    expect(moneyReason(bought, 'u1')).toBe(t.money.bought(tileName('U02')));
    expect(moneyReason(bought, 'u2')).toBe(t.money.forcedSale(tileName('U02')));
  });

  it('a pop-up for works and for a tile bought off its owner', () => {
    const m = momentsFrom([
      { type: 'built', player: 'u1', propertyId: 'T01', level: 2, works: true, hotel: false },
      { type: 'forceBought', player: 'u1', from: 'u2', propertyId: 'U01', price: 225 },
    ] as GameEvent[]);
    expect(m.map((x) => [x.kind, x.propertyId, x.level])).toEqual([
      ['works', 'T01', 2],
      ['buy', 'U01', undefined],
    ]);
  });

  it('the hidden passive stays a secret on the character sheet', () => {
    for (const id of ['C25', 'C26']) {
      const { passives } = describeCharacter(id);
      expect(passives.filter((x) => x.includes('???'))).toHaveLength(1);
      expect(passives.join(' ')).not.toMatch(/chung đội|nhân đôi|Thủy Tinh|Phú thợ điện/);
    }
  });

  it('the hidden passive is told to the table once both are on one side, in a team or as one player', () => {
    const two = (chars: (string | { character: string; second: string })[], teams = false) => {
      const players = chars.map((c, i) => ({ id: `u${i + 1}`, ...(typeof c === 'string' ? { character: c } : c), ...(teams ? { team: i % 2 } : {}) }));
      return createGame({ players, seed: 3 });
    };
    for (const [made, who] of [
      [two(['C25', 'C01', 'C26', 'C05'], true), ['Đức', 'Minh']],
      [two([{ character: 'C25', second: 'C26' }, { character: 'C01', second: 'C05' }]), ['Đức']],
    ] as const) {
      made.state.ownables.U01.owner = 'u1';
      show(made.state, made.events);
      const banner = document.querySelector('.pair')!;
      expect(banner.textContent).toContain(t.pair.title);
      expect(banner.textContent).toContain(t.pair.who([...who]));
      expect(document.querySelector('.effects')!.textContent).toContain(t.pair.name);
      expect(openTile('U01').textContent).toContain(t.pair.tile(2));
      cleanup();
    }
    expect(describeCharacter('C25', 4, true).passives.join(' ')).toContain(t.pair.name);
    // On two sides: still a secret, and nothing at work.
    const apart = two(['C25', 'C26', 'C01', 'C05'], true);
    show(apart.state, apart.events);
    expect(document.querySelector('.pair')).toBeNull();
    expect(document.querySelector('.effects')!.textContent).not.toContain(t.pair.name);
  });

  it('on the pick screen the secret is out once both are taken on one side', () => {
    const r = room(4);
    const seat = (i: number, character: string, team: number | null, second?: string) => Object.assign(r.seats[i], { character, team, second });
    seat(0, 'C25', 0);
    expect(pairPicked(r, 'C25')).toBe(false);
    seat(2, 'C26', 0);
    expect(pairPicked(r, 'C25')).toBe(false); // no teams in this room
    r.settings.teams = 2;
    expect([pairPicked(r, 'C25'), pairPicked(r, 'C26'), pairPicked(r, 'C01')]).toEqual([true, true, false]);
    seat(2, 'C26', 1);
    expect(pairPicked(r, 'C25')).toBe(false);
    r.settings.teams = 0;
    seat(2, 'C01', null);
    seat(0, 'C25', null, 'C26');
    expect(pairPicked(r, 'C26')).toBe(true);
  });

  it('Nâng đỡ: the piece waits on the first tile while the board says who pulls it where and for how much', () => {
    vi.useFakeTimers();
    try {
      const s = game('C27', (x) => {
        own(x, 'u2', 'P05');
        own(x, 'u1', 'P03');
        me(x).position = 0;
      });
      const [from, to] = [D.ownables.P05.position, D.ownables.P03.position];
      show(s);
      const events = [
        { type: 'moved', player: 'u3', from: 0, to: from, steps: from },
        { type: 'promoted', player: 'u3', host: 'u1', from: 'P05', propertyId: 'P03', was: 120, amount: 58 },
        { type: 'moved', player: 'u3', from, to, steps: 0, direct: true, portal: true },
      ] as GameEvent[];
      const plan = planFromEvents(events, { u3: 0 }, 10).steps.u3;
      expect(plan.slice(from).map((x) => [x.mode, x.tile])).toEqual([['pause', from], ['hop', to]]);
      const after = structuredClone(s);
      after.players.find((p) => p.id === 'u3')!.position = to;
      settle(() => receiveGame({ state: publicView(after), events, clock: null }));
      expect(document.querySelector('.pull-banner')).toBeNull(); // still walking
      settle(() => vi.advanceTimersByTime(2_000));
      const banner = document.querySelector('.pull-banner')!;
      expect(banner.textContent).toContain(t.pull.body('Đức', 'Minh', tileName('P05'), tileName('P03')));
      expect(banner.textContent).toContain(t.pull.rent('Đức', money(58), money(120)));
      expect(document.querySelectorAll('.pull-arrow, .pull-from, .pull-to')).toHaveLength(3);
      settle(() => vi.advanceTimersByTime(5_000));
      expect(document.querySelector('.pull')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('every character has a strength and a skill in words', () => {
    for (const id of Object.keys(D.characters)) {
      for (let n = 2; n <= 8; n++) {
        const c = describeCharacter(id, n);
        expect(c.passives.length, `${id}, ${n} players`).toBeGreaterThan(0);
        expect(c.skill.length, id).toBeGreaterThan(20);
        for (const line of [...c.passives, ...c.drawbacks, c.skill]) expect(line, id).not.toMatch(/undefined|NaN|\[object|^[a-z_]+$/);
      }
    }
  });
});
