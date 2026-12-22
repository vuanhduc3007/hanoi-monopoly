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
          charactersOf(p).map((id) => (
            <CharacterCard key={id} id={id} players={players} player={p} own={skillsOf(p).filter((x) => x.character === id)} room={room} rise={growsSalary(id) ? salaryRise(state, p) : null} awake={!p.bankrupt && !!powerPairOf(state, p.id, D)} />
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
      {c.extraSkill && <p>{c.extraSkill}</p>}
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

function CharacterCard({ id, players, player, own, room, awake, rise }: { rise?: { salary: number; up: number } | null; id: string; players: number; player?: PlayerState; own?: OwnSkill[]; room: RoomView; awake?: boolean }) {
  const name = charName(id);
  const status = (x: OwnSkill) => (!x.used ? t.characters.ready : x.cooldown ? t.characters.cooldown(x.cooldown) : t.characters.usedForGood);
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
      {rise && <p className="ok">{t.board.salaryUp(money(rise.salary), rise.up ? money(rise.up) : '')}</p>}
      {own?.map((x) => (
        <p key={x.skill.type} className={x.used ? 'muted' : 'ok'}>
          {own.length > 1 ? `${x.skill.name}: ` : ''}
          {status(x)}
        </p>
      ))}
    </article>
  );
}
