/** Small screens: the buttons of a decision must not wait below the edge of the screen. */
import { act, cleanup, render } from '@testing-library/react';
import { createGame, publicView } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { keepInSight } from '../src/lib/inSight';
import type { RoomView } from '../src/net/protocol';
import { receiveGame, store } from '../src/store';

/** What an iPhone 375px wide leaves between Safari's bars. */
const HEIGHT = 635;
const page = document.documentElement;
let resized: () => void;
let stop: () => void = () => undefined;

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: () => void) {
      resized = cb;
    }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal('innerHeight', HEIGHT);
  page.scrollTo = ((o: ScrollToOptions) => void (page.scrollTop = o.top!)) as never;
});
afterEach(() => {
  stop();
  cleanup();
  store.reset();
  document.body.innerHTML = '';
  page.scrollTop = 0;
  vi.unstubAllGlobals();
});

/** A decision between these two heights of the page; `html` is what it shows. */
function decision(top: number, bottom: number, html = '<button>Mua</button>', attrs = '') {
  document.body.innerHTML = `<div class="side"><div class="asking"><section class="decision" ${attrs}>${html}</section></div></div>`;
  const panel = document.querySelector<HTMLElement>('.decision')!;
  const side = document.querySelector<HTMLElement>('.side')!;
  const place = { top, bottom };
  panel.getBoundingClientRect = () => {
    const by = page.scrollTop + side.scrollTop;
    return { top: place.top - by, bottom: place.bottom - by } as DOMRect;
  };
  stop = keepInSight(document.querySelector<HTMLElement>('.asking')!);
  return { panel, side, place };
}

describe('the decision stays in sight on a phone', () => {
  it('a purchase whose buttons are below the edge: just far enough down, and back up once it is answered', () => {
    const { panel } = decision(530, 750);
    resized();
    expect(page.scrollTop).toBe(750 + 10 - HEIGHT);
    panel.innerHTML = '<p>Đang chờ…</p>';
    resized();
    expect(page.scrollTop).toBe(0);
  });

  it('a panel that grows or shrinks meanwhile is followed', () => {
    const { place } = decision(530, 750);
    resized();
    place.bottom = 880;
    resized();
    expect(page.scrollTop).toBe(880 + 10 - HEIGHT);
    place.bottom = 590; // choosing a tile on the board: the board is needed again
    resized();
    expect(page.scrollTop).toBe(0);
  });

  it('one taller than the screen shows its beginning', () => {
    decision(530, 1400);
    resized();
    expect(page.scrollTop).toBe(530 - 10);
  });

  it('nothing moves when the buttons are in sight, when there are none, or when the player is further down in the log', () => {
    decision(530, 600);
    resized();
    expect(page.scrollTop).toBe(0);
    stop();
    decision(530, 750, '<p>Đang chờ…</p><button disabled>Mua</button>');
    resized();
    expect(page.scrollTop).toBe(0);
    stop();
    page.scrollTop = 500;
    decision(530, 750);
    resized();
    expect(page.scrollTop).toBe(500);
  });

  it('whoever scrolls by hand is not pulled back', () => {
    const { panel } = decision(530, 750);
    resized();
    window.dispatchEvent(new Event('touchmove'));
    page.scrollTop = 40;
    panel.innerHTML = '';
    resized();
    expect(page.scrollTop).toBe(40);
  });

  it('an auction stays where it is while I lead: the next bid is a second away', () => {
    const { panel } = decision(530, 850, '<button>Trả giá</button>', 'data-coach="auction"');
    resized();
    panel.innerHTML = '<p>Bạn đang dẫn</p>';
    resized();
    expect(page.scrollTop).toBe(850 + 10 - HEIGHT);
  });

  it('beside the board (a phone held sideways) the column scrolls, not the page', () => {
    const { side } = decision(230, 480);
    side.style.overflowY = 'auto';
    Object.defineProperty(side, 'clientHeight', { value: 375 });
    Object.defineProperty(side, 'scrollHeight', { value: 900 });
    side.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    side.scrollTo = ((o: ScrollToOptions) => void (side.scrollTop = o.top!)) as never;
    resized();
    expect(side.scrollTop).toBe(480 + 10 - 375);
    expect(page.scrollTop).toBe(0);
  });
});

it('every screen opens at its top: the game started with the board cut off after "Bắt đầu" at the end of the lobby', () => {
  const room = (phase: RoomView['phase']): RoomView => ({
    code: 'ABC234',
    phase,
    settings: { mode: 'classic', board: 'auto', characters: true, scholarshipFund: true, buildingLimit: true, maxPlayers: 6, allowSpectators: true, teams: 0, draft: 'pick' },
    you: 'u1',
    seats: ['Một', 'Hai'].map((name, i) => ({ id: `u${i + 1}`, name, host: i === 0, ready: true, character: null, connected: true, control: 'human', botReason: null, team: null })),
    spectators: 0,
    picking: null,
  });
  store.set({ conn: 'connected', room: room('lobby') });
  render(<App />);
  page.scrollTop = 300;
  const { state } = createGame({ players: [{ id: 'u1', character: 'C08' }, { id: 'u2', character: 'C05' }], seed: 3 });
  act(() => {
    store.set({ room: room('playing') });
    receiveGame({ state: publicView(state), events: [], clock: null });
  });
  expect(document.querySelector('.board')).toBeTruthy();
  expect(page.scrollTop).toBe(0);
  // During the game the page is the player's own.
  page.scrollTop = 200;
  act(() => receiveGame({ state: publicView(state), events: [], clock: null }));
  expect(page.scrollTop).toBe(200);
});
