/** What the board plays for what happens (lib/fx.ts), and the canvas it is played on. */
import { applyActionInPlace, botAction, createGame, dataFor, defaultData, publicView, type GameEvent, type GameState, type PublicState } from '@hanoi-monopoly/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENGINE_EVENT_TYPES_HANDLED, t } from '../src/i18n/vi';
import { cardOutcome, characterWith, coinsFor, cuesFor, EVENT_FX, SEEN_OTHERWISE, SKILL_SOUND, skillCues, skillsAtTable, type Cue } from '../src/lib/fx';
import { areaOf, FxPlayer, poseAt } from '../src/lib/fxPlayer';
import { D } from '../src/lib/gameData';
import { Pace } from '../src/lib/pace';
import { sampleUse, SCENES, sceneOf, type Scenery } from '../src/lib/scenes';
import { cardLook, SKILL_LOOK } from '../src/art/looks';
import { PRINTS } from '../src/art/prints';
import { onMood } from '../src/lib/moods';
import { hasBanner } from '../src/lib/skillSays';
import { momentsFrom } from '../src/components/Celebration';
import fxSource from '../src/lib/fx.ts?raw';
import playerSource from '../src/lib/fxPlayer.ts?raw';
import scenesSource from '../src/lib/scenes.ts?raw';
import looksSource from '../src/art/looks.ts?raw';
import bannerSource from '../src/components/BoardFx.tsx?raw';
import css from '../src/styles.css?raw';

const ev = (type: string, rest: Record<string, unknown> = {}): GameEvent => ({ type, ...rest }) as GameEvent;
const game = (lineup = ['C08', 'C05', 'C02'], seed = 3): GameState =>
  createGame({ players: lineup.map((character, i) => ({ id: `u${i + 1}`, character })), seed }).state;
const view = (s = game()): PublicState => publicView(s);
const stamps = (cues: Cue[]) => cues.filter((c) => c.kind === 'stamp');
const scenery: Scenery = { u: 50, w: 800, h: 800, tile: (p) => (typeof p === 'number' ? { x: 20 * p, y: 30 } : { x: 400, y: 400 }), many: (n) => n };
const flawless = (it: unknown) => expect(JSON.stringify(it)).not.toMatch(/undefined|NaN|null/);
/** Every number and name a cue gives the player that draws it; of a scene, all its actors. */
const sound = (cue: Cue) => (cue.kind === 'scene' ? sceneOf(cue.event, scenery, cue.state).forEach(flawless) : flawless(cue));

describe('nothing happens unseen', () => {
  it('every event of the engine is played on the board or shows somewhere else, never neither', () => {
    for (const type of ENGINE_EVENT_TYPES_HANDLED) {
      expect([type, type in EVENT_FX, type in SEEN_OTHERWISE].filter((x) => x === true), type).toHaveLength(1);
    }
  });

  it('every skill of every character has a scene, a leading picture and a card of its own', () => {
    const skills = Object.values(defaultData.characters).flatMap((c) => [c.skill, c.extraSkill].flatMap((s) => (s ? [s.type] : [])));
    for (const skill of [...skills, ...Object.keys(SKILL_SOUND)]) {
      expect(SCENES).toHaveProperty(skill);
      expect(SKILL_LOOK).toHaveProperty(skill);
    }
    const leading = Object.values(SKILL_LOOK).map((l) => l.print);
    expect(new Set(leading).size).toBe(leading.length);
    const written = Object.values(SCENES).map(String);
    expect(new Set(written).size).toBe(written.length);
  });

  it('every card has a picture; a card about one character shows whose it is', () => {
    for (const [id, card] of Object.entries(defaultData.cards)) {
      const look = cardLook(id);
      expect(look.tile !== undefined || !!look.print, id).toBe(true);
      if (look.print) expect(PRINTS, id).toHaveProperty(look.print);
      const whose = (card as { needsCharacter?: string }).needsCharacter;
      if (whose) expect(look.character, id).toBe(whose);
    }
  });

  it('woodcuts only: no emoji in the effects, on the cards or on the banners', () => {
    for (const source of [fxSource, playerSource, scenesSource, looksSource, bannerSource]) expect(source).not.toMatch(/\p{Emoji_Presentation}|\p{Regional_Indicator}|\uFE0F/u);
  });
});

