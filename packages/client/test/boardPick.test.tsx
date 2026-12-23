/**
 * Skills used on a tile are chosen on the board: exactly the tiles the rules accept are lit, a
 * first press says what it means and a second one does it, and the choice never outlives its moment.
 */
import { act as settle, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { applyAction, createGame, publicView, type Action, type GameState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { money, t } from '../src/i18n/vi';
import { D, setBoard, setTableKind } from '../src/lib/gameData';
import { me as meOf, skillsOf } from '../src/lib/selectors';
import { picksTile, refusal, tileChoices, type TilePick } from '../src/lib/tilePick';
import { setViewMode } from '../src/lib/viewPref';
import type { RoomView } from '../src/net/protocol';
import { receiveGame, store } from '../src/store';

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
  inviteLink: (code: string) => code,
}));

const room = (n: number): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  you: 'u1',
  seats: Array.from({ length: n }, (_, i) => ({
    id: `u${i + 1}`,
    name: `N${i + 1}`,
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

/** A table in full swing: land of every kind in every state. `teams`: u1 and u3 together. */
function table(character: string, teams = false): GameState {
  const { state: s } = createGame({
    players: [character, 'C02', 'C07', 'C04'].map((c, i) => ({ id: `u${i + 1}`, character: c, ...(teams ? { team: i % 2 } : {}) })),
    seed: 3,
  });
  s.turn.current = 0;
  s.turn.phase = 'roll';
  const give = (owner: string, level: number, ...ids: string[]) => ids.forEach((id) => Object.assign(s.ownables[id], { owner, level }));
  give('u1', 2, 'P01', 'P02');
  give('u1', 1, 'P03', 'P04', 'P05');
  give('u1', 5, 'P21', 'P22');
  give('u1', 0, 'P09', 'T01', 'U01');
  give('u3', 1, 'P06', 'P07', 'P08');
  give('u2', 3, 'P12', 'P13', 'P14');
  give('u2', 0, 'P10', 'P15', 'T02');
  give('u4', 0, 'P18', 'T03');
  s.ownables.P15.mortgaged = true;
  s.ownables.P09.mortgaged = true;
  s.ownables.P12.solar = 'u4';
  if (character === 'C19') {
    // Orange is idle land: all sold, nobody holds it whole.
    give('u4', 0, 'P11');
    s.ownables.P10.stamps = 3;
    s.ownables.P11.stamps = 1;
  }
  s.players[0].position = 3;
  s.players[0].cash = character === 'C01' ? 700 : 260; // Mua đứt is dear; otherwise some prices are out of reach
  return s;
}

const pickers = Object.values(D.characters).flatMap((c) =>
  [c.skill, c.extraSkill].flatMap((x) => (x && picksTile(x.type) ? [[c.id, x.type] as [string, string]] : [])),
);

function open(state: GameState): void {
  setBoard(state.config.board);
  store.set({ room: room(state.players.length), conn: 'connected' });
  settle(() => receiveGame({ state: publicView(state), events: [], clock: null }));
  settle(() => store.set({ animUntil: 0 }));
  render(<App />);
}
const panel = () => document.querySelector<HTMLElement>('.decision')!;
const tileAt = (pos: number) => document.querySelector<HTMLElement>(`.tile[data-pos="${pos}"]`)!;
const press = (skill: string) => {
  const own = skillsOf(meOf(store.get().room, store.get().game!.state)!).find((x) => x.skill.type === skill)!;
  fireEvent.click([...panel().querySelectorAll('button')].find((b) => b.textContent!.includes(own.skill.name))!);
};

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  store.reset();
  setBoard('standard');
  setTableKind({});
  sent.length = 0;
});

describe('which tiles are lit', () => {
  it('sixteen skills are chosen on the board', () => {
    expect(new Set(pickers.map(([, s]) => s)).size).toBe(16);
  });

  for (const teams of [false, true]) {
    it.each(pickers)(`${teams ? 'teams, ' : ''}%s %s: exactly the tiles the rules accept`, (id, skill) => {
      const s = table(id, teams);
      const view = publicView(s);
      setTableKind({ teams });
      const self = meOf(room(4), view)!;
      const works = (how: object): boolean => {
        try {
          applyAction(s, { type: 'useSkill', player: 'u1', skill, ...how } as Action);
          return true;
        } catch {
          return false;
        }
      };
      const check = (pick: TilePick, how: (pos: number) => object | null) => {
        const lit = tileChoices(view, room(4), self, pick);
        for (const { position } of D.board) {
          const h = how(position);
          const choice = lit.get(position);
          expect([position, !!choice], `${skill} at ${position}`).toEqual([position, !!h && works(h)]);
          if (choice && !choice.then) expect(works(choice.how)).toBe(true);
        }
        return lit;
      };
      const ref = (pos: number) => D.board[pos].ref;
      if (['travel', 'sail', 'stroll', 'move_stall'].includes(skill)) check({ skill }, (position) => ({ position }));
      else if (skill === 'flood') expect(tileChoices(view, room(4), self, { skill }).size).toBe(D.board.length);
      else if (skill === 'rent_multiplier') check({ skill }, (pos) => (D.ownables[ref(pos)]?.group ? { group: D.ownables[ref(pos)].group } : null));
      else if (skill === 'move_house') {
        const from = tileChoices(view, room(4), self, { skill });
        expect(from.size).toBeGreaterThan(0);
        for (const c of from.values()) expect(check(c.then!, (pos) => ({ from: c.then!.from, propertyId: ref(pos) })).size).toBeGreaterThan(0);
      } else expect(check({ skill }, (pos) => ({ propertyId: ref(pos) })).size).toBeGreaterThan(0);
    });
  }
});

describe('choosing', () => {
  it('the first press only says what it means; another tile changes the choice; the button does it', () => {
    open(table('C29'));
    press('concert');
    fireEvent.click(tileAt(D.ownables.P01.position));
    expect(sent).toEqual([]);
    expect(tileAt(D.ownables.P01.position).className).toContain('tile-pick-chosen');
    expect(panel().textContent).toContain(D.ownables.P01.name);
    fireEvent.click(tileAt(D.ownables.P03.position));
    expect(tileAt(D.ownables.P01.position).className).toContain('tile-pick-on');
    fireEvent.click(screen.getByText(t.act.pick.go.concert));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'concert', propertyId: 'P03' }]);
    expect(document.querySelector('.tile-pick-on, .tile-pick-off')).toBeNull();
  });

  it('a side is chosen as one: every tile of it, and a second press anywhere on it does it', () => {
    open(table('C26'));
    press('flood');
    fireEvent.click(tileAt(13));
    expect(document.querySelectorAll('.tile-pick-chosen')).toHaveLength(10);
    fireEvent.click(tileAt(17));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'flood', side: 1 }]);
  });

  it('Thôi and Escape give it up', () => {
    open(table('C29'));
    press('concert');
    fireEvent.click(screen.getByText(t.act.pick.cancel));
    expect(document.querySelector('.tile-pick-on')).toBeNull();
    press('concert');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.querySelector('.tile-pick-on')).toBeNull();
    fireEvent.click(tileAt(1));
    expect(screen.getByRole('dialog')).toBeTruthy(); // tiles open their cards again
  });

  it('a choice left open ends with the turn: next turn the first press on a tile opens its card', () => {
    const s = table('C29');
    open(s);
    press('concert');
    s.turn.current = 1;
    settle(() => receiveGame({ state: publicView(s), events: [], clock: null }));
    s.turn.current = 0;
    settle(() => receiveGame({ state: publicView(s), events: [], clock: null }));
    expect(document.querySelector('.tile-pick-on')).toBeNull();
    fireEvent.click(tileAt(1));
    fireEvent.click(tileAt(1));
    expect(sent).toEqual([]);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});

