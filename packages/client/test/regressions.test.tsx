/**
 * Display bugs that reached players, one test each (what they said is quoted). Bugs
 * whose tests live next to the feature are listed in docs/bug-tests.md.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BOARDS, createGame, publicView, type GameEvent, type GameState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Avatar } from '../src/art/icons';
import { Board } from '../src/components/Board';
import { CardDraw, DiceResult } from '../src/components/BoardFx';
import { Celebration } from '../src/components/Celebration';
import { charName, describeCharacter, money, t } from '../src/i18n/vi';
import { labelSpot, tileCell } from '../src/lib/board';
import { nameLines, nameSize, pictureRoom, TILE, type TileText } from '../src/lib/tileFit';
import { D } from '../src/lib/gameData';
import { feetLine } from '../src/three/boardScene';
import { DICE_MS } from '../src/three/path';
import { setViewMode } from '../src/lib/viewPref';
import { copyText } from '../src/net/connection';
import type { RoomView } from '../src/net/protocol';
import { Game } from '../src/screens/Game';
import { GameOver } from '../src/screens/GameOver';
import { receiveGame, store } from '../src/store';
import engineSource from '../../engine/src/engine.ts?raw';
import css from '../src/styles.css?raw';

vi.mock('../src/net/connection', async (original) => ({
  ...(await original<typeof import('../src/net/connection')>()),
  send: (type: string, payload?: unknown) => void sent.push({ type, payload }),
  act: (action: unknown) => void sent.push({ type: 'action', payload: action }),
  leaveRoom: async () => void left++,
}));

const sent: { type: string; payload?: unknown }[] = [];
let left = 0;

const LONG = 'Nguyễn Hoàng Phương Anh Siêu Cấp Vip Pro';
const room = (names: string[]): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: { board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
  you: 'u1',
  seats: names.map((name, i) => ({ id: `u${i + 1}`, name, host: i === 0, ready: true, character: null, connected: true, control: 'human', botReason: null, team: null })),
  spectators: 0,
  picking: null,
});

const start = (mutate?: (s: GameState) => void): GameState => {
  const { state } = createGame({ players: [{ id: 'u1', character: 'C08' }, { id: 'u2', character: 'C05' }], seed: 3 });
  mutate?.(state);
  return state;
};
const receive = (s: GameState, events: GameEvent[] = [], clock: { kind: string; deadline: number } | null = null) =>
  receiveGame({ state: publicView(s), events, clock });

/** The declarations a selector ends up with in styles.css, outside @media / @container. */
function style(selector: string): Record<string, string> {
  const flat: string[] = [];
  let depth = 0;
  let nested = 0;
  let buf = '';
  for (const ch of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    buf += ch;
    if (ch === '{') {
      depth++;
      if (depth === 1 && buf.trim().startsWith('@')) nested = 1;
    }
    if (ch === '}') {
      depth--;
      if (depth === 0) {
        if (!nested) flat.push(buf);
        nested = 0;
        buf = '';
      }
    }
  }
  const out: Record<string, string> = {};
  for (const rule of flat) {
    const [head, body] = [rule.slice(0, rule.indexOf('{')), rule.slice(rule.indexOf('{') + 1, -1)];
    if (!head.split(',').some((x) => x.trim() === selector)) continue;
    for (const line of body.split(';')) {
      const i = line.indexOf(':');
      if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return out;
}

/** The declarations a selector gets inside every `@media <media>` block of styles.css. */
function mediaStyle(media: string, selector: string): Record<string, string> {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: Record<string, string> = {};
  for (let at = src.indexOf(`@media ${media} {`); at >= 0; at = src.indexOf(`@media ${media} {`, at + 1)) {
    let i = src.indexOf('{', at);
    const from = i + 1;
    for (let depth = 0; i < src.length; i++) {
      if (src[i] === '{') depth++;
      if (src[i] === '}' && --depth === 0) break;
    }
    for (const [, head, body] of src.slice(from, i).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!head.split(',').some((x) => x.trim() === selector)) continue;
      for (const line of body.split(';')) {
        const k = line.indexOf(':');
        if (k > 0) out[line.slice(0, k).trim()] = line.slice(k + 1).trim();
      }
    }
  }
  return out;
}

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  store.reset();
  localStorage.clear();
  sent.length = 0;
  left = 0;
});

