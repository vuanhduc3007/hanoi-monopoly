import { useEffect, useRef, useSyncExternalStore } from 'react';
import { t } from '../i18n/vi';
import { alertsFor, roomAlertsFor, type Alert } from '../lib/alerts';
import { store } from '../store';
import { movementRoll } from '../three/path';
import { isMuted, onMuteChange, play, setMuted, soundsFor, type SoundName } from './sound';

/** Plays sounds for log lines that arrive while mounted (not for history). */
export function useGameSounds(me: string | null): void {
  const seen = useRef<number>(Number.POSITIVE_INFINITY);
  useEffect(() => {
    const log = store.get().log;
    seen.current = log.length ? log[log.length - 1].id : 0;
    return store.subscribe(() => {
      const fresh = store.get().log.filter((l) => l.id > seen.current);
      if (!fresh.length) return;
      seen.current = fresh[fresh.length - 1].id;
      const events = fresh.map((l) => l.event);
      const rolled = !!movementRoll(events);
      // Team games: the winning team's members all won.
      const sounds = soundsFor(events, me, (e) => {
        const st = store.get().game?.state;
        const team = st?.players.find((p) => p.id === me)?.team;
        return e.team !== undefined && team !== undefined && team !== null ? e.team === team : e.winner === me;
      });
      // Seen at once: the dice, a card or Sốt đất when no dice are in the air. The rest is heard when it shows.
      const now = sounds.filter((n) => n === 'dice' || (!rolled && (n === 'flip' || n === 'drum')));
      const ring = (names: SoundName[]) => names.forEach((name, i) => setTimeout(() => play(name), i * 180));
      ring(now);
      const then = sounds.filter((n) => !now.includes(n));
      // The board only knows how long it moves once it has drawn this update.
      if (then.length) setTimeout(() => setTimeout(() => ring(then), Math.max(now.length * 180, store.get().animUntil - Date.now())), 0);
    });
  }, [me]);
}

/** Vibration patterns in ms (Android phones; iPhones do not allow it). */
const BUZZ: Record<Alert, number[]> = { start: [60, 40, 60], pick: [120, 60, 120], turn: [120, 60, 120], ask: [100], trade: [60, 50, 60], chat: [25] };
/** The turn's sound is not here: it comes with the other sounds of the update (soundsFor). */
const SOUND: Partial<Record<Alert, SoundName>> = { start: 'bell', pick: 'turn', ask: 'ask', trade: 'trade', chat: 'chat' };

let title = '';
/** The tab's title says why to come back, until the page is looked at again. */
function flashTitle(text: string): void {
  if (!document.hidden) return;
  if (!title) {
    title = document.title;
    const restore = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', restore);
      document.title = title;
      title = '';
    };
    document.addEventListener('visibilitychange', restore);
  }
  document.title = `🔔 ${text}`;
}

function call(a: Alert): void {
  const sound = SOUND[a];
  if (sound) play(sound);
  // Browsers refuse (and complain) before the first tap on the page.
  if (!isMuted() && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(BUZZ[a]);
  if (a !== 'chat') flashTitle(t.alerts[a]);
}

/** Calls the player when the game starts, it is their turn, somebody waits for them, offers a trade or writes. */
export function useAlerts(me: string | null): void {
  useEffect(() => {
    let { game, room } = store.get();
    let line = store.get().chat.at(-1)?.id;
    return store.subscribe(() => {
      const s = store.get();
      if (s.room !== room) {
        const before = room;
        room = s.room;
        roomAlertsFor(before, room).forEach(call);
      }
      if (s.game !== game) {
        const before = game?.state ?? null;
        game = s.game;
        if (game) alertsFor(before, game.state, game.events, me).forEach(call);
      }
      const last = s.chat.at(-1);
      if (last && last.id !== line) {
        line = last.id;
        if (last.from !== me || last.spectator) call('chat');
      }
    });
  }, [me]);
}

export function useMuted(): [boolean, (m: boolean) => void] {
  const muted = useSyncExternalStore(onMuteChange, isMuted);
  return [muted, setMuted];
}
