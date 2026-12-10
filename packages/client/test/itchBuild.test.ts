// @vitest-environment node
import { describe, expect, it } from 'vitest';
import viteConfig from '../vite.config';

const config = viteConfig as unknown as (env: { mode: string; command: string }) => { base: string; build: { outDir: string } };

describe('itch.io build', () => {
  it('uses relative paths: itch.io serves the game from a sub-folder (an absolute path is a blank page)', () => {
    expect(config({ mode: 'itch', command: 'build' })).toMatchObject({ base: './', build: { outDir: 'dist-itch' } });
    expect(config({ mode: 'production', command: 'build' }).base).toBe('/');
  });
});
