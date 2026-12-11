import { useEffect, useLayoutEffect } from 'react';
import { Toasts } from './components/Side';
import { t } from './i18n/vi';
import { leaveRoom, reconnect, retryNow } from './net/connection';
import { Game } from './screens/Game';
import { Home } from './screens/Home';
import { Lobby } from './screens/Lobby';
import { Pick } from './screens/Pick';
import { useAlerts } from './sound/useSounds';
import { useStore } from './store';

export function App() {
  const room = useStore((s) => s.room);
  const conn = useStore((s) => s.conn);
  useAlerts(room?.you ?? null);
  useEffect(() => {
    void reconnect();
  }, []);
  // Every screen opens at its top. Phones scroll the lobby down to "Bắt đầu", and the game
  // then started with the top of the board cut off.
  const screen = room?.phase === 'over' ? 'playing' : room?.phase;
  useLayoutEffect(() => {
    (document.scrollingElement ?? document.documentElement).scrollTop = 0;
  }, [screen]);
  return (
    <>
      {conn === 'reconnecting' && (
        <div className="banner" role="status">
          <span>{t.home.reconnecting}</span>
          <button onClick={retryNow}>{t.home.retryNow}</button>
          <button onClick={() => void leaveRoom()}>{t.home.toHome}</button>
        </div>
      )}
      {!room && <Home />}
      {room?.phase === 'lobby' && <Lobby room={room} />}
      {room?.phase === 'picking' && <Pick room={room} />}
      {(room?.phase === 'playing' || room?.phase === 'over') && <Game room={room} />}
      <Toasts />
    </>
  );
}
