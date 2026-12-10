/**
 * Display bugs that reached players, one test each (what they said is quoted). Bugs
 * whose tests live next to the feature are listed in docs/bug-tests.md.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createGame, publicView, type GameEvent, type GameState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Avatar } from '../src/art/icons';
import { Board } from '../src/components/Board';
import { charName, describeCharacter, t } from '../src/i18n/vi';
import { hasLongWord } from '../src/lib/board';
import { D } from '../src/lib/gameData';
import { feetLine } from '../src/three/boardScene';
import { setViewMode } from '../src/lib/viewPref';
import { copyText } from '../src/net/connection';
import type { RoomView } from '../src/net/protocol';
import { Game } from '../src/screens/Game';
import { receiveGame, store } from '../src/store';
import css from '../src/styles.css?raw';

vi.mock('../src/net/connection', async (original) => ({
  ...(await original<typeof import('../src/net/connection')>()),
  send: () => undefined,
  act: () => undefined,
}));

const LONG = 'Nguyễn Hoàng Phương Anh Siêu Cấp Vip Pro';
const room = (names: string[]): RoomView => ({
  code: 'ABC234',
  phase: 'playing',
  settings: { mode: 'classic', board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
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

beforeEach(() => setViewMode('2d'));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  store.reset();
  localStorage.clear();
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
  it('the ring around the feet stops above the tile name — "nhân vật đè lên tên ô"', () => {
    for (const nameTop of [20, 32, 45, 60]) {
      for (const ring of [4, 8, 14]) {
        expect(feetLine({ y: 30, h: 61, nameTop }, ring) + ring).toBeLessThan(nameTop);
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

describe('board on small screens', () => {
  it('a tile never grows past its cell: long names are clipped, not pushed over the next tile — "các ô bị đè vào nhau"', () => {
    // A grid column of 1fr grows to its content unless the item clips it.
    expect(style('.tile').overflow).toBe('hidden');
    expect(style('.board')['grid-template-columns']).toContain('1fr');
  });

  it('a name with one long word is set smaller, so "Keangnam" stays inside its tile', () => {
    expect(hasLongWord('Keangnam Landmark 72')).toBe(true);
    expect(hasLongWord('Hồ Gươm')).toBe(false);
    expect(parseFloat(style('.board .tile-name.long')['font-size'])).toBeLessThan(0.9);
    const r = room(['Một', 'Hai']);
    store.set({ room: r, conn: 'connected' });
    const s = start();
    receive(s);
    render(<Board state={publicView(s)} room={r} onTile={() => undefined} />);
    expect(screen.getByText('Keangnam Landmark 72').className).toContain('long');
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
      expect(text, `${charName('C01')}, ${players} players`).toContain('không được mua ô làm bạn đủ nhóm màu');
    }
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
