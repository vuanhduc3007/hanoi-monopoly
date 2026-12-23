import type { PublicState } from '@hanoi-monopoly/engine';
import { cardName, describeEffect, money, sideName, skillName, t, tileName } from '../i18n/vi';
import { D } from '../lib/gameData';
import { pairAtWork } from '../lib/pair';
import { nameOf } from '../lib/selectors';
import type { RoomView } from '../net/protocol';

type Active = PublicState['activeEffects'][number];

/** What it does, with the names of the people it is about. */
function effectText(room: RoomView, { effect: e, activator }: Active): string {
  const who = nameOf(room, activator);
  if (e.type === 'block_rent') return t.board.blockRent(nameOf(room, e.target as string));
  if (e.type === 'stream_fundraiser') return t.board.fundraiser(who, (e.rentShare as number | undefined) ?? 0);
  if (e.type === 'flood') return t.board.flood(sideName(e.side), e.rate as number, (e.ownBonus as number | undefined) ?? 0, who);
  if (e.type === 'close_tile') return t.board.closedTile(tileName(String(e.propertyId)));
  if (e.type === 'burn_luck') return t.board.burnLuck(who, e.rate as number);
  if (e.type === 'promote') return t.board.promote(who);
  if (e.type === 'concert') return t.board.concert(tileName(e.propertyId as string), money(e.ticket as number), who);
  return describeEffect(e as never);
}

/** How long it goes on. */
export function untilText(room: RoomView, e: Active): string {
  if (e.untilUsed) return t.board.untilUsed;
  const who = nameOf(room, e.activator);
  return (e.turns ?? 1) > 1 ? t.board.untilTurns(who, e.turns!) : t.board.until(who);
}

/** The card or the skill it comes from. */
export const sourceName = (e: Active): string =>
  e.source.kind === 'card' ? cardName(e.source.cardId) : skillName(e.effect.type) || (D.characters[e.source.character]?.skill.name ?? '');

/** Is there anything to list? */
export const anyActive = (state: PublicState): boolean => state.activeEffects.length > 0 || !!pairAtWork(state);

/** The ⏳ cards and skills in force, and the hidden passive once it works: in the middle of the board, on small screens under the decision. */
export function ActiveEffects({ state, room }: { state: PublicState; room: RoomView }) {
  const pair = pairAtWork(state);
  return (
    <>
      {pair && (
        <div className="effect">
          <strong>{t.pair.name}</strong> — {t.pair.who(pair.players.map((id) => nameOf(room, id)))}:{' '}
          {t.pair.body(pair.properties.map(tileName).join(', '), pair.multiplier)} <span className="muted">({t.pair.always})</span>
        </div>
      )}
      {state.activeEffects.map((e) => (
        <div key={e.uid} className="effect">
          <strong>{sourceName(e)}</strong> —{' '}
          {effectText(room, e)} <span className="muted">({untilText(room, e)})</span>
        </div>
      ))}
    </>
  );
}