describe('2D pieces', () => {
  const TILE = 50;
  const CORNER = 80;
  const NAME_TOP = 30;
  /** jsdom has no layout: tile n sits 100 px after tile n − 1, corners are bigger, names start at 30 px. */
  const layout = () =>
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const tile = this.closest<HTMLElement>('.tile[data-pos]');
      const rect = (left: number, top: number, w: number, h: number) =>
        ({ left, top, width: w, height: h, right: left + w, bottom: top + h, x: left, y: top, toJSON: () => null }) as DOMRect;
      if (!tile) return rect(0, 0, 0, 0);
      const pos = Number(tile.dataset.pos);
      const size = D.board[pos].type === 'corner' ? CORNER : TILE;
      if (this === tile) return rect(pos * 100, 0, size, size);
      return this.classList.contains('tile-name') ? rect(pos * 100, NAME_TOP, size, 15) : rect(0, 0, 0, 0);
    });
  const piece = (i: number) => {
    const el = document.querySelectorAll<HTMLElement>('.piece-2d')[i];
    const [, x, y] = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(el.style.transform)!.map(Number);
    return { x, y, size: parseFloat(el.style.width), tile: Math.floor((x + parseFloat(el.style.width) / 2) / 100) };
  };

  it('walk tile by tile — "teleport ra ô tung ra xúc xắc"', async () => {
    layout();
    const r = room(['Một', 'Hai']);
    const before = start();
    store.set({ room: r, conn: 'connected' });
    receive(before);
    const view = (s: GameState) => <Board state={publicView(s)} room={r} onTile={() => undefined} />;
    const ui = render(view(before));
    expect(piece(0).tile).toBe(0);

    vi.useFakeTimers();
    const mover = before.players[before.turn.current].id;
    const index = before.players.findIndex((p) => p.id === mover);
    const after = structuredClone(before);
    after.players[index].position = 6;
    receive(after, [
      { type: 'diceRolled', player: mover, dice: [2, 4], purpose: 'normal' },
      { type: 'moved', player: mover, from: 0, to: 6, steps: 6 },
    ]);
    ui.rerender(view(after));
    const seen = [piece(index).tile];
    for (let i = 0; i < 80; i++) {
      await act(async () => void (await vi.advanceTimersByTimeAsync(40)));
      const at = piece(index).tile;
      if (at !== seen.at(-1)) seen.push(at);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('all one size, corners too, and never over the tile name — "icon cái to cái nhỏ", "nhân vật đè lên tên ô"', () => {
    layout();
    const s = start((st) => {
      st.players[0].position = 10; // a corner
      st.players[1].position = 11;
    });
    const r = room(['Một', 'Hai']);
    store.set({ room: r, conn: 'connected' });
    receive(s);
    render(<Board state={publicView(s)} room={r} onTile={() => undefined} />);
    expect(D.board[10].type).toBe('corner');
    expect(piece(0).size).toBe(piece(1).size);
    for (const p of [piece(0), piece(1)]) expect(Math.round(p.y) >= 0 && p.y <= NAME_TOP).toBe(true);
    const roomy = piece(1);
    // Enough room above the name on this tile: the piece ends above it.
    if (roomy.size + 2 <= NAME_TOP) expect(roomy.y + roomy.size).toBeLessThanOrEqual(NAME_TOP);
  });
});

describe('3D pieces', () => {
  it('the ring around the feet stops above the tile name where the tile has room — "nhân vật đè lên tên ô"', () => {
    const tile = { y: 30, h: 61 };
    const top = tile.y - tile.h / 2;
    for (const nameTop of [20, 32, 45, 60]) {
      for (const ring of [4, 8, 14]) {
        for (const rise of [0, 12, 24]) {
          const feet = feetLine({ ...tile, nameTop }, ring, rise);
          if (nameTop - top >= rise + ring + 2) expect(feet + ring).toBeLessThan(nameTop);
          // Never off its own tile: that put the piece on the tile above.
          expect(feet - rise).toBeGreaterThanOrEqual(top);
          expect(feet + ring).toBeLessThanOrEqual(top + tile.h);
        }
      }
    }
  });
});

describe('side panel', () => {
  const game = (names: string[], clock: { kind: string; deadline: number } | null, mutate?: (s: GameState) => void) => {
    const r = room(names);
    const s = start(mutate);
    store.set({ room: r, conn: 'connected' });
    receive(s, [], clock);
    render(<Game room={r} />);
  };
  const labels = () => [...document.querySelectorAll('.side-actions > *')].map((b) => b.textContent);

  it('Tài sản · Giao dịch · Nhân vật keep their places whatever the clock shows — "tài sản tự xuống dòng"', () => {
    const clocks = [null, { kind: 'roll', deadline: Date.now() + 9_000 }, { kind: 'end', deadline: Date.now() + 130_000 }];
    for (const clock of clocks) {
      game(['Một', 'Hai'], clock);
      expect(labels()).toEqual([t.board.assets, t.board.trade, t.characters.button]);
      // The clock has a box of its own, there even between clocks, so nothing beside it moves.
      const status = document.querySelector('.side-status')!;
      expect(status.children[1].className).toBe('side-clock');
      expect(document.querySelector('.side-actions .clock')).toBeNull();
      cleanup();
    }
    expect(style('.side-actions')).toMatchObject({ display: 'grid', 'grid-template-columns': 'repeat(3, 1fr)' });
    expect(style('.side-status')).toMatchObject({ display: 'grid', 'grid-auto-flow': 'column' });
    expect(style('.side-actions button')['white-space']).toBe('nowrap');
  });

  it('a bankrupt player keeps the three buttons, greyed out', () => {
    game(['Một', 'Hai'], null, (s) => void (s.players[0].bankrupt = true));
    expect(labels()).toHaveLength(3);
    expect((document.querySelector('[data-coach="assets"]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('long names are cut with "…", the full name on hover — "tên dài bị tràn"', () => {
    game([LONG, 'Hai'], null);
    const name = [...document.querySelectorAll<HTMLElement>('.player .pname')].find((x) => x.textContent === LONG)!;
    expect(name.title).toBe(LONG);
    expect(style('.pname')).toMatchObject({ overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap', 'max-width': '100%' });
  });

  it('the room code is on screen during the game, to come back with — "mã phòng hiển thị trong game"', async () => {
    const write = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: write } });
    game(['Một', 'Hai'], null);
    fireEvent.click(screen.getByText('ABC234'));
    await vi.waitFor(() => expect(write).toHaveBeenCalledWith(expect.stringContaining('room=ABC234')));
    vi.unstubAllGlobals();
  });
});

describe('layout rules', () => {
  it('the side column keeps its width when its own scrollbar comes and goes (the log lost its last line)', () => {
    expect(style('.side').overflow).toBe('auto');
    expect(style('.side')['scrollbar-gutter']).toBe('stable');
  });

  it('Song nhân vật: the corner portrait has room of its own, it does not cover the name next to it', () => {
    const px = (v: string | undefined) => parseFloat(v ?? '0');
    const overhang = -px(style('.token-second').right);
    expect(overhang).toBeGreaterThan(0);
    expect(px(style('.token-pair')['margin-right'])).toBeGreaterThan(overhang);
  });

  it('phones: the strip with the last card sits just above the tools, clear of the dice that land in the middle', () => {
    const strip = /\.board-center \.card-flip \{([^}]*)\}/.exec(css.replace(/\/\*[\s\S]*?\*\//g, ''))![1];
    const [top, , bottom] = /margin: (\S+) (\S+) (\S+);/.exec(strip)!.slice(1);
    expect(top).toBe('auto');
    expect(parseFloat(bottom)).toBeGreaterThanOrEqual(46); // the tools are 36px high, 10px from the edge
  });
});

describe('log and chat', () => {
  /** jsdom has no layout: give the list a height, and `end` as its scroll position at the newest line. */
  const tall = (el: HTMLElement) => {
    let height = 0;
    Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => height });
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => 180 });
    return (h: number) => (height = h);
  };
  const open = () => {
    const r = room(['Một', 'Hai']);
    const s = start();
    store.set({ room: r, conn: 'connected' });
    receive(s);
    render(<Game room={r} />);
    return s;
  };
  const turns = (n: number): GameEvent[] => Array.from({ length: n }, () => ({ type: 'turnStarted', player: 'u2', turn: 1 }));

  it('the log keeps following once it is full (300 lines) — it used to stop in the middle of long games', () => {
    const s = open();
    act(() => receive(s, turns(320)));
    const box = document.querySelector<HTMLElement>('.log .scroll')!;
    const grow = tall(box);
    grow(6000);
    act(() => receive(s, turns(1)));
    expect(box.scrollTop).toBe(6000);
  });

  it('so does the chat after 100 messages', () => {
    open();
    const say = (i: number) => store.set((s) => ({ chat: [...s.chat, { from: 'u2', spectator: false, text: `câu ${i}`, at: i }].slice(-100) }));
    act(() => Array.from({ length: 120 }, (_, i) => say(i)));
    const box = document.querySelector<HTMLElement>('.chat .scroll')!;
    const grow = tall(box);
    grow(2500);
    act(() => say(121));
    expect(box.scrollTop).toBe(2500);
  });

  it('reading older lines is not interrupted by new ones', () => {
    const s = open();
    act(() => receive(s, turns(50)));
    const box = document.querySelector<HTMLElement>('.log .scroll')!;
    const grow = tall(box);
    grow(1000);
    act(() => receive(s, turns(1)));
    box.scrollTop = 200;
    fireEvent.scroll(box);
    grow(1020);
    act(() => receive(s, turns(1)));
    expect(box.scrollTop).toBe(200);
    // Back at the end: it follows again.
    box.scrollTop = 1020 - 180;
    fireEvent.scroll(box);
    grow(1040);
    act(() => receive(s, turns(1)));
    expect(box.scrollTop).toBe(1040);
  });

  it('opening the drawer on a phone shows the newest lines', () => {
    const s = open();
    act(() => receive(s, turns(50)));
    const box = document.querySelector<HTMLElement>('.log .scroll')!;
    tall(box)(900);
    act(() => void fireEvent.click(document.querySelector('.drawer-toggle')!));
    expect(box.scrollTop).toBe(900);
  });
});

