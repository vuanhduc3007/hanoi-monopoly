import { useEffect, useRef, useState } from 'react';
import type { PublicState } from '@hanoi-monopoly/engine';
import { t } from '../i18n/vi';
import { isMyTurn, me, nameOf } from '../lib/selectors';
import { nextTip, TIP_IDS, tipById, type TipCtx, type TipScope } from '../lib/tutorial';
import { tutorial, useTutorial } from '../lib/tutorialStore';
import { setTutorial } from '../net/connection';
import type { RoomView } from '../net/protocol';
import { useAnimSettled, useStore } from '../store';
import { Modal } from './Modal';

/** A tip shown for at least this long counts as read once its situation is over. */
const READ_MS = 1500;
/** Ván đầu tiên: advice that stays true for long (a rent once paid, land to look at) goes away by itself. */
const SHORT_MS = 9000;
/** In the first game these wait for an answer; the rest is advice that may go by itself. */
const ANSWER_NOW = new Set(['roll', 'buy', 'auction', 'payRent', 'revealCard', 'jail', 'liquidation', 'incomingTrade', 'endTurn']);

/**
 * Tutorial card: the next tip that fits what is happening in the game, with
 * the buttons it talks about pulsing. A tip goes away for good when "Đã hiểu"
 * is pressed, or when the player has done what it explained.
 */
