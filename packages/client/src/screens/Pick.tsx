import { useEffect, useState } from 'react';
import { autoBoard } from '@hanoi-monopoly/engine';
import { D, setBoard, setTableKind, setTablePlayers, setTeamSize } from '../lib/gameData';
import { Avatar } from '../art/icons';
import { CharacterFacts } from '../components/Characters';
import { Clock } from '../components/Side';
import { TeamTag } from '../components/TeamTag';
import { charName, t } from '../i18n/vi';
import { useMedia } from '../lib/media';
import { pairPicked } from '../lib/pair';
import { colorOf, nameOf } from '../lib/selectors';
import { Model3D } from '../three/Model3D';
import { send } from '../net/connection';
import type { RoomView } from '../net/protocol';
import { useStore } from '../store';

/** Phones held upright: what is read about a character comes up as a sheet over the grid. */
const SHEET = '(max-width: 900px) and (orientation: portrait)';
/** No room for the turning 3D model. */
const SMALL = '(max-width: 900px), (max-height: 600px)';

/** S3 — every character at a glance, the one being read next to them, countdown, pick order (last player picks first). */
export function Pick({ room }: { room: RoomView }) {
  const pick = room.picking;
  const sheet = useMedia(SHEET);
  const small = useMedia(SMALL);
  const [opened, setOpened] = useState<string | null>(null);
  const mine = !!pick && pick.current === room.you;
  // My turn to pick: what I was reading may be gone by now (in Song nhân vật, my own first pick).
  useEffect(() => {
    if (mine) setOpened((id) => (id && takenBy(room, id) ? null : id));
  }, [mine, pick?.index]);
  if (!pick) return null;
  const draw = room.settings.draft === 'random';
  // Song nhân vật: everybody picks twice.
  const dual = pick.order.length > room.seats.length;
  const first = room.seats.find((s) => s.id === room.you)?.character;
  // Characters have their own numbers at 2–3 player tables, and bigger boards scale salary / cash.
  const players = room.seats.length;
  setBoard(room.settings.board === 'auto' || !room.settings.board ? autoBoard(players) : room.settings.board);
  setTablePlayers(players);
  setTeamSize(room.settings.teams ? Math.ceil(players / room.settings.teams) : 0);
  setTableKind({ teams: !!room.settings.teams, dual });
  const ids = Object.keys(D.characters);
  // A wide screen always has somebody open; on a phone the grid comes first.
  const shown = opened ?? (sheet ? null : (pick.available[0] ?? ids[0]));
  return (
    <main className="pick">
      <div className="pick-top">
        <header className="lobby-head">
          <h1>{draw ? t.pick.drawTitle : t.pick.title}</h1>
          {!draw && <Clock clock={pick.clock} />}
        </header>
        {draw ? (
          <p className="your-turn drawing">{t.pick.drawing(nameOf(room, pick.current))}</p>
        ) : (
          <div className="pick-turn">
            <p className={mine ? 'your-turn' : 'muted'}>
              {!mine
                ? t.pick.waiting(nameOf(room, pick.current))
                : !dual
                  ? t.pick.yourTurn
                  : first
                    ? t.pick.yourSecond(charName(first))
                    : t.pick.yourFirst}
            </p>
            {mine && (
              <button className="random-pick" onClick={() => send('pick', { random: true })}>
                🎲 {t.pick.random}
              </button>
            )}
          </div>
        )}
      </div>
      <Orders room={room} open={!small} />
      <div className="pick-body">
        <div className="pick-grid">
          {ids.map((id) => {
            const owner = takenBy(room, id);
            return (
              <button
                key={id}
                className={`pick-card${owner ? ' taken' : ''}${shown === id ? ' previewing' : ''}`}
                aria-pressed={shown === id}
                onClick={() => setOpened(id)}
              >
                <Avatar character={id} size={42} label="" />
                <span className="pick-card-text">
                  <strong>{charName(id)}</strong>
                  <span>{owner ? t.pick.taken(nameOf(room, owner.id)) : t.pick.taglines[id]}</span>
                </span>
              </button>
            );
          })}
        </div>
        {shown && (
          <Detail key={shown} room={room} id={shown} players={players} canPick={mine && !draw} onClose={sheet ? () => setOpened(null) : undefined} />
        )}
      </div>
    </main>
  );
}

/** Who has this character, as their first or second one. */
const takenBy = (room: RoomView, id: string) => room.seats.find((s) => s.character === id || s.second === id);

/** Pick order and turn order: folded away on phones. */
function Orders({ room, open }: { room: RoomView; open: boolean }) {
  const turnOrder = useStore((s) => s.turnOrder);
  const pick = room.picking!;
  const now = pick.index ?? pick.order.indexOf(pick.current);
  return (
    <details className="pick-orders muted" open={open}>
      <summary>{t.pick.orders}</summary>
      <p className="pick-order">
        {t.pick.order}:{' '}
        {pick.order.map((id, i) => {
          const seat = room.seats.find((s) => s.id === id);
          const taken = i < room.seats.length ? seat?.character : seat?.second;
          return (
            <span key={i} className={i === now ? 'pick-now' : undefined}>
              {i > 0 && ' → '}
              {nameOf(room, id)}
              <TeamTag team={seat?.team} short />
              {taken && ` (${charName(taken)})`}
            </span>
          );
        })}
      </p>
      {turnOrder && (
        <p>
          {t.pick.turnOrder}:{' '}
          {turnOrder.order
            .map((id) => `${nameOf(room, id)} (${(turnOrder.rolls[id] ?? []).map((r) => r[0] + r[1]).join('/')})`)
            .join(', ')}
          {room.settings.teams ? ` (${t.pick.turnOrderTeams})` : ''}
        </p>
      )}
    </details>
  );
}

/** One character in full, with the button that picks them. */
function Detail({
  room,
  id,
  players,
  canPick,
  onClose,
}: {
  room: RoomView;
  id: string;
  players: number;
  canPick: boolean;
  onClose?: () => void;
}) {
  const small = useMedia(SMALL);
  const owner = takenBy(room, id);
  const name = charName(id);
  const portrait = <Avatar character={id} size={small ? 64 : 120} label={name} />;
  return (
    <section className="pick-detail panel" aria-label={name}>
      <header className="pick-detail-head">
        {small ? portrait : <Model3D id={id} make={(m) => m.makeCharacter(id, colorOf(room, room.you ?? ''))} size={150} fallback={portrait} />}
        <div>
          <h2>{name}</h2>
          <p className="muted">{t.pick.taglines[id]}</p>
        </div>
        {onClose && (
          <button className="icon" aria-label={t.tile.close} onClick={onClose}>
            ×
          </button>
        )}
      </header>
      <div className="character">
        <CharacterFacts id={id} players={players} awake={pairPicked(room, id)} />
      </div>
      <footer className="pick-choose">
        {owner ? (
          <p className="ok">{t.pick.taken(nameOf(room, owner.id))}</p>
        ) : (
          <button
            className="primary"
            disabled={!canPick || !room.picking!.available.includes(id)}
            onClick={() => send('pick', { character: id })}
          >
            {t.pick.choose(name)}
          </button>
        )}
      </footer>
    </section>
  );
}
