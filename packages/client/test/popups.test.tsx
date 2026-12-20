/** The 3D pop-ups (a purchase, a house, a character's preview) and the GPU contexts they open. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeRenderer {
  lost: boolean;
  closed: boolean;
}
const opened: FakeRenderer[] = [];

vi.mock('../src/three/webgl', () => ({ hasWebGL: () => true }));
vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    lost = false;
    closed = false;
    constructor() {
      opened.push(this);
    }
    setPixelRatio() {}
    setClearColor() {}
    setSize() {}
    render() {}
    dispose() {}
    getContext() {
      return { isContextLost: () => this.lost };
    }
    forceContextLoss() {
      this.closed = true;
    }
  },
}));

const { Model3D, load3D } = await import('../src/three/Model3D');
const open = () => opened.filter((r) => !r.closed);
const popUp = (id: string) => <Model3D id={id} make={(m) => m.makeHouse('#3a5a8c')} fallback={null} />;
const canvases = () => document.querySelectorAll('canvas.model-3d').length;

beforeEach(() => void vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('3D pop-ups', () => {
  it('30 pop-ups one after the other share one GPU context: opening one each time made the game stutter', async () => {
    await load3D();
    for (let i = 0; i < 30; i++) {
      const ui = render(popUp(`house-${i}`));
      await vi.waitFor(() => expect(canvases()).toBe(1));
      ui.unmount();
      expect(canvases()).toBe(0);
    }
    expect(opened).toHaveLength(1);
    expect(open()).toHaveLength(1);
  });

  it('a context the GPU dropped meanwhile is closed and replaced', async () => {
    const before = open()[0];
    before.lost = true;
    const ui = render(popUp('after'));
    await vi.waitFor(() => expect(canvases()).toBe(1));
    expect(before.closed).toBe(true);
    expect(open()).toHaveLength(1);
    ui.unmount();
  });

  it('two at once get one each, and only one is kept afterwards', async () => {
    const ui = render(
      <>
        {popUp('a')}
        {popUp('b')}
      </>,
    );
    await vi.waitFor(() => expect(canvases()).toBe(2));
    expect(open()).toHaveLength(2);
    ui.unmount();
    expect(open()).toHaveLength(1);
  });
});