describe('what the board says while choosing', () => {
  it.each([['C08', 'travel'], ['C22', 'stroll']])('%s %s: next to her airport, the tile says the shuttle takes him there and what it costs', (id, skill) => {
    const s = table(id);
    const airport = D.ownables.T04.position;
    s.players[3] = { ...s.players[3], character: 'C30' };
    Object.assign(s.ownables.T04, { owner: 'u4' });
    s.players[0].position = airport - 3;
    s.players[0].cash = 1500;
    const view = publicView(s);
    const lit = tileChoices(view, room(4), meOf(room(4), view)!, { skill });
    for (const pos of [airport - 1, airport + 1]) {
      const choice = lit.get(pos)!;
      const { events, state } = applyAction(s, { type: 'useSkill', player: 'u1', skill, ...choice.how } as Action);
      expect(events.some((e) => e.type === 'shuttled')).toBe(true);
      expect(state.players[0].position).toBe(airport);
      const rent = (events.find((e) => e.type === 'rentDue') as unknown as { amount: number }).amount;
      expect(choice.tag).toBe(`−${money(rent)}`);
      expect(choice.say).toContain(D.board[pos].name);
      expect(choice.say).toContain(D.ownables.T04.name);
      expect(choice.say).toContain(money(rent));
    }
    s.ownables.T04.mortgaged = true; // no shuttle: the tile itself again
    const still = publicView(s);
    const plain = tileChoices(still, room(4), meOf(room(4), still)!, { skill }).get(airport - 1)!;
    expect(plain.say).not.toContain(D.ownables.T04.name);
    expect(plain.tag).toBe(money(D.board[airport - 1].ref in D.ownables ? D.ownables[D.board[airport - 1].ref].price : 0));
  });

  it('while the connection is being restored, the second press waits: the choice stays and works afterwards', () => {
    open(table('C29'));
    press('concert');
    fireEvent.click(tileAt(1));
    settle(() => store.set({ conn: 'reconnecting' }));
    fireEvent.click(tileAt(1));
    expect(sent).toEqual([]);
    expect(tileAt(1).className).toContain('tile-pick-chosen');
    settle(() => store.set({ conn: 'connected' }));
    fireEvent.click(tileAt(1));
    expect(sent).toEqual([{ type: 'useSkill', skill: 'concert', propertyId: 'P01' }]);
  });

  it('Escape closes the dialog on top first, and only then gives up the choice', () => {
    open(table('C29'));
    press('concert');
    fireEvent.click(tileAt(1));
    fireEvent.click(document.querySelector('[data-coach="chars"]')!);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tileAt(1).className).toContain('tile-pick-chosen');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(document.querySelector('.tile-pick-on, .tile-pick-chosen')).toBeNull();
  });

  it('Dời nhà: a source that lost its houses is asked for again; with none left the skill says why', () => {
    const [id] = pickers.find(([, x]) => x === 'move_house')!;
    const s = table(id);
    open(s);
    const update = (...bare: string[]) => {
      bare.forEach((x) => (s.ownables[x].level = 0));
      settle(() => receiveGame({ state: publicView(s), events: [], clock: null }));
    };
    press('move_house');
    const view = publicView(s);
    const from = [...tileChoices(view, room(4), meOf(room(4), view)!, { skill: 'move_house' }).values()][0].then!.from!;
    fireEvent.click(tileAt(D.ownables[from].position));
    expect(panel().textContent).toContain(t.act.pick.moveTo(D.ownables[from].name));
    const group = D.groups[D.ownables[from].group!].properties;
    update(...group);
    expect(panel().textContent).toContain(t.act.pick.hint.move_house);
    expect(document.querySelector('.tile-pick-on')).toBeTruthy();
    update('P01', 'P02', 'P03', 'P04', 'P05', 'P21', 'P22');
    expect(document.querySelector('.tile-pick-on, .tile-pick-off')).toBeNull();
    expect(panel().textContent).toContain(t.act.pick.none.move_house);
  });

  it('Đi xích lô without the fare for one tile: the button says why it is off', () => {
    const s = table('C22');
    s.players[0].cash = 0;
    open(s);
    expect(t.act.pick.none.stroll).toBeTruthy();
    expect(panel().textContent).toContain(t.act.pick.none.stroll);
  });

  it('Bắt đáy: a refused tile says why, with its price when only the money is missing', () => {
    const s = table('C11');
    s.players[0].cash = 0;
    const view = publicView(s);
    const why = (ref: string) => refusal(view, meOf(room(4), view)!, { skill: 'buy_mortgaged' }, D.ownables[ref].position);
    const price = Math.ceil(D.ownables.P15.price * (D.characters.C11.skill.priceRate as number) - 1e-9);
    expect(why('P15')).toContain(money(price));
    expect(why('P18')).toContain(t.act.pick.why.notMortgaged);
    expect(why('P09')).toContain(t.act.pick.why.notOpponent);
    expect(why('P11')).toContain(t.act.pick.why.unowned);
  });

  it('a side chosen from the panel moves the focus to the button that does it; chosen on the board, it does not', () => {
    open(table('C26'));
    press('flood');
    const side = panel().querySelector<HTMLElement>('.buttons button')!;
    side.focus();
    fireEvent.click(side);
    expect(document.activeElement!.textContent).toBe(t.act.pick.go.flood);
    fireEvent.click(screen.getByText(t.act.pick.cancel));
    press('flood');
    tileAt(13).focus();
    fireEvent.click(tileAt(13));
    expect(document.activeElement).toBe(tileAt(13));
  });
});
