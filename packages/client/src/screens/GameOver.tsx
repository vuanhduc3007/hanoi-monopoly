import { useState } from 'react';
import { charactersOf } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { charNames, money, t, teamName, tileName } from '../i18n/vi';
import { TeamTag } from '../components/TeamTag';
import { colorOf, nameOf } from '../lib/selectors';
import { copyText, inviteLink, leaveRoom, send } from '../net/connection';
import type { GameStats, RoomView } from '../net/protocol';
import { store, useStore } from '../store';
import { Token } from '../components/Token';
import { TEAM_COLORS } from '../lib/board';
import { Print } from '../art/Print';
import type { PrintName } from '../art/prints';

/** S9 — your own story first (place, rounds, knock-outs, best tile, a tip), then Ván nữa, then the ranking. */
export function GameOver({ room: now }: { room: RoomView }) {
  const last = useStore((s) => s.lastResult);
  const [copied, setCopied] = useState(false);
  // Names and colours as they were in the game: people may have left the lobby since.
  const room = last?.room ?? now;
  const over = useStore((s) => s.gameOver) ?? last?.over;
  const state = useStore((s) => s.game?.state) ?? last?.state ?? undefined;
  const ranking = over?.ranking ?? state?.ranking ?? [];
  const winner = over?.winner ?? state?.winner ?? null;
  const winnerTeam = over?.winnerTeam ?? state?.winnerTeam ?? null;
  const teamMates = winnerTeam !== null && state ? state.players.filter((p) => p.team === winnerTeam).map((p) => nameOf(room, p.id)) : [];
  const stats = over?.stats;
  const best = stats ? Object.entries(stats.rentByTile).sort((a, b) => b[1] - a[1])[0] : undefined;
  const meId = room.you;
  const self = state?.players.find((p) => p.id === meId);
  const won = !!self && (winnerTeam !== null ? self.team === winnerTeam : winner === self.id);
  const place = self ? ranking.findIndex((r) => r.player === self.id) + 1 : 0;
  const story = self && stats ? storyOf(self.id, place, ranking.length, won, stats, room, state!) : [];
  const headline = !self ? t.over.watched : won ? t.over.won : place === 2 ? t.over.second : t.over.lost;
  const lobby = now.phase === 'lobby';
  const mySeat = now.seats.find((x) => x.id === now.you);
  const host = !!mySeat?.host;
  const close = () => store.set({ lastResult: null });
  const again = () => {
    close();
    if (host) send('start');
    else send('ready', { ready: true });
  };
  const gentle = (room.settings.botLevel ?? 'normal') === 'gentle' && room.seats.some((x) => x.bot);
  const brag = async () => {
    const text = t.over.bragText(place, ranking.length, inviteLink(now.code));
    const share = (navigator as Navigator & { share?: (d: { text: string }) => Promise<void> }).share;
    if (share) {
      try {
        await share.call(navigator, { text });
        return;
      } catch {
        /* closed: copy instead */
      }
    }
    setCopied(await copyText(text));
  };
  return (
    <div className="modal-backdrop">
      <div className={`modal modal-wide gameover${won ? ' won' : ''}`} role="dialog" aria-label={t.over.title}>
        {(won || !self) && <Fireworks />}
        <div className="over-body">
          <section className="over-me">
            <h2>{headline}</h2>
            {winnerTeam !== null ? (
              <p className="winner">{t.teams.won(teamName(winnerTeam), teamMates.join(', '))}</p>
            ) : (
              winner && !won && <p className="winner">{t.over.winner(nameOf(room, winner))}</p>
            )}
            {story.length > 0 && (
              <ul className="over-story">
                {story.map((line) => (
                  <li key={line.text}>
                    {line.print && <Print name={line.print} size={26} />}
                    <span>{line.text}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="buttons over-buttons">
              {self && (
                <button className="primary" disabled={!lobby} onClick={again}>
                  {host ? t.over.again : t.over.againReady}
                </button>
              )}
              {/* The room is back in its lobby: close the results to set up the next game. */}
              <button disabled={!lobby} onClick={close}>
                {self ? t.over.settings : t.over.toLobby}
              </button>
              {self && <button onClick={() => void brag()}>{copied ? t.lobby.copied : t.over.brag}</button>}
              {won && gentle && host && lobby && (
                <button className="link" onClick={() => send('setConfig', { botLevel: 'normal' })}>
                  {t.over.harder}
                </button>
              )}
              <button className="link" onClick={() => void leaveRoom()}>
                {t.over.home}
              </button>
            </div>
            {winnerTeam !== null && state && <TeamTotals ranking={ranking} players={state.players} />}
            {best && (
              <p className="over-best">
                {t.over.bestTile}: <strong>{tileName(best[0])}</strong> ({money(best[1])})
              </p>
            )}
          </section>
          <section className="over-table">
            <table className="ranking">
              <thead>
                <tr>
                  <th>{t.over.rank}</th>
                  <th className="who">{t.over.player}</th>
                  <th>{t.over.score}</th>
                  {stats && <th>{t.over.rentPaid}</th>}
                  {stats && <th>{t.over.rentEarned}</th>}
                </tr>
              </thead>
              <tbody>
                {ranking.map((r, i) => {
                  const p = state?.players.find((x) => x.id === r.player);
                  return (
                    <tr key={r.player} className={r.player === meId ? 'me' : undefined}>
                      <td>{i + 1}</td>
                      <td className="who">
                        <div className="over-who">
                          <Token character={p?.character ?? null} second={p?.second?.character} name={nameOf(room, r.player)} color={colorOf(room, r.player)} size={30} />
                          <div>
                            <span className="over-name">{nameOf(room, r.player)}</span> {r.player === meId && <span className="tag">{t.you}</span>} <TeamTag team={p?.team} short />
                            {p?.character && <small className="muted">{charNames(charactersOf(p))}</small>}
                          </div>
                        </div>
                      </td>
                      <td>{p?.bankrupt ? t.over.bankruptAt : money(r.score)}</td>
                      {stats && <td className="rent" data-label={t.over.paidShort}>{money(stats.rentPaid[r.player] ?? 0)}</td>}
                      {stats && <td className="rent" data-label={t.over.earnedShort}>{money(stats.rentEarned[r.player] ?? 0)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
}

export interface StoryLine {
  text: string;
  print?: PrintName;
}

/** The player's own lines on the results, each one true of the game just played (pure — tested). */
export function storyOf(
  id: string,
  place: number,
  of: number,
  won: boolean,
  stats: GameStats,
  room: RoomView,
  state: { players: { id: string; bankrupt: boolean; team?: number | null }[]; ownables: Record<string, { owner: string | null }> },
): StoryLine[] {
  const kos = (stats.knockouts ?? []).filter((k) => k.by === id);
  const out = (stats.knockouts ?? []).find((k) => k.player === id);
  const rounds = out ? out.round : (stats.rounds ?? 0);
  const lines: StoryLine[] = [{ text: t.over.line(place, of, rounds, kos.length) }];
  const say = (print: PrintName, text: string) => lines.push({ print, text });
  const blow = [...kos].sort((a, b) => b.amount - a.amount)[0];
  if (blow?.tile) say('bang', t.over.knockout(tileName(blow.tile), t.over.you, money(blow.amount)));
  else if (out?.tile && out.by) say('bang', t.over.knockout(tileName(out.tile), nameOf(room, out.by), money(out.amount)));
  const peak = stats.peak?.[id];
  if (peak && peak.round > 0) say('crown', t.over.peak(money(peak.worth), peak.round));
  const mine = Object.entries(stats.earnedByTile?.[id] ?? {}).sort((a, b) => b[1] - a[1])[0];
  if (mine && mine[1] > 0) say('ingot', t.over.bestMine(tileName(mine[0]), money(mine[1])));
  if (!won) {
    const offer = stats.offered?.[id];
    const sets = Object.values(D.groups).some((g) => g.properties.every((p) => state.ownables[p]?.owner === id));
    if (offer) say('lantern', t.over.tipTrade(nameOf(room, offer.by), offer.round));
    else if (!sets) say('lantern', t.over.tipSet);
  }
  return lines;
}

const SPARK_COLORS = ['#B8312F', '#E3A72F', '#2E4A7D', '#5F7F3A', '#E7A6A1'];

/** Pháo hoa: a few CSS bursts behind the ranking. */
function Fireworks() {
  const sparks = Array.from({ length: 36 }, (_, i) => {
    const burst = i % 3;
    const angle = (i / 12) * Math.PI * 2;
    return {
      left: `${20 + burst * 30}%`,
      top: `${18 + (burst % 2) * 14}%`,
      background: SPARK_COLORS[i % SPARK_COLORS.length],
      animationDelay: `${burst * 0.45}s`,
      ['--dx' as string]: `${Math.cos(angle) * 70}px`,
      ['--dy' as string]: `${Math.sin(angle) * 70}px`,
    };
  });
  return (
    <div className="fireworks" aria-hidden>
      {sparks.map((style, i) => (
        <span key={i} style={style} />
      ))}
    </div>
  );
}

/** Team games: each team's summed net worth (eliminated teams last), as the result was decided. */
function TeamTotals({
  ranking,
  players,
}: {
  ranking: { player: string; score: number }[];
  players: { id: string; team?: number | null; bankrupt: boolean }[];
}) {
  const order: number[] = [];
  const totals = new Map<number, { worth: number; left: number }>();
  for (const r of ranking) {
    const p = players.find((x) => x.id === r.player);
    if (p?.team === undefined || p.team === null) continue;
    if (!order.includes(p.team)) order.push(p.team);
    const x = totals.get(p.team) ?? { worth: 0, left: 0 };
    if (!p.bankrupt) {
      x.worth += Math.max(0, r.score);
      x.left++;
    }
    totals.set(p.team, x);
  }
  return (
    <div className="team-totals team-totals-over">
      {order.map((team, i) => (
        <div key={team} className={`team-total${totals.get(team)!.left === 0 ? ' player-out' : ''}`} style={{ borderColor: TEAM_COLORS[team % TEAM_COLORS.length] }}>
          <span className="team-total-name">
            {i + 1}. {teamName(team)}
          </span>
          <span />
          <span className="team-total-worth">{totals.get(team)!.left === 0 ? t.board.bankrupt : money(totals.get(team)!.worth)}</span>
        </div>
      ))}
    </div>
  );
}