describe('buttons that cannot be taken back', () => {
  const playing = (mutate?: (s: GameState) => void) => {
    const r = room(['Một', 'Hai']);
    const s = start(mutate);
    store.set({ room: r, conn: 'connected' });
    receive(s);
    render(<Game room={r} />);
  };

  it('"Rời phòng" in a game asks first: it sits next to the surrender and sound buttons', () => {
    playing();
    fireEvent.click(screen.getByText(t.lobby.leave));
    expect(left).toBe(0);
    fireEvent.click(screen.getByText(t.leave.stay));
    expect(left).toBe(0);
    fireEvent.click(screen.getByText(t.lobby.leave));
    fireEvent.click(screen.getByText(t.leave.confirm));
    expect(left).toBe(1);
  });

  const owing = (amount: number, mutate?: (s: GameState) => void) =>
    playing((s) => {
      s.players[0].cash = 10;
      mutate?.(s);
      s.pending = { type: 'liquidation', player: 'u1', task: { type: 'pay', player: 'u1', to: { kind: 'bank' }, amount, kind: 'fee', reason: 'TAX1' } } as never;
    });

  it('bankruptcy asks first', () => {
    owing(500);
    fireEvent.click(screen.getByText(t.act.bankrupt));
    expect(sent.filter((x) => x.type === 'action')).toEqual([]);
    expect(screen.getByText(t.act.bankruptBody)).toBeTruthy();
    fireEvent.click(screen.getByText(t.act.bankruptConfirm));
    expect(sent).toContainEqual({ type: 'action', payload: { type: 'declareBankruptcy' } });
  });

  it('with enough land to pay, the button says what it really does: sell and mortgage, and play on', () => {
    owing(60, (s) => void (s.ownables.P21.owner = 'u1'));
    expect(screen.queryByText(t.act.bankrupt)).toBeNull();
    fireEvent.click(screen.getByText(t.act.autoRaise));
    expect(sent.filter((x) => x.type === 'action')).toEqual([]);
    fireEvent.click(screen.getByText(t.act.autoRaiseConfirm));
    expect(sent).toContainEqual({ type: 'action', payload: { type: 'declareBankruptcy' } });
  });
});

