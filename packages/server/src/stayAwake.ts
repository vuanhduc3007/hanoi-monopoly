/** The host puts a free server to sleep after 15 minutes without a request. */
const EVERY_MS = 10 * 60_000;
/** A call that failed is made again sooner, while there is still time. */
const RETRY_MS = 60_000;
const ANSWER_MS = 30_000;

/**
 * Calls the server's own public address, so that the host sees it in use and never puts it to
 * sleep. It has to stay up: once it sleeps, the host turns most calls from other pages (itch.io)
 * away with 429, for minutes, and players there cannot get in. Returns what stops it.
 */
export function stayAwake(publicUrl: string, get: typeof fetch = fetch): () => void {
  const url = new URL('/health', publicUrl).href;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  const later = (ms: number) => {
    if (stopped) return;
    timer = setTimeout(() => void call(), ms);
    timer.unref?.(); // never the reason why the process does not end
  };
  const call = async (): Promise<void> => {
    let ok = false;
    try {
      const r = await get(url, { signal: AbortSignal.timeout(ANSWER_MS) });
      await r.arrayBuffer();
      ok = r.ok;
      if (!ok) console.warn(`stay awake: ${url} answered ${r.status}`);
    } catch (e) {
      console.warn(`stay awake: ${url} did not answer (${String(e)})`);
    }
    later(ok ? EVERY_MS : RETRY_MS);
  };
  later(EVERY_MS);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