describe('the scene of each skill', () => {
  const state = view(game(['C08', 'C05', 'C02', 'C10']));
  it.each(Object.keys(SCENES))('%s: pictures that exist, places that are numbers, over within three seconds', (skill) => {
    const actors = sceneOf(sampleUse(skill, 'u1', 'u2'), scenery, state);
    expect(actors.length).toBeGreaterThan(1);
    expect(actors.length).toBeLessThanOrEqual(45);
    for (const a of actors) {
      expect(PRINTS).toHaveProperty(a.print);
      expect((a.delay ?? 0) + a.ms).toBeLessThanOrEqual(3000);
      for (const k of a.keys) for (const n of Object.values(k)) expect(Number.isFinite(n), `${a.print} ${JSON.stringify(k)}`).toBe(true);
    }
  });

  it('only the skills at the table are drawn ahead', () => {
    const skills = skillsAtTable(state).map((s) => s.skill);
    expect(skills).toContain(defaultData.characters.C08.skill.type);
    expect(skills).not.toContain(defaultData.characters.C01.skill.type);
  });
});

describe('a device that cannot keep up', () => {
  const looks = (p: Pace, fps: number, n: number) => Array.from({ length: n }).forEach(() => p.look(fps, 1000));

  it('gets the light table when it is late twice in a row, not after one hiccup', () => {
    const told = vi.fn();
    const p = new Pace(told);
    looks(p, 20, 1);
    looks(p, 60, 1);
    looks(p, 20, 1);
    expect(p.light).toBe(false);
    looks(p, 20, 1);
    expect(p.light).toBe(true);
    expect(told.mock.calls).toEqual([[true]]);
  });

  it('gets everything back once it has kept up for long, and has to wait longer every time', () => {
    const p = new Pace();
    looks(p, 20, 2);
    looks(p, 60, 9);
    expect(p.light).toBe(true);
    looks(p, 60, 1);
    expect(p.light).toBe(false);
    looks(p, 20, 2);
    looks(p, 60, 19);
    expect(p.light).toBe(true);
    looks(p, 60, 1);
    expect(p.light).toBe(false);
  });
});

describe('whole games of computer players', () => {
  const skills = Object.keys(defaultData.characters);
  it.each([0, 1, 2, 3, 4, 5, 6])('every update has cues that can be drawn (%i)', (n) => {
    const s = game(skills.slice(n * 5, n * 5 + 5), 20 + n);
    const data = dataFor(s.config.board);
    for (let i = 0; i < 900 && s.status === 'playing'; i++) {
      const action = botAction(s, data);
      if (!action) break;
      const { events } = applyActionInPlace(s, action, data);
      const state = view(s);
      const { soon, then } = cuesFor(events, state, 'u1', hasBanner);
      [...soon, ...then, ...events.filter(hasBanner).flatMap((e) => skillCues(e, state))].forEach(sound);
      expect(stamps(then).length).toBeLessThanOrEqual(8);
      expect(then.filter((c) => c.kind === 'coins').length).toBeLessThanOrEqual(10);
    }
  });
});

