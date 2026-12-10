import { mortgageOffer, type PublicState } from '@hanoi-monopoly/engine';
import { money, t } from '../i18n/vi';
import { D } from '../lib/gameData';
import { act } from '../net/connection';

/** Buying an opponent's mortgaged tile: the price, who gets it, or why not yet. */
export function MortgageBuy({ id, state, playerId, onDone }: { id: string; state: PublicState; playerId: string; onDone?: () => void }) {
  const o = mortgageOffer(state, playerId, id, false, D);
  if (o.block === 'notOpponent' || o.block === 'notMortgaged') return null;
  return (
    <div className="mortgage-buy">
      <button
        className="primary"
        disabled={!!o.block}
        onClick={() => {
          act({ type: 'buyMortgaged', propertyId: id });
          onDone?.();
        }}
      >
        {t.tile.buyMortgaged(money(o.price))}
      </button>
      <span className="muted">{o.block ? t.tile.buyMortgagedWhy[o.block] : t.tile.mortgageSplit(money(o.toBank), money(o.toOwner))}</span>
    </div>
  );
}
