// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import viteConfig from '../vite.config';

const config = viteConfig as unknown as (env: { mode: string; command: string }) => { base: string; build: { outDir: string } };

describe('itch.io build', () => {
  it('uses relative paths: itch.io serves the game from a sub-folder (an absolute path is a blank page)', () => {
    expect(config({ mode: 'itch', command: 'build' })).toMatchObject({ base: './', build: { outDir: 'dist-itch' } });
    expect(config({ mode: 'production', command: 'build' }).base).toBe('/');
  });
});

const file = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const env = (path: string) =>
  Object.fromEntries(
    readFileSync(file(path), 'utf8')
      .split(/\r?\n/)
      .filter((l) => /^\w+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );

describe('links to the game', () => {
  it('both builds share rooms of the public server as the itch.io page', () => {
    const itch = env('.env.itch');
    expect(new URL(itch.VITE_SERVER_URL).host).toBe(itch.VITE_PUBLIC_SERVER);
    expect(new URL(itch.VITE_PUBLIC_URL).host).toMatch(/\.itch\.io$/);
    const { VITE_PUBLIC_SERVER, VITE_PUBLIC_URL } = env('.env.production');
    expect({ VITE_PUBLIC_SERVER, VITE_PUBLIC_URL }).toEqual({ VITE_PUBLIC_SERVER: itch.VITE_PUBLIC_SERVER, VITE_PUBLIC_URL: itch.VITE_PUBLIC_URL });
  });

  it('show a title, a description and a picture in a chat', () => {
    const html = readFileSync(file('index.html'), 'utf8');
    const meta = (name: string) => new RegExp(`<meta property="og:${name}" content="([^"]+)"`).exec(html)?.[1] ?? '';
    expect(meta('title')).toBeTruthy();
    expect(meta('description').length).toBeGreaterThan(40);
    const image = new URL(meta('image'));
    expect(image.host).toBe(env('.env.production').VITE_PUBLIC_SERVER);
    expect(readFileSync(file(`public${image.pathname}`)).subarray(1, 4).toString()).toBe('PNG');
  });
});
