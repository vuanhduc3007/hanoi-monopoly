import { charactersOf, powerPairOf, type PlayerState, type PublicState } from '@hanoi-monopoly/engine';
import { Avatar } from '../art/icons';
import { boardNote, charName, describeCharacter, money, t } from '../i18n/vi';
import { D } from '../lib/gameData';
import { colorOf, nameOf, salaryRise, skillsOf, type OwnSkill } from '../lib/selectors';
import type { RoomView } from '../net/protocol';
import { Modal } from './Modal';

/** Read every character's passives, drawbacks and skill as they play in this game (board and table size). */
export function Characters({ state, room, onClose }: { state: PublicState; room: RoomView; onClose: () => void }) {
  const players = state.players.length;
  const taken = state.players.flatMap(charactersOf);
  const others = Object.keys(D.characters).filter((id) => !taken.includes(id));
  const note = boardNote();
  return (
    <Modal title={t.characters.title} onClose={onClose} wide>
      {!state.config.characters && <p className="muted">{t.characters.off}</p>}
      {note && <p className="table-note">{note}</p>}
      <div className="char-list">
        {state.players.flatMap((p) =>
          skillsOf(p).map((own) => (
            <CharacterCard key={own.character} id={own.character} players={players} player={p} own={own} room={room} rise={growsSalary(own.character) ? salaryRise(state, p) : null} awake={!p.bankrupt && !!powerPairOf(state, p.id, D)} />
          )),
        )}
      </div>
      {state.config.characters && others.length > 0 && (
        <details className="char-others">
          <summary>{t.characters.others}</summary>
          <div className="char-list">
            {others.map((id) => (
              <CharacterCard key={id} id={id} players={players} room={room} />
            ))}
          </div>
        </details>
      )}
    </Modal>
  );
}

/** Whose salary goes up as the game goes on. */
const growsSalary = (id: string) => D.characters[id].passives.some((x) => x.type === 'salary_growth' || x.type === 'auto_salary_upgrade');

/** Passives, drawbacks and skill, with the numbers of this table; `awake`: with the hidden passive in words. */
export function CharacterFacts({ id, players, awake }: { id: string; players: number; awake?: boolean }) {
  const c = describeCharacter(id, players, awake);
  return (
    <>
      {c.tableNote && <p className="table-note">{c.tableNote}</p>}
      <h4>{t.pick.skill}</h4>
      <p>{c.skill}</p>
      <h4>{t.pick.passive}</h4>
      <ul>
        {c.passives.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      <h4>{t.pick.drawback}</h4>
      <ul>
        {c.drawbacks.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </>
  );
}

function CharacterCard({ id, players, player, own, room, awake, rise }: { rise?: { salary: number; up: number } | null; id: string; players: number; player?: PlayerState; own?: OwnSkill; room: RoomView; awake?: boolean }) {
  const name = charName(id);
  const status = own
    ? own.used
      ? own.cooldown
        ? t.characters.cooldown(own.cooldown)
        : t.characters.usedForGood
      : t.characters.ready
    : null;
  return (
    <article className="character char-card" style={player ? { borderColor: colorOf(room, player.id) } : undefined}>
      <header className="character-head">
        <Avatar character={id} size={44} label={name} />
        <h3>
          {name}
          {player && <span className="muted"> · {nameOf(room, player.id)}</span>}
        </h3>
      </header>
      <CharacterFacts id={id} players={players} awake={awake} />
      {rise && <p className="ok">{t.board.salaryUp(money(rise.salary), money(rise.up))}</p>}
      {status && <p className={own?.used ? 'muted' : 'ok'}>{status}</p>}
    </article>
  );
}