export function Coach({ state, room, scope }: { state: PublicState; room: RoomView; scope: TipScope }) {
  const { enabled, seen } = useTutorial();
  const log = useStore((s) => s.log);
  const short = useStore((s) => s.firstGame);
  const settled = useAnimSettled();
  const shown = useRef<{ id: string; at: number } | null>(null);
  const self = me(room, state);
  const ctx: TipCtx | null = self
    ? { state, self, myTurn: isMyTurn(room, state), events: log.map((l) => l.event), name: (id) => nameOf(room, id) }
    : null;
  // Wait for the dice and the piece, so the tip matches the buttons on screen.
  const next =
    enabled && ctx && (settled || scope !== 'game')
      ? nextTip(ctx, scope, seen, short ? (id) => !!t.tutorial.short[id] : undefined)
      : null;
  const current = next?.tip.id ?? null;
  // One short line at a time; advice goes by itself after a while.
  useEffect(() => {
    if (!short || !current || ANSWER_NOW.has(current)) return;
    const id = setTimeout(() => tutorial.markSeen(current), SHORT_MS);
    return () => clearTimeout(id);
  }, [short, current]);

  useEffect(() => {
    const prev = shown.current;
    if (prev && prev.id !== current) {
      const over = ctx && !tipById(prev.id)?.when(ctx);
      if (over) {
        // The player did what the tip explained (bought, rolled…): it has done its job.
        if (Date.now() - prev.at >= READ_MS) tutorial.markSeen(prev.id);
        shown.current = null;
      } else if (current === null) {
        return; // only hidden for a moment (pieces moving): keep it
      }
    }
    if (current && shown.current?.id !== current) shown.current = { id: current, at: Date.now() };
  });

  if (!next) return null;
  const targets0 = (next.tip.target ?? '').split(' ').filter(Boolean);
  if (short) {
    const line = t.tutorial.short[next.tip.id]?.(next.params);
    if (!line) return null;
    return (
      <section className={`panel coach coach-short coach-${scope}`} role="note" aria-live="polite">
        {targets0.length > 0 && (
          <style>{`${targets0.map((k) => `[data-coach~="${k}"]`).join(',')}{animation:coach-pulse 1.3s ease-in-out infinite}`}</style>
        )}
        <p>{line}</p>
        <button className="link coach-close" aria-label={t.tutorial.gotIt} onClick={() => tutorial.markSeen(next.tip.id)}>
          ✕
        </button>
      </section>
    );
  }
  const text = t.tutorial.tips[next.tip.id]?.(next.params);
  if (!text) return null;
  const targets = (next.tip.target ?? '').split(' ').filter(Boolean);
  const done = TIP_IDS.filter((id) => seen.has(id)).length;
  return (
    <section className={`panel coach coach-${scope}`} role="note" aria-live="polite">
      {targets.length > 0 && (
        <style>{`${targets.map((k) => `[data-coach~="${k}"]`).join(',')}{animation:coach-pulse 1.3s ease-in-out infinite}`}</style>
      )}
      <div className="coach-head">
        <strong>🎓 {text.title}</strong>
        <span className="muted coach-count">{t.tutorial.progress(done, TIP_IDS.length)}</span>
      </div>
      {text.body.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <div className="buttons">
        <button className="primary" onClick={() => tutorial.markSeen(next.tip.id)}>
          {t.tutorial.gotIt}
        </button>
        <button className="link" onClick={() => setTutorial(false)}>
          {t.tutorial.turnOff}
        </button>
      </div>
    </section>
  );
}

/** 🎓 in the game bar: a short help sheet (this moment, the main rules, tips seen, tips on/off). */
export function TutorialButton({ state, room }: { state?: PublicState; room?: RoomView }) {
  const { enabled, seen } = useTutorial();
  const [open, setOpen] = useState(false);
  const log = useStore((s) => s.log);
  const short = useStore((s) => s.firstGame);
  const self = open && state && room ? me(room, state) : undefined;
  const ctx: TipCtx | null =
    self && state && room ? { state, self, myTurn: isMyTurn(room, state), events: log.map((l) => l.event), name: (id) => nameOf(room, id) } : null;
  // What fits this moment, seen before or not.
  const now = ctx ? nextTip(ctx, 'game', new Set(['welcome', 'waiting', 'team'])) : null;
  const nowText = now && (short ? t.tutorial.short[now.tip.id]?.(now.params) : t.tutorial.tips[now.tip.id]?.(now.params).body[0]);
  const seenTitles = TIP_IDS.filter((id) => seen.has(id))
    .map((id) => {
      try {
        return t.tutorial.tips[id]?.({}).title;
      } catch {
        return undefined;
      }
    })
    // Titles made for a moment that has passed (a tile, a group) are left out.
    .filter((x): x is string => !!x && !/undefined|NaN/.test(x));
  return (
    <>
      <button
        className={`tutorial-toggle${enabled ? ' on' : ''}`}
        title={t.help.button}
        aria-label={t.help.button}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        🎓
      </button>
      {open && (
        <Modal title={t.help.title} onClose={() => setOpen(false)}>
          {state && (
            <>
              <h4>{t.help.now}</h4>
              <p>{nowText || t.help.tapTile}</p>
            </>
          )}
          <h4>{t.help.rules}</h4>
          <ul className="help-rules">
            {t.home.howToText.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {seenTitles.length > 0 && (
            <details>
              <summary>
                {t.help.seen} ({seenTitles.length})
              </summary>
              <ul>
                {seenTitles.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </details>
          )}
          <label className="check">
            <input type="checkbox" checked={enabled} onChange={(e) => setTutorial(e.target.checked)} /> {t.help.tips}
          </label>
          {seen.size > 0 && (
            <button className="link" onClick={() => setTutorial(true, true)}>
              {t.help.restart}
            </button>
          )}
          <div className="buttons">
            <button className="primary" onClick={() => setOpen(false)}>
              {t.help.close}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

/** Checkbox for Home / Lobby, with "start over" once some tips were seen. */
export function TutorialSetting({ label }: { label: string }) {
  const { enabled, seen } = useTutorial();
  return (
    <div className="tutorial-setting">
      <label className="check">
        <input type="checkbox" checked={enabled} onChange={(e) => setTutorial(e.target.checked)} /> {label}
      </label>
      {seen.size > 0 && (
        <button className="link" onClick={() => setTutorial(true, true)}>
          {t.tutorial.restart}
        </button>
      )}
    </div>
  );
}