describe('cuesFor', () => {
  it('a rent goes in coins from one piece to the other, and both feel it', () => {
    const { then } = cuesFor([ev('payment', { from: 'u1', to: { kind: 'player', id: 'u2' }, amount: 300, reason: 'rent' })], view(), 'u1', hasBanner);
    expect(then).toEqual([
      { kind: 'coins', from: { player: 'u1' }, to: { player: 'u2' }, n: coinsFor(300) },
      { kind: 'mood', player: 'u1', mood: 'hurt' },
      { kind: 'mood', player: 'u2', mood: 'cheer', delay: 550 },
    ]);
  });

  it('more money, more coins, up to a limit; a tax goes to the fund', () => {
    expect(coinsFor(10)).toBeLessThan(coinsFor(400));
    expect(coinsFor(1e9)).toBe(12);
    const { then } = cuesFor([ev('payment', { from: 'u1', to: { kind: 'fund' }, amount: 200, reason: 'tax' })], view(), 'u1', hasBanner);
    expect(then[0]).toMatchObject({ kind: 'coins', to: 'fund' });
  });

  it('stamps on one spot come one after the other', () => {
    const { then } = cuesFor([ev('stayedInJail', { player: 'u1' }), ev('skillReady', { player: 'u1', skill: 'travel' }), ev('stayedInJail', { player: 'u2' })], view(), 'u1', hasBanner);
    expect(stamps(then).map((c) => c.delay ?? 0)).toEqual([0, 650, 1300]);
  });

  it('a skill with a banner plays with its banner; one of the dice at once; a bargain where the land is', () => {
    const skill = (type: string) => cuesFor([ev('skillUsed', { player: 'u1', skill: type, propertyId: 'P01' })], view(), 'u1', hasBanner);
    expect(skill('travel')).toEqual({ soon: [], then: [] });
    expect(skill('reroll').soon.map((c) => c.kind)).toEqual(['scene', 'stamp']);
    expect(stamps(skill('flash_sale').then)[0]).toMatchObject({ at: D.ownables.P01.position });
  });

  it('the start of my turn is said to me, a ring for the others', () => {
    const turn = (player: string) => cuesFor([ev('turnStarted', { player })], view(), 'u1', hasBanner).then;
    expect(turn('u1')).toMatchObject([{ kind: 'stamp', text: t.fx.yourTurn }]);
    expect(turn('u2')).toMatchObject([{ kind: 'ring', player: 'u2' }]);
  });
});

describe('what a card did', () => {
  const pay = (from: string, to: object, amount: number, reason = 'CH05') => ev('payment', { from, to, amount, reason });

  it('sums what each player paid and got for this card only, the one who drew it first', () => {
    const events = [pay('u2', { kind: 'player', id: 'u1' }, 50), pay('u3', { kind: 'player', id: 'u1' }, 50), pay('u1', { kind: 'bank' }, 900, 'rent')];
    expect(cardOutcome(events, 'CH05', 'u1')).toEqual({ changes: [{ player: 'u1', delta: 100 }, { player: 'u2', delta: -50 }, { player: 'u3', delta: -50 }], tone: 'good' });
  });

  it('teams: one sum per wallet, and money between teammates is none', () => {
    const players = ['u1', 'u2', 'u3', 'u4'].map((id, i) => ({ id, team: i % 2 }));
    const all = ['u1', 'u2', 'u4'].map((from) => pay(from, { kind: 'player', id: 'u3' }, 50));
    expect(cardOutcome(all, 'CH05', 'u3', players)).toEqual({ changes: [{ player: 'u3', delta: 100, team: 0 }, { player: 'u2', delta: -100, team: 1 }], tone: 'good' });
  });

  it('good, bad or neither', () => {
    expect(cardOutcome([pay('u1', { kind: 'fund' }, 80)], 'CH05', 'u1').tone).toBe('bad');
    expect(cardOutcome([ev('jailed', { player: 'u1' })], 'CH05', 'u1').tone).toBe('bad');
    expect(cardOutcome([ev('cardKept', { player: 'u1' })], 'CH05', 'u1').tone).toBe('good');
    expect(cardOutcome([ev('moved', { player: 'u1' })], 'CH05', 'u1')).toEqual({ changes: [], tone: 'plain' });
  });
});

it('the banner shows the character who has the skill', () => {
  const [id, c] = Object.entries(defaultData.characters)[4];
  const state = view(game([id, 'C08', 'C02'].filter((x, i, a) => a.indexOf(x) === i)));
  expect(characterWith(state, 'u1', c.skill.type)).toBe(id);
  expect(characterWith(state, 'nobody', c.skill.type)).toBeNull();
});

describe('the 3D pop-up', () => {
  it('says with which skill the land was bought or built on; a market purchase has one too', () => {
    const moments = momentsFrom([
      ev('skillUsed', { player: 'u1', skill: 'flash_sale', propertyId: 'P01' }),
      ev('purchased', { player: 'u1', propertyId: 'P01', price: 40 }),
      ev('marketBought', { player: 'u2', propertyId: 'P02', price: 60 }),
    ]);
    expect(moments.map((m) => [m.kind, m.skill])).toEqual([['buy', 'flash_sale'], ['buy', undefined]]);
  });
});

