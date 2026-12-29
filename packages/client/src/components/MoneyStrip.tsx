import { memo, type CSSProperties } from 'react';
import type { PlayerState, PublicState } from '@hanoi-monopoly/engine';
import { money, number, t, teamName } from '../i18n/vi';
import { TEAM_COLORS } from '../lib/board';
import { colorOf, currentPlayer, nameOf } from '../lib/selectors';
import type { RoomView } from '../net/protocol';
import { useSettled } from '../store';
import { spotlight } from './Side';
import { Token } from './Token';

/**
 * Phones: everybody's cash in a strip under the board, always on screen (the full player
 * list is in the drawer). Mine comes first, the others follow in turn order; in team games
 * there is one purse per team, because a team shares its wallet.
 */
export function MoneyStrip({ state, room }: { state: PublicState; room: RoomView }) {
  return <Purses state={useSettled(state)} room={room} />;
}

const Purses = memo(function Purses({ state, room }: { state: PublicState; room: RoomView }) {
  const current = currentPlayer(state).id;
  const mine = (p: PlayerState) => p.id === room.you;
  const teams = [...new Set(state.players.map((p) => p.team).filter((x): x is number => x !== undefined && x !== null))];
  const purses = (teams.length ? teams.map((team) => state.players.filter((p) => p.team === team)) : state.players.map((p) => [p])).map(
    (members) => ({ members, left: members.filter((p) => !p.bankrupt), team: teams.length ? (members[0].team as number) : null }),
  );
  const first = Math.max(0, purses.findIndex((x) => x.members.some(mine)));
  const ordered = [...purses.slice(first), ...purses.slice(0, first)];
  return (
    <div className="money-strip" style={{ '--purses': ordered.length <= 4 ? ordered.length : Math.ceil(ordered.length / 2) } as CSSProperties}>
      {ordered.map(({ members, left, team }) => {
        const p = members.find((x) => x.id === current) ?? left[0] ?? members[0];
        const isMine = members.some(mine);
        const name = team !== null ? teamName(team) : isMine ? t.you : nameOf(room, p.id);
        const cash = left[0]?.cash;
        return (
          <button
            key={p.team ?? p.id}
            className={`purse${isMine ? ' purse-mine' : ''}${members.some((x) => x.id === current) ? ' purse-now' : ''}${left.length ? '' : ' player-out'}`}
            disabled={!left.length}
            title={`${name}: ${cash === undefined ? t.board.bankrupt : money(cash)} · ${t.board.showWhere}`}
            onClick={() => spotlight(p.id, p.position)}
          >
            <Token
              character={p.character}
              name={nameOf(room, p.id)}
              color={team !== null ? TEAM_COLORS[team % TEAM_COLORS.length] : colorOf(room, p.id)}
              size={24}
            />
            <span className="purse-text">
              <span className="purse-name">{name}</span>
              <strong className={cash !== undefined && cash >= 10_000 ? 'long' : undefined}>{cash === undefined ? '—' : number(cash)}</strong>
            </span>
          </button>
        );
      })}
    </div>
  );
});
