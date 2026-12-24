import { useEffect, useState, type FormEvent } from 'react';
import { Avatar } from '../art/icons';
import { TutorialSetting } from '../components/Coach';
import { Modal } from '../components/Modal';
import { charName, t } from '../i18n/vi';
import { D } from '../lib/gameData';
import { createRoom, firstVisit, invitedRoom, joinRoom, leaveRoom, leftRoom, playFirstGame, savedName, wakeServer } from '../net/connection';
import { useStore } from '../store';

const CODE_LENGTH = D.config.room.roomCodeLength;
const SOLO_BOTS = D.config.room.soloBots ?? 3;
/** Connecting takes longer than this: the server is waking up, so say it. */
const SLOW_MS = 4000;

/** S1 — create a room, play against the computer, join by code or invite link, how to play. */
export function Home() {
  const conn = useStore((s) => s.conn);
  const error = useStore((s) => s.error);
  const [invite] = useState(invitedRoom);
  const [name, setName] = useState(savedName());
  const [code, setCode] = useState(invite);
  const [donate, setDonate] = useState(false);
  const [slow, setSlow] = useState(false);
  // Never played from this browser, and no friend's invitation: one big choice and one button.
  const [first, setFirst] = useState(() => firstVisit() && !invite && !!D.config.firstGame);
  const busy = conn === 'connecting' || conn === 'reconnecting';
  // A friend's invitation comes first, until that room was left or turns out to be gone.
  const invited = !!invite && invite !== leftRoom() && error !== 'ROOM_NOT_FOUND';

  const server = useStore((s) => s.server);
  useEffect(() => wakeServer(), []);
  useEffect(() => {
    setSlow(false);
    if (conn !== 'connecting') return;
    const id = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(id);
  }, [conn]);

  const create = (bots = 0) => void createRoom(name, bots);
  const join = (spectator = false) => void joinRoom(code, name, spectator);
  const ready = code.length === CODE_LENGTH;
  const submit = (go: () => void) => (e: FormEvent) => {
    e.preventDefault();
    if (!busy) go();
  };

  if (first && !invited) {
    return (
      <FirstVisit
        name={name}
        setName={setName}
        busy={busy}
        error={error}
        waiting={conn === 'connecting' ? (slow || server === 'waking' ? t.home.waking : t.home.connecting) : null}
        onFriends={() => setFirst(false)}
      />
    );
  }

  const nameField = (
    <label>
      {t.home.yourName}
      <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} autoFocus />
    </label>
  );
  const joinButtons = (
    <div className="buttons">
      <button type="submit" className="primary" disabled={busy || !ready}>
        {t.home.join}
      </button>
      <button type="button" disabled={busy || !ready} onClick={() => join(true)}>
        {t.home.watch}
      </button>
    </div>
  );
  const solo = (
    <button type="button" disabled={busy} onClick={() => create(SOLO_BOTS)}>
      {t.home.solo}
    </button>
  );
  return (
    <main className="home">
      <h1>{t.appTitle}</h1>
      <p className="tagline">{t.tagline}</p>
      <div className="panel home-form">
        {error && (
          <p className="home-error" role="alert">
            {t.errors[error] ?? t.errors.CONNECT}
          </p>
        )}
        {invited ? (
          <>
            <form className="home-form" onSubmit={submit(() => join())}>
              <p className="invited">
                {t.home.invited} <strong>{invite}</strong>
              </p>
              {nameField}
              {joinButtons}
            </form>
            <div className="divider" />
            <p className="muted home-hint">{t.home.otherwise}</p>
            <div className="buttons">
              <button disabled={busy} onClick={() => create()}>
                {t.home.create}
              </button>
              {solo}
            </div>
          </>
        ) : (
          <>
            <form className="home-form" onSubmit={submit(() => create())}>
              {nameField}
              <div className="buttons">
                <button type="submit" className="primary" disabled={busy}>
                  {t.home.create}
                </button>
                {solo}
              </div>
              <p className="muted home-hint">{t.home.soloHint(SOLO_BOTS)}</p>
            </form>
            <div className="divider" />
            <form className="home-form" onSubmit={submit(() => ready && join())}>
              <label>
                {t.home.joinTitle}
                <input
                  value={code}
                  maxLength={CODE_LENGTH}
                  onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
                  className="code-input"
                  placeholder="ABC234"
                  aria-label={t.home.joinCode}
                  autoComplete="off"
                  autoCapitalize="characters"
                />
              </label>
              <p className="muted home-hint">{t.home.joinHint}</p>
              {joinButtons}
            </form>
          </>
        )}
        {conn === 'connecting' && (
          <div className="home-wait" role="status">
            <span>{slow || server === 'waking' ? t.home.waking : t.home.connecting}</span>
            <button onClick={() => void leaveRoom()}>{t.home.giveUp}</button>
          </div>
        )}
        {conn !== 'connecting' && server && (
          <p className={`home-server ${server === 'ready' ? 'ready' : 'waking'}`} role="status">
            {server === 'ready' ? t.home.serverReady : t.home.serverWaking}
          </p>
        )}
        <TutorialSetting label={t.tutorial.homeToggle} />
      </div>
      <details className="panel howto">
        <summary>{t.home.howTo}</summary>
        <ul>
          {t.home.howToText.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>
      <button className="link donate-link" onClick={() => setDonate(true)}>
        {t.donate.button}
      </button>
      {donate && (
        <Modal title={t.donate.title} onClose={() => setDonate(false)}>
          <p>{t.donate.body}</p>
          <img className="donate-qr" src={`${import.meta.env.BASE_URL}donate-qr.png`} alt={t.donate.qrAlt} />
        </Modal>
      )}
    </main>
  );
}

