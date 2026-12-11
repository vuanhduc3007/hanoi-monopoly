import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/vi';
import { colorOf } from '../lib/selectors';
import { send } from '../net/connection';
import type { RoomView } from '../net/protocol';
import { useStore } from '../store';

/** One tap to say something: a button on the board that opens a few ready-made lines. */
export function EmotePicker() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // A tap anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  return (
    <div className="emotes" ref={box}>
      {open && (
        <div className="emote-list" role="menu">
          {t.emotes.list.map((text) => (
            <button
              key={text}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                send('emote', { emote: text });
              }}
            >
              {text}
            </button>
          ))}
        </div>
      )}
      <button className="emote-toggle" aria-label={t.emotes.button} title={t.emotes.button} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? '×' : '😀'}
      </button>
    </div>
  );
}

const SHOW_MS = 5000;
const AT_ONCE = 3;

/** The latest lines of the chat as bubbles over the board: on phones the chat itself is in a drawer. */
export function Bubbles({ room }: { room: RoomView }) {
  const chat = useStore((s) => s.chat);
  const [, tick] = useState(0);
  const now = Date.now();
  const live = chat.filter((m) => m.shownAt !== undefined && now - m.shownAt < SHOW_MS).slice(-AT_ONCE);
  const next = live[0]?.shownAt;
  useEffect(() => {
    if (next === undefined) return;
    const id = setTimeout(() => tick((n) => n + 1), next + SHOW_MS - Date.now() + 20);
    return () => clearTimeout(id);
  }, [next]);
  if (!live.length) return null;
  return (
    <div className="bubbles" aria-live="polite">
      {live.map((m) => (
        <div key={m.id} className={`bubble${m.emote ? ' bubble-emote' : ''}`} style={{ borderColor: m.from ? colorOf(room, m.from) : undefined }}>
          <span className="bubble-who">{m.name}</span>
          <span className="bubble-text">{m.emote ?? m.text}</span>
        </div>
      ))}
    </div>
  );
}
