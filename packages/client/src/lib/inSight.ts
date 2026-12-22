/** Something to press — or an auction, which concerns everybody until it closes, also who leads it. */
const ASKING = '.decision button:not([disabled]), .decision[data-coach="auction"]';
const MARGIN = 10;

/**
 * Small screens: the browser's own bars leave a phone about 640px, and the buttons of a
 * decision began below the edge, with seconds to answer. While the decision in `el` asks
 * something, the page is scrolled just far enough to show its end; once it is answered the
 * page goes back. Whoever scrolls by hand is left alone until the panel changes again.
 */
export function keepInSight(el: HTMLElement): () => void {
  if (typeof ResizeObserver === 'undefined') return () => undefined;
  /** Where the player was and where we took them; null while we have not scrolled. */
  let moved: { by: Element; from: number; to: number } | null = null;
  const check = () => {
    const column = el.closest<HTMLElement>('.side');
    // Beside the board (computers, a phone held sideways) the column scrolls, not the page.
    const own = !!column && column.scrollHeight > column.clientHeight && /auto|scroll/.test(getComputedStyle(column).overflowY);
    const by = own ? column : (document.scrollingElement ?? document.documentElement);
    const [top, height] = own ? [column.getBoundingClientRect().top, column.clientHeight] : [0, window.innerHeight];
    if (moved && moved.by !== by) moved = null; // the phone was turned
    const now = by.scrollTop;
    const from = moved?.from ?? now;
    let to = from;
    const panel = el.querySelector('.decision');
    // While a tile is chosen, the board is what must stay in sight.
    if (panel && !panel.classList.contains('picking') && el.querySelector(ASKING)) {
      const box = panel.getBoundingClientRect();
      const offset = now - top;
      // Its end in sight, but never past its beginning; and never up: they may be reading the log.
      to = Math.max(from, Math.min(box.bottom + offset + MARGIN - height, box.top + offset - MARGIN));
    }
    if (Math.abs(to - (moved?.to ?? now)) < 2) return;
    moved = to === from ? null : { by, from, to };
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    by.scrollTo({ top: to, behavior: calm ? 'auto' : 'smooth' });
  };
  const byHand = () => void (moved = null);
  const ro = new ResizeObserver(check);
  ro.observe(el);
  window.addEventListener('touchmove', byHand, { passive: true });
  window.addEventListener('wheel', byHand, { passive: true });
  return () => {
    ro.disconnect();
    window.removeEventListener('touchmove', byHand);
    window.removeEventListener('wheel', byHand);
  };
}
