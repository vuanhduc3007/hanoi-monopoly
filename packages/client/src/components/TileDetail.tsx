import { landRush, ownerRentFactorOf, salaryOf, taxOf, type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { money, pct, t } from '../i18n/vi';
import { groupColor } from '../lib/board';
import { forSale, hotelLevel, me, nameOf, traitOf, unmortgageCost } from '../lib/selectors';
import type { RoomView } from '../net/protocol';
import { Modal } from './Modal';
import { MortgageBuy } from './MortgageBuy';
import { TeamTag } from './TeamTag';

/** Tiles nobody can own: what happens to whoever stops there, in this player's own numbers. */
function whatHappens(pos: number, state: PublicState, self: ReturnType<typeof me>): string {
  const tile = D.board[pos];
  const fund = state.config.scholarshipFund;
  // Spectators read the numbers of a player without a character.
  const plain = { ...state, players: state.players.map((p) => ({ ...p, character: null, second: undefined })) };
  const [view, id] = self ? [state, self.id] : [plain, plain.players[0].id];
  switch (tile.ref) {
    case 'GO':
      return t.tile.go(money(salaryOf(view, id, D)));
    case 'JAIL':
      return t.tile.jail(money(D.economy.jailFine), D.economy.jailMaxTurns[state.config.mode]);
    case 'GOTOJAIL':
      return self && traitOf(self, 'ignore_go_to_jail_tile')
        ? t.tile.goToJailImmune
        : t.tile.goToJail(D.board.find((x) => x.ref === 'JAIL')!.name);
    case 'PARK':
      return fund ? t.tile.park(money(state.fund)) : t.tile.parkOff;
    default: {
      if (tile.type !== 'tax') return t.tile.card(tile.name);
      const tax = taxOf(view, id, tile.ref, D);
      return tax > 0 ? t.tile.tax(money(tax), fund) : t.tile.taxFree;
    }
  }
}

/** S5 — price, rent table, owner, buildings, mortgage; other tiles: what happens there. */
export function TileDetail({
  pos,
  state,
  room,
  onClose,
  onAskBuy,
}: {
  pos: number;
  state: PublicState;
  room: RoomView;
  onClose: () => void;
  /** An opponent's tile: open Giao dịch asking for it. */
  onAskBuy?: () => void;
}) {
  const tile = D.board[pos];
  const def = D.ownables[tile.ref];
  const own = state.ownables[tile.ref];
  const H = hotelLevel(state) - 1;
  // The table shows what is really charged: during a Sốt đất, the raised rents.
  const rush = landRush(state, D)?.factor ?? 1;
  // …and what the owner's characters add (Chủ trọ's groups, Tăng giá phòng; not on a hotel).
  const owned = def?.kind === 'property' && !!own.owner;
  const roomF = owned ? ownerRentFactorOf(state, tile.ref, false, D) : 1;
  const hotelF = owned ? ownerRentFactorOf(state, tile.ref, true, D) : 1;
  const rent = (amount: number, f = roomF) => money(Math.ceil(amount * f * rush - 1e-9));
  const self = me(room, state);
  const playing = !!self && !self.bankrupt && state.status === 'playing';
  return (
    <Modal title={tile.name} onClose={onClose}>
      {def?.group && <div className="detail-band" style={{ background: groupColor(def.group) }}>{D.groups[def.group].name}</div>}
      {!def && (
        <>
          <p>{whatHappens(pos, state, self)}</p>
          {(tile.ref === 'GO' || tile.ref === 'PARK') && <p className="muted">{t.tile.heritage}</p>}
        </>
      )}
      {def && (
        <table className="detail">
          <tbody>
            <tr>
              <th>{t.tile.price}</th>
              <td>{money(def.price)}</td>
            </tr>
            <tr>
              <th>{t.tile.owner}</th>
              <td>
                {own.owner ? nameOf(room, own.owner) : t.tile.noOwner}
                {own.owner && <TeamTag team={state.players.find((p) => p.id === own.owner)?.team} short />}
              </td>
            </tr>
            {rush > 1 && (
              <tr>
                <td colSpan={2} className="tile-rush">
                  🔥 {t.tile.landRush(rush)}
                </td>
              </tr>
            )}
            {roomF > 1 && (
              <tr>
                <td colSpan={2} className="tile-rush">
                  🏠 {(hotelF === roomF ? t.tile.ownerBoost : t.tile.ownerBoostRooms)(pct(roomF - 1))}
                </td>
              </tr>
            )}
            {def.rent && (
              <>
                <tr className="section">
                  <th colSpan={2}>{t.tile.rent}</th>
                </tr>
                <tr className={own.level === 0 ? 'current' : ''}>
                  <th>{t.tile.base}</th>
                  <td>{rent(def.rent.base)}</td>
                </tr>
                <tr>
                  <th>{state.players.some((p) => p.team !== undefined && p.team !== null) ? t.tile.baseGroupTeam : t.tile.baseGroup}</th>
                  <td>{rent(def.rent.base * D.economy.monopolyBaseRentMultiplier)}</td>
                </tr>
                {Array.from({ length: H }, (_, i) => i + 1).map((n) => (
                  <tr key={n} className={own.level === n ? 'current' : ''}>
                    <th>{t.tile.house(n)}</th>
                    <td>{rent(def.rent![`h${n}` as 'h1'])}</td>
                  </tr>
                ))}
                <tr className={own.level === H + 1 ? 'current' : ''}>
                  <th>{t.tile.hotel}</th>
                  <td>{rent(def.rent.hotel, hotelF)}</td>
                </tr>
                <tr>
                  <th>{t.tile.buildCost}</th>
                  <td>{money(def.buildCost!)}</td>
                </tr>
              </>
            )}
            {def.kind === 'transport' &&
              D.economy.transportRent.map((r, i) => (
                <tr key={i}>
                  <th>{t.tile.transportRent(i + 1)}</th>
                  <td>{money(r * rush)}</td>
                </tr>
              ))}
            {def.kind === 'utility' &&
              Object.entries(D.economy.utilityMultiplier).map(([n, m]) => (
                <tr key={n}>
                  <th colSpan={2}>{t.tile.utilityRent(Number(n), m * rush)}</th>
                </tr>
              ))}
            <tr className="section">
              <th>{t.tile.mortgage}</th>
              <td>
                {money(def.mortgage)}
                {own.mortgaged && <strong> · {forSale(state, tile.ref) ? t.tile.forSale : t.tile.mortgaged}</strong>}
              </td>
            </tr>
            {own.mortgaged && own.owner && (
              <tr>
                <th>{t.assets.unmortgage}</th>
                <td>{money(unmortgageCost(state, own.owner, tile.ref))}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      {def && playing && <MortgageBuy id={tile.ref} state={state} playerId={self.id} onDone={onClose} />}
      {onAskBuy && (
        <div className="buttons">
          <button className="primary" onClick={onAskBuy}>
            {t.trade.askBuy}
          </button>
        </div>
      )}
    </Modal>
  );
}