describe('auctions', () => {
  const auction = (highBidder: string | null, mutate?: (s: GameState) => void) => {
    const r = room(['Một', 'Hai']);
    const s = start((st) => {
      st.pending = { type: 'auction', propertyId: 'P05', highBid: highBidder ? 100 : 0, highBidder, eligible: ['u1', 'u2'] } as never;
      mutate?.(st);
    });
    store.set({ room: r, conn: 'connected' });
    receive(s, [], { kind: 'auction', deadline: Date.now() + 5000 });
    render(<Game room={r} />);
  };

  it('whoever leads cannot raise their own bid by mistake', () => {
    auction('u1');
    expect(screen.getByText(t.act.leading)).toBeTruthy();
    expect(screen.queryByText(t.act.bid)).toBeNull();
    cleanup();
    auction('u2');
    expect(screen.getByText(t.act.bid)).toBeTruthy();
  });

  it('the bid buttons come before the advice on the land: five seconds leave no time to scroll on a phone', () => {
    auction('u2');
    const advice = document.querySelector('.decision .land-advice')!;
    const button = screen.getByText(t.act.pass);
    expect(button.compareDocumentPosition(advice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('"Không trả giá" tells the table not to wait; the next tile asks again', () => {
    auction('u2');
    fireEvent.click(screen.getByText(t.act.pass));
    expect(sent).toContainEqual({ type: 'pass', payload: undefined });
    expect(screen.queryByText(t.act.bid)).toBeNull();
    expect(screen.getByText(t.act.passed)).toBeTruthy();
    const next = start((st) => void (st.pending = { type: 'auction', propertyId: 'P06', highBid: 0, highBidder: null, eligible: ['u1', 'u2'] }));
    act(() => receive(next, [], { kind: 'auction', deadline: Date.now() + 5000 }));
    expect(screen.getByText(t.act.bid)).toBeTruthy();
  });

  it('nor a teammate’s, with one wallet for the team', () => {
    auction('u2', (s) => s.players.forEach((p) => (p.team = 0)));
    expect(screen.getByText(t.act.teamLeading('Hai'))).toBeTruthy();
    expect(screen.queryByText(t.act.bid)).toBeNull();
  });
});

describe('results', () => {
  it('name everyone who played, also those who have left the room since — "Người chơi 2" became "u2"', () => {
    const inGame = room(['Một', 'Hai', 'Ba']);
    const over = { winner: 'u3', ranking: [{ player: 'u3', score: 900 }, { player: 'u2', score: 500 }, { player: 'u1', score: 100 }], seed: 1 };
    const lobby = { ...inGame, phase: 'lobby' as const, seats: inGame.seats.filter((x) => x.id === 'u1') };
    store.set({ room: lobby, lastResult: { over, state: null, room: inGame } });
    render(<GameOver room={lobby} />);
    expect(screen.getByText(t.over.winner('Ba'))).toBeTruthy();
    const rows = [...document.querySelectorAll('.ranking tbody tr')].map((x) => x.textContent);
    expect(rows[0]).toContain('Ba');
    expect(rows[1]).toContain('Hai');
    const colours = [...document.querySelectorAll<HTMLElement>('.ranking .token')].map((x) => x.style.background || x.getAttribute('style'));
    expect(new Set(colours).size).toBe(3);
  });
});

describe('board on small screens', () => {
  it('a tile never grows past its cell: long names are clipped, not pushed over the next tile — "các ô bị đè vào nhau"', () => {
    // A grid column of 1fr grows to its content unless the item clips it.
    expect(style('.tile').overflow).toBe('hidden');
    expect(style('.board')['grid-template-columns']).toContain('1fr');
  });

  it('the deck line stays clear of the board buttons — "Hanoi Even" cut off by the 3D button on a tablet', () => {
    const px = (v: string | undefined) => parseFloat(v ?? 'NaN');
    const narrow = '(max-width: 900px), (pointer: coarse)';
    const gap = px(style('.board-tools').gap);
    const button = Math.max(px(style('.board-tools button')['min-width']), px(mediaStyle(narrow, '.board-tools button')['min-width']));
    // A mouse on a wide screen: the 3D button alone.
    expect(px(style('.decks')['padding-inline'])).toBeGreaterThanOrEqual(button);
    // Narrow or touch screens add the two zoom buttons.
    expect(mediaStyle(narrow, '.board-tools .zoom').display).toBe('inline-block');
    expect(px(mediaStyle(narrow, '.decks')['padding-inline'])).toBeGreaterThanOrEqual(3 * button + 2 * gap);
  });

  /** Every tile between the corners of a board, as the size of its name sees it. */
  const tilesOf = (d: (typeof BOARDS)[keyof typeof BOARDS]): TileText[] =>
    d.board
      .map((tile) => ({ tile, def: d.ownables[tile.ref], side: tileCell(tile.position, d.board.length).side }))
      .filter((x) => x.side !== 'corner')
      .map(({ tile, def, side }) => ({ name: tile.name, wide: side === 'left' || side === 'right', band: !!def?.group, price: !!def }));

  it('every tile of every board keeps room for its picture, its whole name and its price — "icon tự nhiên bị nhỏ quá, giá tiền bị cắt mất"', () => {
    for (const d of Object.values(BOARDS)) {
      for (const x of tilesOf(d)) {
        const size = nameSize(x);
        expect(pictureRoom(x, size), x.name).toBeGreaterThanOrEqual(TILE.picture[x.wide ? 'wide' : 'tall']);
        // Infinity: a word ("Keangnam") would run over the sides.
        expect(nameLines(x, size), x.name).toBeLessThanOrEqual(4);
      }
    }
    const keangnam = tilesOf(BOARDS.standard).find((x) => x.name.startsWith('Keangnam'))!;
    expect(nameLines(keangnam, TILE.names[0])).toBe(Infinity);
    expect(nameSize(keangnam)).toBeLessThan(TILE.names[0]);
  });

  it('a money label stays on the board: past its right edge the frame grew scroll bars and the whole board shrank, above the top row it was cut off', () => {
    const board = { left: 50, top: 20, width: 600, height: 600 };
    const wide = 90; // the label, px
    const spot = (left: number, top: number, width: number, height: number) => {
      const s = labelSpot({ left, top, width, height }, board);
      const [x, y] = s.translate.split(' ').map(parseFloat);
      const from = (parseFloat(s.left) / 100) * board.width + (x / 100) * wide;
      return { from, to: from + wide, top: s.top, above: y === -100 };
    };
    const right = spot(50 + 544, 300, 52, 34);
    expect(right.to).toBeLessThanOrEqual(board.width);
    expect(right.above).toBe(true);
    const left = spot(54, 300, 52, 34);
    expect(left.from).toBeGreaterThanOrEqual(0);
    // Top row: under the tile instead of above it.
    const upper = spot(300, 24, 34, 54);
    expect(upper).toMatchObject({ above: false, top: 24 - 20 + 54 });
    // The middle of the bottom row: centred over the tile.
    const lower = spot(333, 566, 34, 54);
    expect(lower.from + wide / 2).toBeCloseTo(300, 0);
  });

  it('the styles of a tile keep to the shares its name was measured with', () => {
    const share = (v: string | undefined) => parseFloat(/var\(--cell\) \* ([\d.]+)/.exec(v ?? '')?.[1] ?? 'NaN');
    expect(share(style('.board .tile').padding)).toBe(TILE.pad);
    expect(share(style('.board .tile')['padding-bottom'])).toBe(TILE.foot);
    expect(share(style('.board .tile')['font-size'])).toBe(TILE.names[0]);
    expect(parseFloat(style('.board .tile')['line-height'])).toBe(TILE.line);
    expect(share(style('.board .tile-band').height)).toBe(TILE.band.tall);
    for (const side of ['left', 'right']) expect(share(style(`.board .tile-${side} .tile-band`).height)).toBe(TILE.band.wide);
    for (const part of ['band', 'art']) expect(share(style(`.board .tile-${part}`)['margin-bottom'])).toBe(TILE.gap);
    expect(parseFloat(style('.board .tile')['--price'])).toBe(TILE.price);
    // The size worked out for a name is the one it is set in.
    const r = room(['Một', 'Hai']);
    store.set({ room: r, conn: 'connected' });
    const s = start((st) => void (st.ownables.P17.owner = 'u1'));
    receive(s);
    render(<Board state={publicView(s)} room={r} onTile={() => undefined} />);
    const name = screen.getByText('Keangnam Landmark 72');
    expect(name.style.getPropertyValue('--k')).toBe(String(nameSize({ name: 'Keangnam Landmark 72', wide: false, band: true, price: true })));
    // Up the sides the price has a place of its own beside the picture, until the tile is bought.
    expect(document.querySelectorAll('.tile-priced').length).toBe(document.querySelectorAll('.tile-price').length);
    expect(name.closest('.tile')!.className).not.toContain('tile-priced');
  });
});

describe('pop-ups', () => {
  it('are solid: the board behind does not show through the text — "giao diện chồng chéo đè lên nhau"', () => {
    expect(style('.modal').background).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('buying land shows a claimed plot, not a house — "mua đất mà hiện căn nhà"', () => {
    const r = room(['Một', 'Hai']);
    const s = start((st) => void (st.ownables.P01.owner = 'u1'));
    store.set({ room: r, conn: 'connected' });
    receive(s);
    render(<Board state={publicView(s)} room={r} onTile={() => undefined} />);
    act(() => receive(s, [{ type: 'purchased', player: 'u1', propertyId: 'P01', price: 60 }]));
    const pop = document.querySelector('.celebration')!;
    expect(pop.textContent).toContain(t.celebrate.bought('Một', D.ownables.P01.name, true));
    expect(pop.querySelector('.celebration-flag')).not.toBeNull();
    act(() => void fireEvent.click(pop));
    act(() => receive(s, [{ type: 'built', player: 'u1', propertyId: 'P01', hotel: false }]));
    expect(document.querySelector('.celebration .celebration-flag')).toBeNull();
  });
});

describe('pop-ups when moves follow each other', () => {
  const roll = { type: 'diceRolled', player: 'u2', dice: [6, 5], purpose: 'normal' };
  const moved = { type: 'moved', player: 'u2', from: 0, to: 11, steps: 11 };
  const built = (propertyId: string) => ({ type: 'built', player: 'u2', propertyId, hotel: false });
  const pop = () => document.querySelector('.celebration');
  const later = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const table = (board3d = false) => {
    vi.useFakeTimers();
    const r = room(['Một', 'Hai']);
    const s = start();
    store.set({ room: r, conn: 'connected', board3d });
    receive(s);
    return { r, s };
  };

  it('3D: a throw is spelled out although the next update comes before the dice have landed', () => {
    const { r, s } = table(true);
    render(<DiceResult room={r} />);
    act(() => receive(s, [roll, moved]));
    later(DICE_MS - 300);
    expect(document.querySelector('.dice-result')).toBeNull();
    act(() => receive(s, [{ type: 'purchased', player: 'u2', propertyId: 'P01', price: 60 }]));
    later(300);
    expect(document.querySelector('.dice-result')!.textContent).toBe(t.diceResult('Hai', [6, 5], 11));
  });

  it('"mua đất" leaves for good when the next piece sets off; it used to come back afterwards', () => {
    const { r, s } = table();
    render(<Celebration state={publicView(s)} room={r} />);
    act(() => receive(s, [{ type: 'purchased', player: 'u2', propertyId: 'P01', price: 60 }]));
    expect(pop()).not.toBeNull();
    later(1000);
    act(() => store.set({ animUntil: Date.now() + 2000 }));
    expect(pop()).toBeNull();
    later(2100);
    expect(pop()).toBeNull();
  });

  it('houses built one after another: the pop-up keeps up with the latest', () => {
    const { r, s } = table();
    render(<Celebration state={publicView(s)} room={r} />);
    for (const id of ['P03', 'P04', 'P05']) {
      act(() => receive(s, [built(id)]));
      later(50);
      expect(pop()!.textContent, id).toContain(D.ownables[id].name);
      later(750);
    }
    later(5000);
    expect(pop()).toBeNull();
  });

  it('the card to draw waits for the piece; it flashed up as the dice were thrown', () => {
    const { r, s } = table();
    s.pending = { type: 'revealCard', player: 'u2', deck: 'chance', cardId: 'CH01' } as GameState['pending'];
    render(<CardDraw state={publicView(s)} room={r} />);
    act(() => receive(s, [roll, moved]));
    expect(document.querySelector('.card-draw')).toBeNull();
    later(200);
    expect(document.querySelector('.card-big.face-down')).not.toBeNull();
  });

  it('a card lying face up makes way for the next throw', () => {
    const { r, s } = table();
    render(<CardDraw state={publicView(s)} room={r} />);
    act(() => receive(s, [{ type: 'cardDrawn', player: 'u2', cardId: 'CH01' }]));
    expect(document.querySelector('.card-big.face-up')).not.toBeNull();
    act(() => receive(s, [{ type: 'turnStarted', player: 'u1' }]));
    expect(document.querySelector('.card-big.face-up')).not.toBeNull();
    act(() => receive(s, [roll, moved]));
    expect(document.querySelector('.card-big.face-up')).toBeNull();
  });
});

describe('pop-ups on phones', () => {
  /** Rules with a `scale` (phones shrink the pop-ups), in any @media block. */
  const shrunk = () => {
    const out = new Set<string>();
    for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/(^|[;\s])scale:/.test(m[2])) m[1].split(',').forEach((x) => out.add(x.trim()));
    }
    return [...out].filter((x) => /^\.[\w-]+$/.test(x));
  };

  it('stay centred: `scale` also shrinks a translate(-50%) inside `transform`, which pushed them off the screen', () => {
    const names = shrunk();
    expect(names).toEqual(expect.arrayContaining(['.celebration', '.card-draw', '.arrest', '.sicbo-result', '.dice-result']));
    for (const name of names) {
      const s = style(name);
      expect(s.transform ?? '', name).not.toContain('translate');
      const frames = /^[\w-]+/.exec(s.animation ?? '')?.[0];
      const block = frames ? new RegExp(`@keyframes ${frames} \\{[\\s\\S]*?\\n\\}`).exec(css)?.[0] : '';
      expect(block ?? '', `${name} / ${frames}`).not.toContain('translate(-50%');
    }
    expect(style('.celebration').translate).toBe('-50% -50%');
  });
});

describe('light first load', () => {
  it('three.js is only fetched on demand: nothing the page starts with imports it', () => {
    const files = import.meta.glob('../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const resolve = (from: string, spec: string) => {
      const path = new URL(spec, `http://x/${from.replace('../', '')}`).pathname.slice(1);
      return ['', '.ts', '.tsx', '/index.ts'].map((ext) => `../${path}${ext}`).find((f) => f in files);
    };
    const seen = new Set<string>();
    const heavy: string[] = [];
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      // Static imports and re-exports; `import type` and import() do not load the module up front.
      for (const m of files[file].matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'"]*?from\s+)?['"]([^'"]+)['"]/gm)) {
        if (m[1] === 'three' || m[1].startsWith('three/')) heavy.push(file);
        else if (m[1].startsWith('.')) {
          const next = resolve(file, m[1]);
          if (next) visit(next);
        }
      }
    };
    visit('../src/main.tsx');
    expect(seen.size).toBeGreaterThan(25);
    expect(heavy).toEqual([]);
  });
});

describe('itch.io build', () => {
  it('copies the invite link even where the frame refuses the clipboard', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: async () => Promise.reject(new Error('NotAllowedError')) } });
    let copied = '';
    document.execCommand = ((cmd: string) => {
      const el = document.querySelector('textarea')!;
      copied = cmd === 'copy' ? el.value.slice(el.selectionStart, el.selectionEnd) : '';
      return true;
    }) as typeof document.execCommand;
    expect(await copyText('https://x.example/?room=ABC234')).toBe(true);
    expect(copied).toBe('https://x.example/?room=ABC234');
    expect(document.querySelector('textarea')).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('texts and art', () => {
  it('Mua đứt says it cannot complete a colour group — "thiếu phần không mua được đất hoàn thiện màu"', () => {
    for (const players of [2, 4, 6, 8]) {
      const text = JSON.stringify(describeCharacter('C01', players));
      expect(text, `${charName('C01')}, ${players} players`).toContain('không được mua ô làm bạn đủ bộ màu');
    }
  });

  it('"Cách chơi" teaches the building rule of the game: 2 of 3 tiles are enough for the first house', () => {
    const early = D.economy.earlyBuild!;
    const text = t.home.howToText.join(' ');
    expect(text).toContain(`${early.minGroupSize - early.missing}/${early.minGroupSize} ô`);
    expect(text).toMatch(/đủ bộ/);
  });

  it('a skill in force says in Vietnamese what it does and to whom — the board read "stream_fundraiser"', () => {
    const effects: Record<string, object> = {
      stream_fundraiser: { rentShare: 0.2 },
      block_rent: { target: 'u2' },
      rent_multiplier: { groups: ['brown'], multiplier: 2 },
      flood: { side: 1, rate: 0.5, ownBonus: 0.5 },
      promote: {},
      concert: { propertyId: 'P01', ticket: 30 },
      close_tile: { propertyId: 'P01' },
      burn_luck: { rate: 0.3 },
    };
    // Everything a skill puts on the board is covered here.
    const inEngine = [...engineSource.matchAll(/goOnAir\(c, role\.id, p, \{ type: '(\w+)'/g)].map((m) => m[1]);
    expect(inEngine.sort()).toEqual(Object.keys(effects).sort());
    const s = start((x) => {
      x.activeEffects = Object.entries(effects).map(([type, rest], uid) => ({
        uid,
        source: { kind: 'skill', character: 'C18' },
        activator: 'u1',
        effect: { type, ...rest } as never,
        exempt: [],
        ...(type === 'flood' ? { turns: 2 } : {}),
        ...(type === 'promote' ? { untilUsed: true as const } : {}),
      }));
    });
    const r = room(['Một', 'Hai']);
    store.set({ room: r, conn: 'connected' });
    receive(s);
    const { container } = render(<Game room={r} />);
    // In the middle of the board, and under the decision where the board is too small for it.
    for (const where of ['.board-center .effects', '.effects-strip']) {
      const lines = [...container.querySelectorAll(`${where} .effect`)].map((x) => x.textContent);
      expect(lines, where).toHaveLength(8);
      for (const line of lines) expect(line).not.toMatch(/_|undefined|NaN/);
      expect(lines[0]).toContain(t.board.fundraiser('Một', 0.2));
      expect(lines[0]).toContain(t.board.until('Một'));
      expect(lines[1]).toContain(t.board.blockRent('Hai'));
      // How long each goes on: several of his turns, or until it happens.
      expect(lines[3]).toContain(t.board.flood('cạnh trái', 0.5, 0.5, 'Một'));
      expect(lines[3]).toContain(t.board.untilTurns('Một', 2));
      expect(lines[4]).toContain(t.board.untilUsed);
      expect(lines[5]).toContain(t.board.concert(D.ownables.P01.name, money(30), 'Một'));
      expect(lines[6]).toContain(t.board.closedTile(D.ownables.P01.name));
    }
  });

  it('the board has a shadow but no outline: with both, every 3D frame painted the whole page again', () => {
    const board = style('.board');
    expect(board['box-shadow']).toBeTruthy();
    expect(Object.keys(board).filter((k) => k.startsWith('outline'))).toEqual([]);
  });

  it('Đại Ái Tiên Tôn is a green butterfly — "xanh lá cây, ko phải xanh dương"', () => {
    const { container } = render(<Avatar character="C20" />);
    const wings = [...container.querySelectorAll('path')].map((p) => p.getAttribute('fill')).filter((f): f is string => /^#[0-9A-F]{6}$/i.test(f ?? ''));
    expect(wings.length).toBeGreaterThanOrEqual(4);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(wings[0].slice(i, i + 2), 16));
    expect(g).toBeGreaterThan(r * 1.5);
    expect(g).toBeGreaterThan(b * 1.5);
  });
});

it('phone: the line about the tile stays under the drawn card, whose top it hid', () => {
  const z = (rule: string) => Number(/z-index: (\d+)/.exec(rule)![1]);
  const line = css.slice(css.indexOf('@media (max-width: 900px) {\n  .tile-line {')).split('}')[0];
  const card = css.slice(css.indexOf('\n.card-draw {')).split('}')[0];
  expect(z(line)).toBeLessThan(z(card));
});

it('titles stay whole while the web font is missing: Georgia pulls the accent off "Tết", "tiếp"', () => {
  const fonts = style(':root')['--font-title'].split(',').map((f) => f.trim().replace(/'/g, ''));
  expect(fonts[0]).toBe('Playfair Display');
  // Checked by eye on Windows, 2026-12-29: these draw ế, ề, ấ, ố, ắ. Look before adding another.
  for (const f of fonts.slice(1)) expect(['Noto Serif', 'Cambria', 'Times New Roman', 'serif']).toContain(f);
  expect(css).not.toMatch(/font-family:[^;]*Georgia/);
});

it('results: what does not fit can be scrolled to — ranks 5 to 8 were cut off in the frame of itch', () => {
  // The dialog clips (its fireworks), so something inside it has to scroll, no taller than the window.
  expect(style('.gameover').overflow).toBe('hidden');
  expect(style('.gameover')['max-height']).toContain('100dvh');
  expect(style('.gameover')['flex-direction']).toBe('column');
  expect(style('.over-body')).toMatchObject({ 'overflow-y': 'auto', 'min-height': '0' });
  // "14.280 tỷ" on one line.
  expect(style('.over-table td:not(.who)')['white-space']).toBe('nowrap');

  const ids = Array.from({ length: 8 }, (_, i) => `u${i + 1}`);
  const over = { winner: 'u1', ranking: ids.map((player, i) => ({ player, score: 800 - i })), seed: 1 };
  const table = room(ids);
  store.set({ room: { ...table, phase: 'lobby' }, lastResult: { over, state: null, room: table } });
  render(<GameOver room={{ ...table, phase: 'lobby' }} />);
  const body = document.querySelector('.gameover > .over-body')!;
  expect(body.querySelectorAll('.ranking tbody tr')).toHaveLength(8);
  expect(body.contains(screen.getByText(t.over.toLobby))).toBe(true);
  expect(mediaStyle('(max-width: 600px)', '.over-table tr').display).toBe('grid');
});
