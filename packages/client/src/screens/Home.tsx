import { useEffect, useState, type FormEvent } from 'react';
import { TutorialSetting } from '../components/Coach';
import { Modal } from '../components/Modal';
import { t } from '../i18n/vi';
import { D } from '../lib/gameData';
import { createRoom, invitedRoom, joinRoom, leaveRoom, leftRoom, savedName, serverPage, wakeServer } from '../net/connection';
import { useStore } from '../store';

const CODE_LENGTH = D.config.room.roomCodeLength;
const SOLO_BOTS = D.config.room.soloBots ?? 3;
/** Connecting takes longer than this: the server is waking up, so say it. */
const SLOW_MS = 4000;

/** This page is not the server's own one (itch.io). */
const elsewhere = () => new URL(serverPage()).host !== location.host;

/** S1 — create a room, play against the computer, join by code or invite link, how to play. */
export function Home() {
  const conn = useStore((s) => s.conn);
  const error = useStore((s) => s.error);
  const [invite] = useState(invitedRoom);
  const [name, setName] = useState(savedName());
  const [code, setCode] = useState(invite);
  const [donate, setDonate] = useState(false);
  const [slow, setSlow] = useState(false);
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
            <span>{slow || server === 'waking' || server === 'stuck' ? t.home.waking : t.home.connecting}</span>
            <button onClick={() => void leaveRoom()}>{t.home.giveUp}</button>
          </div>
        )}
        {server === 'stuck' && elsewhere() && (
          <div className="home-wait home-stuck" role="status">
            <span>{t.home.serverStuck}</span>
            <a className="button" href={serverPage()} target="_blank" rel="noreferrer">
              {t.home.openServer}
            </a>
          </div>
        )}
        {conn !== 'connecting' && server && !(server === 'stuck' && elsewhere()) && (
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
