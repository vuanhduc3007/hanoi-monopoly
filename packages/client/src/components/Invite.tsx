import { useState } from 'react';
import { t } from '../i18n/vi';
import { matches } from '../lib/media';
import { copyText, inviteLink } from '../net/connection';

/** What a friend gets: the link and, for browsers that do not carry it over, the code. */
export function invitationText(code: string): string {
  return t.lobby.invitation(code, inviteLink(code));
}

/** Copies the invitation, and says so for a moment. */
export function useCopyInvitation(code: string): [boolean, () => void] {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void copyText(invitationText(code)).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return [copied, copy];
}

/** Phones have a share sheet (Zalo, Messenger…); computers mostly do not. */
const canShare = () => typeof navigator.share === 'function' && matches('(pointer: coarse)');

/** Lobby: copy the invitation, or hand it to the phone's share sheet. */
export function InviteButtons({ code }: { code: string }) {
  const [copied, copy] = useCopyInvitation(code);
  // Closing the share sheet is not an error; where sharing is refused, copying still works.
  const share = () =>
    navigator.share({ text: invitationText(code) }).catch((e: Error) => {
      if (e.name !== 'AbortError') copy();
    });
  return (
    <>
      {canShare() && (
        <button className="primary" onClick={() => void share()}>
          {t.lobby.share}
        </button>
      )}
      <button onClick={copy}>{copied ? t.lobby.copied : t.lobby.copyLink}</button>
    </>
  );
}