describe('the canvas', () => {
  const drawn = vi.fn();
  /** A context that does nothing, except to count pictures. */
  const context = new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => (k in o ? o[k] : k === 'drawImage' ? drawn : k === 'measureText' ? () => ({ width: 40 }) : () => {}),
    set: (o, k: string, v) => ((o[k] = v), true),
  });
  let calm = false;
  let player: FxPlayer;
  let board: HTMLElement;
  const live = () => (player as unknown as { live: Set<unknown> }).live.size;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    vi.stubGlobal('CanvasRenderingContext2D', class {});
    vi.stubGlobal('Path2D', class {});
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: calm && q.includes('reduced-motion') }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 50, height: 60 } as DOMRect);
    drawn.mockClear();
    board = document.createElement('div');
    board.innerHTML = Array.from({ length: 40 }, (_, i) => `<div class="tile" data-pos="${i}"></div>`).join('') + '<canvas></canvas>';
    player = new FxPlayer(board.querySelector('canvas')!, { positionOf: () => 3, colorOf: () => '#123456' });
  });
  afterEach(() => {
    calm = false;
    player.dispose();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('draws while something moves, then stops asking for frames', () => {
    player.play([{ kind: 'coins', from: 'bank', to: 5, n: 6 }, { kind: 'stamp', at: 5, icon: 'bank', text: 'Thế chấp', tone: 'bad' }]);
    vi.advanceTimersByTime(300);
    expect(drawn).toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(live()).toBe(0);
    expect((player as unknown as { frame: number }).frame).toBe(0);
  });

  it('covers only the part of the board where something plays, and is gone in between', () => {
    const canvas = board.querySelector('canvas')!;
    expect(canvas.hidden).toBe(true);
    player.play([{ kind: 'ring', at: 5, player: 'u1' }]);
    vi.advanceTimersByTime(100);
    expect(canvas.hidden).toBe(false);
    expect(canvas.width).toBeLessThanOrEqual(80);
    vi.advanceTimersByTime(2000);
    expect(canvas.hidden).toBe(true);
    expect(areaOf([{ at: 0, x: 100, y: 50, size: 2 }, { at: 1, x: 10, y: 60 }], 10)).toEqual({ left: 0, top: 30, right: 120, bottom: 70 });
  });

  it('never more than ninety at once, and nothing after the board has gone', () => {
    player.play(Array.from({ length: 30 }, (): Cue => ({ kind: 'burst', at: 5, icons: ['petal'], n: 10 })));
    expect(live()).toBe(90);
    player.play([{ kind: 'stamp', at: 5, icon: 'bank', delay: 400 }]);
    player.dispose();
    drawn.mockClear();
    vi.advanceTimersByTime(5000);
    expect(live()).toBe(0);
    expect(drawn).not.toHaveBeenCalled();
  });

  it('less motion asked for: only the stamps', () => {
    calm = true;
    player.play([{ kind: 'burst', at: 5, icons: ['petal'] }, { kind: 'stamp', at: 5, icon: 'bank' }]);
    expect(live()).toBe(1);
  });

  it('tells the board which piece takes the blow', () => {
    const heard = vi.fn();
    const stop = onMood(heard);
    player.play([{ kind: 'mood', player: 'u2', mood: 'hurt', delay: 550 }]);
    vi.advanceTimersByTime(500);
    expect(heard).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(heard).toHaveBeenCalledWith('u2', 'hurt');
    stop();
  });

  it('a pose lies between its two keys', () => {
    const keys = [{ at: 0, x: 0, y: 0, alpha: 0 }, { at: 0.5, x: 10, y: 20 }, { at: 1, x: 10, y: 40, size: 3 }];
    expect(poseAt(keys, 0.25)).toEqual({ x: 5, y: 10, size: 1, turn: 0, alpha: 0.5, wide: 1 });
    expect(poseAt(keys, 0.75)).toEqual({ x: 10, y: 30, size: 2, turn: 0, alpha: 1, wide: 1 });
    expect(poseAt(keys, 1).size).toBe(3);
  });
});

/** An animation that holds its end keeps a drawing layer: 40 owned tiles had 80 of them all game long. */
it('nothing that stays on the board holds the end of its animation', () => {
  const rule = (selector: string) => css.slice(css.indexOf(`\n${selector} {`)).split('}')[0];
  for (const selector of ['.tile-owner', '.card-flip']) expect(rule(selector), selector).toMatch(/animation:[^;]*backwards;/);
});