const FIRST = D.config.firstGame;

/** Ván đầu tiên: "Bạn muốn làm ai?" — four easy characters, one red button, the rest one tap away. */
function FirstVisit(p: {
  name: string;
  setName: (n: string) => void;
  busy: boolean;
  error: string | null;
  waiting: string | null;
  onFriends: () => void;
}) {
  const starters = FIRST?.starters ?? [];
  const [pick, setPick] = useState(starters[0] ?? '');
  const play = (e: FormEvent) => {
    e.preventDefault();
    if (!p.busy && pick) void playFirstGame(p.name, pick);
  };
  return (
    <main className="home first-visit">
      <h1>{t.appTitle}</h1>
      <p className="tagline">{t.first.lead}</p>
      <form className="panel home-form" onSubmit={play}>
        {p.error && (
          <p className="home-error" role="alert">
            {t.errors[p.error] ?? t.errors.CONNECT}
          </p>
        )}
        <h2 className="first-who">{t.first.who}</h2>
        <div className="first-picks" role="radiogroup" aria-label={t.first.who}>
          {starters.map((id) => (
            <button
              type="button"
              key={id}
              role="radio"
              aria-checked={pick === id}
              className={`first-pick${pick === id ? ' chosen' : ''}`}
              onClick={() => setPick(id)}
            >
              <Avatar character={id} size={56} label="" />
              <strong>{charName(id)}</strong>
              <span>{t.first.starters[id] ?? ''}</span>
            </button>
          ))}
        </div>
        <input
          className="first-name"
          value={p.name}
          maxLength={20}
          placeholder={t.first.namePlaceholder}
          aria-label={t.home.yourName}
          onChange={(e) => p.setName(e.target.value)}
        />
        <button type="submit" className="primary first-play" disabled={p.busy || !pick}>
          {t.first.play}
        </button>
        <p className="muted home-hint">{t.first.gentle(FIRST?.bots ?? 2)}</p>
        {p.waiting && (
          <div className="home-wait" role="status">
            <span>{p.waiting}</span>
            <button type="button" onClick={() => void leaveRoom()}>
              {t.home.giveUp}
            </button>
          </div>
        )}
      </form>
      <div className="first-links">
        <button className="link" onClick={p.onFriends}>
          {t.first.friends}
        </button>
        <span aria-hidden>·</span>
        <button className="link" onClick={p.onFriends}>
          {t.first.full(Object.keys(D.characters).length)}
        </button>
      </div>
    </main>
  );
}
