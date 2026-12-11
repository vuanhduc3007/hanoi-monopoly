import { useState, type ReactNode } from 'react';
import { Modal } from './Modal';

/** A button that cannot be taken back: it asks first, and only the second click does it. */
export function ConfirmButton({
  label,
  title,
  body,
  yes,
  no,
  onYes,
  className = 'danger',
}: {
  label: ReactNode;
  title: string;
  /** One paragraph per line. */
  body: string[];
  yes: string;
  no: string;
  onYes: () => void;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setAsking(true)}>
        {label}
      </button>
      {asking && (
        <Modal title={title} onClose={() => setAsking(false)}>
          {body.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <div className="buttons">
            <button onClick={() => setAsking(false)}>{no}</button>
            <button
              className="danger"
              onClick={() => {
                setAsking(false);
                onYes();
              }}
            >
              {yes}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
