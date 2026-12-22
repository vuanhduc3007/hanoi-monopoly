import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stayAwake } from '../src/stayAwake';

const MIN = 60_000;

describe('staying awake on the free host', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('calls its own public address, never 15 minutes apart, until stopped', async () => {
    const at: number[] = [];
    const start = Date.now();
    const get = vi.fn(async (_url: unknown) => {
      at.push(Date.now() - start);
      return new Response('{"ok":true}');
    });
    const stop = stayAwake('https://far.example', get as unknown as typeof fetch);
    await vi.advanceTimersByTimeAsync(120 * MIN);
    expect(get.mock.calls[0][0]).toBe('https://far.example/health');
    expect(at.length).toBeGreaterThanOrEqual(8);
    [0, ...at].reduce((a, b) => (expect(b - a).toBeLessThan(15 * MIN), b));
    stop();
    const n = at.length;
    await vi.advanceTimersByTimeAsync(60 * MIN);
    expect(at.length).toBe(n);
  });

  it('a call that fails or is refused is made again within the 15 minutes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const get = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('network'))
      .mockResolvedValueOnce(new Response('', { status: 502 }))
      .mockImplementation(async () => new Response('{}'));
    const stop = stayAwake('https://far.example', get as unknown as typeof fetch);
    await vi.advanceTimersByTimeAsync(14 * MIN);
    expect(get).toHaveBeenCalledTimes(3);
    stop();
  });
});
