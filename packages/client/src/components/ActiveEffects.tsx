import type { PublicState } from '@hanoi-monopoly/engine';
import { cardName, describeEffect, t } from '../i18n/vi';
import { D } from '../lib/gameData';
import { nameOf } from '../lib/selectors';
import type { RoomView } from '../net/protocol';

type Active = PublicState['activeEffects'][number];

/** What it does, with the names of the people it is about. */
function effectText(room: RoomView, { effect: e, activator }: Active): string {
  if (e.type === 'block_rent') return t.board.blockRent(nameOf(room, e.target as string));
  if (e.type === 'stream_fundraiser') return t.board.fundraiser(nameOf(room, activator));
  return describeEffect(e as never);
}

/** The ⏳ cards and skills in force: in the middle of the board, on small screens under the decision. */
export function ActiveEffects({ state, room }: { state: PublicState; room: RoomView }) {
  return (
    <>
      {state.activeEffects.map((e) => (
        <div key={e.uid} className="effect">
          <strong>{e.source.kind === 'card' ? cardName(e.source.cardId) : D.characters[e.source.character]?.skill.name}</strong> —{' '}
          {effectText(room, e)} <span className="muted">({t.board.until(nameOf(room, e.activator))})</span>
        </div>
      ))}
    </>
  );
}
