import type { PublicState } from '@hanoi-monopoly/engine';
import { groupName, money, t, tileName } from '../i18n/vi';
import { groupColor } from '../lib/board';
import { D } from '../lib/gameData';
import { landInfo } from '../lib/landInfo';
import { nameOf, ownerColorOf } from '../lib/selectors';
import type { RoomView } from '../net/protocol';

/** Before paying for a tile: its rent, who holds the rest of the group, what it completes or blocks, the cash left. */
export function LandAdvice({ id, state, room, playerId, price }: { id: string; state: PublicState; room: RoomView; playerId: string; price?: number }) {
  const { group } = D.ownables[id];
  const info = landInfo(state, id, playerId);
  const size = info.others.length + 1;
  const set = group ? t.land.group(groupName(group)) : info.kind === 'transport' ? t.land.stations(size) : t.land.utilities;
  const rents = [
    info.kind === 'utility' ? t.land.perPoint(money(info.rent)) : money(info.rent),
    info.rentAll !== null && t.land.withSet(set, info.kind === 'utility' ? t.land.perPoint(money(info.rentAll)) : money(info.rentAll)),
    info.rentHouse !== null && t.land.withHouse(money(info.rentHouse)),
  ].filter(Boolean);
  const cash = state.players.find((p) => p.id === playerId)!.cash;
  return (
    <ul className="land-advice" style={{ borderColor: groupColor(group) }}>
      <li>
        {t.land.rent} <strong>{rents[0]}</strong>
        {rents.slice(1).map((x) => ` · ${x}`)}
      </li>
      <li className="land-others">
        {t.land.others}{' '}
        {info.others.map((x) => (
          <span key={x.id} className="land-tile" style={x.owner ? { borderColor: ownerColorOf(room, state, x.owner) } : undefined}>
            {tileName(x.id)}: {x.owner === playerId ? <strong>{t.land.yours}</strong> : x.owner ? nameOf(room, x.owner) : <em>{t.land.free}</em>}
          </span>
        ))}
      </li>
      {info.gain === 'set' && <li className="land-gain">⭐ {t.land.completes(set)}</li>}
      {info.gain === 'house' && <li className="land-gain">🏠 {t.land.firstHouse(size - 1, size)}</li>}
      {info.rival && <li className="land-rival">⚠️ {t.land.rival(nameOf(room, info.rival), set)}</li>}
      {price !== undefined && cash >= price && (
        <li>
          {t.land.left} <strong>{money(cash - price)}</strong>
        </li>
      )}
    </ul>
  );
}
