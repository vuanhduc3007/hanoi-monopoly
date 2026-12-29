import { concertSellsOn, idleTaxOf, landRush, landRushOn, speculationOf, landRushLone, ownerRentFactorOf, powerPairOf, salaryOf, taxOf, worksOf, type PublicState } from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { money, pct, t } from '../i18n/vi';
import { groupColor } from '../lib/board';
import { forSale, hotelLevel, me, nameOf, ownedBy, skillsOf, traitOf, unmortgageCost } from '../lib/selectors';
import type { RoomView } from '../net/protocol';
import { Print } from '../art/Print';
import { SIGN, tileEffects } from '../lib/tileEffects';
import { sourceName, untilText } from './ActiveEffects';
import { stallSaid } from './Board';
import { Modal } from './Modal';
import { ForceBuy, MortgageBuy } from './MortgageBuy';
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
      return t.tile.jail(money(D.economy.jailFine), D.economy.jailMaxTurns);
    case 'GOTOJAIL':
      return self && traitOf(self, 'ignore_go_to_jail_tile')
        ? t.tile.goToJailImmune
        : self && traitOf(self, 'jail_choice')
        ? t.tile.goToJailChoice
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
  const H = hotelLevel() - 1;
  // The table shows what is really charged: during a Sốt đất, the raised rents of full sets, and
  // of lone land once it follows.
  const factor = landRush(state, D)?.factor ?? 1;
  const lone = landRushLone(state, D);
  const here = def && own.owner ? landRushOn(state, tile.ref, D) : lone;
  const rush = def ? factor : 1;
  /** A house put up before the group is full earns as lone land does. */
  const houses = own?.level ? here : rush;
  const held2 = D.economy.landRushHeld ?? 1;
  const hoarder = own?.owner ? speculationOf(state, own.owner, D) : null;
  const idle = own?.owner ? idleTaxOf(state, own.owner, D)?.tiles.find((x) => x.id === tile.ref) : undefined;
  const stallHost = state.players.find((p) => p.stall?.position === pos && !p.bankrupt);
  const hoarded = !!def?.group && !!hoarder?.now && hoarder.tiles.includes(tile.ref);
  // …and what the owner's characters add (Chủ trọ's groups, Tăng giá phòng but not on a hotel,
  // Tiếp viên's airport, Tù nhân while he is in jail…).
  const roomF = own?.owner ? ownerRentFactorOf(state, tile.ref, false, D) : 1;
  const hotelF = own?.owner ? ownerRentFactorOf(state, tile.ref, true, D) : 1;
  // The hidden passive has a line of its own; the rest of what the owner adds is told as a percentage.
  const pair = own?.owner ? powerPairOf(state, own.owner, D) : null;
  const otherF = roomF / (pair?.properties.includes(tile.ref) ? pair.multiplier : 1);
  const rent = (amount: number, f = roomF, r = rush) => money(Math.ceil(amount * f * r - 1e-9));
  const self = me(room, state);
  const playing = !!self && !self.bankrupt && state.status === 'playing';
  // Works: what its owner can build there, else what I could if it were mine.
  const builder = def && def.kind !== 'property' ? [own.owner, self?.id].find((p) => p && worksOf(state, p, tile.ref, D)) : undefined;
  const works = builder ? worksOf(state, builder, tile.ref, D)! : null;
  const built = (list: 'bonus' | 'multipliers') => (own?.works && works ? ((works.rule[list] as number[] | undefined)?.[own.works - 1] ?? 0) : 0);
  /** Stations and utilities: how many the owner holds. */
  const held = own?.owner && def && def.kind !== 'property' ? ownedBy(state, own.owner).filter((id) => D.ownables[id].kind === def.kind).length : 0;
  const host = state.players.find((p) => p.id === own?.solar);
  const solarRate = host && (skillsOf(host).find((x) => x.skill.type === 'solar_panel')?.skill.rate as number | undefined);
  const concert = state.activeEffects.find((e) => e.effect.type === 'concert' && e.effect.propertyId === tile.ref && concertSellsOn(state, e, D));
  const inForce = def ? tileEffects(state, tile.ref) : [];
  return (
    <Modal title={tile.name} onClose={onClose}>
      {def?.group && <div className="detail-band" style={{ background: groupColor(def.group) }}>{D.groups[def.group].name}</div>}
      {!def && (
        <>
          <p>{whatHappens(pos, state, self)}</p>
          {(tile.ref === 'GO' || tile.ref === 'PARK') && <p className="muted">{t.tile.heritage}</p>}
        </>
      )}
      {stallHost && <p>🍵 {stallSaid(state, room, stallHost.id)}</p>}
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
                  {own.owner && <> · {here > 1 ? t.tile.landRushOn(here) : t.tile.landRushLone}</>}
                </td>
              </tr>
            )}
            {idle && (
              <tr>
                <td colSpan={2} className="tile-rush">
                  🟥 {t.tile.idle(own.stamps ?? 0, money(idle.amount))}
                </td>
              </tr>
            )}
            {hoarded && (
              <tr>
                <td colSpan={2} className="tile-rush">
                  🏷️ {t.tile.speculation(money(Math.ceil(def.price * (D.economy.speculationTax ?? 0) - 1e-9)))}
                </td>
              </tr>
            )}
            {pair?.properties.includes(tile.ref) && (
              <tr>
                <td colSpan={2} className="tile-rush">
                  ⚡💧 {t.pair.tile(pair.multiplier)}
                </td>
              </tr>
            )}
            {otherF > 1 && (
              <tr>
                <td colSpan={2} className="tile-rush">
                  🏠 {(hotelF === roomF ? t.tile.ownerBoost : t.tile.ownerBoostRooms)(pct(otherF - 1))}
                </td>
              </tr>
            )}
            {inForce.map((x) => (
              <tr key={x.active.uid}>
                <td colSpan={2} className="tile-rush">
                  <Print name={SIGN[x.kind === 'rent' ? (x.factor > 1 ? 'up' : 'down') : x.kind]} size={18} /> {sourceName(x.active)}: {t.tile.inForce[x.kind](x.factor - 1)}{' '}
                  <span className="muted">({untilText(room, x.active)})</span>
                </td>
              </tr>
            ))}
            {def.rent && (
              <>
                <tr className="section">
                  <th colSpan={2}>{t.tile.rent}</th>
                </tr>
                <tr className={own.level === 0 ? 'current' : ''}>
                  <th>{t.tile.base}</th>
                  <td>{rent(def.rent.base, roomF, lone)}</td>
                </tr>
                <tr>
                  <th>{state.players.some((p) => p.team !== undefined && p.team !== null) ? t.tile.baseGroupTeam : t.tile.baseGroup}</th>
                  <td>{rent(def.rent.base * D.economy.monopolyBaseRentMultiplier)}</td>
                </tr>
                {Array.from({ length: H }, (_, i) => i + 1).map((n) => (
                  <tr key={n} className={own.level === n ? 'current' : ''}>
                    <th>{t.tile.house(n)}</th>
                    <td>{rent(def.rent![`h${n}` as 'h1'], roomF, houses)}</td>
                  </tr>
                ))}
                <tr className={own.level === H + 1 ? 'current' : ''}>
                  <th>{t.tile.hotel}</th>
                  <td>{rent(def.rent.hotel, hotelF, houses)}</td>
                </tr>
                <tr>
                  <th>{t.tile.buildCost}</th>
                  <td>{money(def.buildCost!)}</td>
                </tr>
              </>
            )}
            {def.kind === 'transport' &&
              D.economy.transportRent.map((r, i) => (
                <tr key={i} className={held === i + 1 ? 'current' : ''}>
                  <th>{t.tile.transportRent(i + 1)}</th>
                  <td>{rent(r + built('bonus'), roomF, i + 1 >= held2 ? rush : lone)}</td>
                </tr>
              ))}
            {def.kind === 'utility' &&
              Object.entries(D.economy.utilityMultiplier).map(([n, m]) => (
                <tr key={n} className={held === Number(n) ? 'current' : ''}>
                  <th colSpan={2}>{t.tile.utilityRent(Number(n), Math.max(m, built('multipliers')) * roomF * (Number(n) >= held2 ? rush : lone))}</th>
                </tr>
              ))}
            {works && (
              <>
                <tr className="section">
                  <th colSpan={2}>{t.tile.works}</th>
                </tr>
                {(works.rule.levels as string[]).map((name, i) => (
                  <tr key={name} className={works.level === i + 1 ? 'current' : ''}>
                    <th>
                      {name} <span className="muted">({t.tile.worksCost(money((works.rule.costs as number[])[i]))})</span>
                    </th>
                    <td>
                      {works.rule.bonus
                        ? t.tile.worksBonus(rent((works.rule.bonus as number[])[i], roomF, here))
                        : t.tile.worksMultiplier((works.rule.multipliers as number[])[i] * roomF * here)}
                    </td>
                  </tr>
                ))}
              </>
            )}
            {host && (
              <tr>
                <td colSpan={2}>{t.tile.solar(nameOf(room, host.id), pct(solarRate ?? 0))}</td>
              </tr>
            )}
            {concert && (
              <tr>
                <td colSpan={2}>🎤 {t.board.concert(tile.name, money(concert.effect.ticket as number), nameOf(room, concert.activator))}</td>
              </tr>
            )}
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
      {def && playing && <ForceBuy id={tile.ref} state={state} playerId={self.id} onDone={onClose} />}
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
