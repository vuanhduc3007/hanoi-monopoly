import { useEffect, useRef, useState } from 'react';
import { beingSold, idleTaxOf, speculationOf, tradeSuggestions, whyCantPropose, type PlayerState, type PublicState, type Trade as TradeT, type TradeBundle } from '@hanoi-monopoly/engine';
import { groupName, money, t, teamName, tileName } from '../i18n/vi';
import { D } from '../lib/gameData';
import { tradePreview } from '../lib/tradePreview';
import { groupColor, groupedOwnables } from '../lib/board';
import { builtUp, me, nameOf, offersFor, sideMembers, sideTiles, teammates, unmortgageCost } from '../lib/selectors';
import { act } from '../net/connection';
import { pushToast, useStore } from '../store';
import type { RoomView } from '../net/protocol';
import { Coach } from './Coach';
import { Modal } from './Modal';

interface Partner {
  /** Player id, or `t<team>` in team games. */
  key: string;
  /** Who the offer is addressed to (any member of his team may answer it). */
  to: string;
  label: string;
}

/**
 * Who you can trade with: every opponent, or in team games every other team. A team's
 * offer goes to one member (a connected human when there is one) and the whole team sees it.
 */
function partnersOf(state: PublicState, room: RoomView, self: PlayerState): Partner[] {
  const others = state.players.filter((p) => p.id !== self.id && !p.bankrupt && !teammates(state, self.id, p.id));
  if (self.team === undefined || self.team === null) return others.map((p) => ({ key: p.id, to: p.id, label: nameOf(room, p.id) }));
  const teams = [...new Set(others.map((p) => p.team!))];
  return teams.map((team) => {
    const members = others.filter((p) => p.team === team);
    const seat = (id: string) => room.seats.find((x) => x.id === id);
    const to = members.find((m) => seat(m.id)?.control === 'human' && seat(m.id)?.connected) ?? members[0];
    return { key: `t${team}`, to: to.id, label: `${teamName(team)} (${members.map((m) => nameOf(room, m.id)).join(', ')})` };
  });
}

/** "Đội Phượng (crazy)" in team games, the player's name otherwise. */
function sideLabel(state: PublicState, room: RoomView, id: string): string {
  const team = state.players.find((p) => p.id === id)?.team;
  return team !== undefined && team !== null ? `${teamName(team)} (${nameOf(room, id)})` : nameOf(room, id);
}

/** An offer to start from: asking for a tile (Hỏi mua), a suggestion (Gợi ý) or a counter-offer (Trả giá). */
export interface TradeDraft {
  /** Who it goes to (any member of that side). */
  to: string;
  give?: Partial<TradeBundle>;
  get?: Partial<TradeBundle>;
  /** Trả giá: the offer this one answers and replaces. */
  replaces?: string;
}

const fill = (b?: Partial<TradeBundle>): TradeBundle => ({
  cash: b?.cash ?? 0,
  properties: [...(b?.properties ?? [])],
  jailCards: [...(b?.jailCards ?? [])],
});

/**
 * Only what `owner`'s side still holds: a tile picked earlier (a draft, a counter-offer, a
 * suggestion) that has since changed hands is no longer listed, so it must not ride along unseen.
 */
export function visibleBundle(state: PublicState, owner: string, b: TradeBundle): TradeBundle {
  const tiles = new Set(sideTiles(state, owner));
  const cards = new Set(sideMembers(state, owner).flatMap((m) => m.jailCards));
  return {
    cash: b.cash,
    properties: [...new Set(b.properties)].filter((id) => tiles.has(id)),
    jailCards: [...new Set(b.jailCards)].filter((c) => cards.has(c)),
  };
}

/** S7 — two columns (land + cash + CH11), send / accept / reject / counter / cancel, a preview and suggestions. */
export function Trade({
  state,
  room,
  onClose,
  draft,
}: {
  state: PublicState;
  room: RoomView;
  onClose: () => void;
  draft?: TradeDraft | null;
}) {
  const self = me(room, state);
  const partners = self ? partnersOf(state, room, self) : [];
  /** The partner list's key for a player (his team in team games). */
  const keyFor = (id: string) => {
    const team = state.players.find((p) => p.id === id)?.team;
    return team !== undefined && team !== null ? `t${team}` : id;
  };
  const [partnerKey, setPartnerKey] = useState(draft ? keyFor(draft.to) : (partners[0]?.key ?? ''));
  const [give, setGive] = useState<TradeBundle>(fill(draft?.give));
  const [get, setGet] = useState<TradeBundle>(fill(draft?.get));
  const [unmortgage, setUnmortgage] = useState<string[]>([]);
  const [replaces, setReplaces] = useState<string | undefined>(draft?.replaces);
  const [tips, setTips] = useState(false);
  const load = (d: TradeDraft) => {
    setPartnerKey(keyFor(d.to));
    setGive(fill(d.give));
    setGet(fill(d.get));
    setUnmortgage([]);
    setReplaces(d.replaces);
    setTips(false);
  };
  // A new draft while the panel is open (Hỏi mua ô này) replaces the form, never adds to it.
  useEffect(() => {
    if (draft) load(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);
  if (!self) return null;
  const countering = replaces ? state.trades.find((x) => x.id === replaces) : undefined;
  const partner = partners.find((x) => x.key === partnerKey) ?? partners[0];
  const other = partner && state.players.find((p) => p.id === partner.to);
  const team = self.team !== undefined && self.team !== null;
  const incoming = offersFor(state, self.id);
  const outgoing = state.trades.filter((x) => x.from === self.id || teammates(state, x.from, self.id));
  // What is sent is exactly what is ticked on screen.
  const offer = visibleBundle(state, self.id, give);
  const request = other ? visibleBundle(state, other.id, get) : fill();
  const selling = soldNow(state, offer, request);
  const empty = (b: TradeBundle) => !b.cash && !b.properties.length && !b.jailCards.length;

  const send = () => {
    if (!partner || !other) return;
    act({
      type: 'proposeTrade',
      to: partner.to,
      offer,
      request,
      unmortgage: unmortgage.filter((id) => request.properties.includes(id)),
      ...(countering ? { replaces: countering.id } : {}),
    });
    setGive(fill());
    setGet(fill());
    setUnmortgage([]);
    setReplaces(undefined);
  };
  const hoard = speculationOf(state, self.id, D);
  const idle = idleTaxOf(state, self.id, D);
  const suggestions = tips ? tradeSuggestions(state, self.id, D, 5, room.seats.filter((x) => x.bot && x.control === 'bot').map((x) => x.id)).filter((sg) => !soldNow(state, sg.offer, sg.request).length) : [];
  // Against offer spam: one waiting offer per partner, a few per turn.
  const block = partner ? whyCantPropose(state, self.id, partner.to, D, !!countering) : null;

  return (
    <Modal title={t.trade.title} onClose={onClose} wide>
      <Coach state={state} room={room} scope="trade" />
      {team && <p className="muted">{t.trade.teamHint}</p>}
      {!!idle?.amount && <p className="table-note">{t.trade.idleTax(idle.tiles.map((x) => tileName(x.id)).join(', '), money(idle.amount), idle.rising)}</p>}
      {hoard.now && hoard.amount > 0 && (
        <p className="table-note">{t.trade.speculation(hoard.tiles.map(tileName).join(', '), money(hoard.amount))}</p>
      )}
      {incoming.map((x) => (
        <OfferCard
          key={x.id}
          trade={x}
          state={state}
          room={room}
          onCounter={() => load({ to: x.from, give: x.request, get: x.offer, replaces: x.id })}
        />
      ))}
      {outgoing.map((x) => (
        <div key={x.id} className="trade-offer">
          <strong>{t.trade.outgoing}</strong> → {sideLabel(state, room, x.to)}: <Summary trade={x} />
          <button onClick={() => act({ type: 'cancelTrade', tradeId: x.id })}>{t.trade.cancel}</button>
        </div>
      ))}
      {partners.length > 0 && (
        <>
          <div className="trade-tools">
            <button onClick={() => setTips(!tips)} aria-expanded={tips}>
              {t.trade.suggest}
            </button>
            {countering && (
              <span className="trade-countering">
                {t.trade.countering(sideLabel(state, room, countering.from))}{' '}
                <button className="link" onClick={() => setReplaces(undefined)}>
                  {t.trade.cancelCounter}
                </button>
              </span>
            )}
          </div>
          {tips && (
            <div className="trade-suggestions">
              {suggestions.length === 0 && <p className="muted">{t.trade.noSuggestions}</p>}
              {suggestions.map((sg, i) => {
                const who = sideLabel(state, room, sg.to);
                const tiles = (ids: string[]) => ids.map(tileName).join(', ');
                return (
                  <button
                    key={i}
                    className="trade-suggestion"
                    style={{ borderLeftColor: groupColor(sg.group) ?? 'var(--ink)' }}
                    onClick={() => load({ to: sg.to, give: sg.offer, get: sg.request })}
                  >
                    {sg.kind === 'swap'
                      ? t.trade.suggestSwap(tiles(sg.offer.properties), tiles(sg.request.properties), who, groupName(sg.group), sg.offer.cash ? money(sg.offer.cash) : '')
                      : t.trade.suggestBuy(tiles(sg.request.properties), money(sg.offer.cash), who, groupName(sg.group))}
                  </button>
                );
              })}
            </div>
          )}
          <label className="row">
            {team ? t.trade.withTeam : t.trade.with}{' '}
            <select
              value={partner?.key ?? ''}
              onChange={(e) => {
                setPartnerKey(e.target.value);
                setGet(fill());
                setUnmortgage([]);
                // A counter-offer's pre-filled side belongs to that offer only.
                if (replaces) {
                  setGive(fill());
                  setReplaces(undefined);
                }
              }}
            >
              {partners.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <div className="trade-cols">
            <Column
              title={team ? t.trade.teamGives : t.trade.youGive}
              owner={self.id}
              state={state}
              room={room}
              bundle={give}
              setBundle={setGive}
              maxCash={self.cash}
            />
            {other && (
              <Column
                title={team ? t.trade.teamGets : t.trade.youGet}
                owner={other.id}
                state={state}
                room={room}
                bundle={get}
                setBundle={setGet}
                maxCash={other.cash}
                unmortgage={unmortgage}
                setUnmortgage={setUnmortgage}
              />
            )}
          </div>
          {other && <PreviewLine state={state} meId={self.id} otherId={other.id} give={offer} get={request} />}
          {other && !(empty(offer) && empty(request)) && (
            <p className="trade-sending">{t.trade.sending(bundleText(offer), bundleText(request))}</p>
          )}
          <p className="muted">{t.trade.expires}</p>
          {block && <p className="trade-warn">{t.trade.limit[block](partner ? partner.label : '', D.config.tradeLimits?.perPartnerPerTurn ?? 0)}</p>}
          {selling.length > 0 && <p className="trade-warn">{t.trade.waitSelling(selling.map(tileName).join(', '))}</p>}
          <button className="primary" disabled={!partner || !other || !!block || selling.length > 0 || (empty(offer) && empty(request))} onClick={send}>
            {countering ? t.trade.sendCounter : t.trade.send}
          </button>
        </>
      )}
    </Modal>
  );
}

/** One side's tiles, jail cards and cash (in team games: the whole team's). */
function Column(props: {
  title: string;
  owner: string;
  state: PublicState;
  room: RoomView;
  bundle: TradeBundle;
  setBundle: (b: TradeBundle) => void;
  maxCash: number;
  unmortgage?: string[];
  setUnmortgage?: (ids: string[]) => void;
}) {
  const { state, bundle, setBundle } = props;
  const ids = sideTiles(state, props.owner);
  const members = sideMembers(state, props.owner);
  const jailCards = members.flatMap((m) => m.jailCards);
  // Team games: whose tile it is.
  const tag = (id: string) => (members.length > 1 ? nameOf(props.room, state.ownables[id].owner) : null);
  const toggle = (id: string) =>
    setBundle({
      ...bundle,
      properties: bundle.properties.includes(id) ? bundle.properties.filter((x) => x !== id) : [...bundle.properties, id],
    });
  return (
    <div className="trade-col">
      <h4>{props.title}</h4>
      {ids.length === 0 && <p className="muted">{t.trade.none}</p>}
      {groupedOwnables(ids).map(({ key, ids: group }) =>
        group.map((id) => {
          const own = state.ownables[id];
          return (
            <label key={id} className="trade-item" style={{ borderLeftColor: groupColor(key) ?? 'var(--ink)' }}>
              <input
                type="checkbox"
                checked={bundle.properties.includes(id)}
                disabled={(builtUp(state, id) || beingSold(state, id, D)) && !bundle.properties.includes(id)}
                onChange={() => toggle(id)}
              />
              {tileName(id)}
              {builtUp(state, id) && <span className="muted"> ({t.trade.built})</span>}
              {beingSold(state, id, D) && <span className="muted"> ({t.trade.selling})</span>}
              {tag(id) && <span className="muted"> · {tag(id)}</span>}
              {own.mortgaged && <span className="muted"> ({t.tile.mortgaged})</span>}
              {own.mortgaged && props.unmortgage && bundle.properties.includes(id) && (
                <span className="muted">
                  {' '}
                  <input
                    type="checkbox"
                    checked={props.unmortgage.includes(id)}
                    onChange={() =>
                      props.setUnmortgage!(
                        props.unmortgage!.includes(id) ? props.unmortgage!.filter((x) => x !== id) : [...props.unmortgage!, id],
                      )
                    }
                  />
                  {t.trade.unmortgageNow}
                </span>
              )}
            </label>
          );
        }),
      )}
      {jailCards.map((c) => (
        <label key={c} className="trade-item">
          <input
            type="checkbox"
            checked={bundle.jailCards.includes(c)}
            onChange={() =>
              setBundle({
                ...bundle,
                jailCards: bundle.jailCards.includes(c) ? bundle.jailCards.filter((x) => x !== c) : [...bundle.jailCards, c],
              })
            }
          />
          {t.trade.jailCard}
        </label>
      ))}
      <label className="row">
        {t.trade.cash}{' '}
        <input
          type="number"
          min={0}
          max={props.maxCash}
          step={10}
          value={bundle.cash}
          onChange={(e) => setBundle({ ...bundle, cash: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
        />
      </label>
    </div>
  );
}

export function bundleText(b: TradeBundle): string {
  return (
    [...b.properties.map(tileName), ...(b.cash ? [money(b.cash)] : []), ...b.jailCards.map(() => t.trade.jailCard)].join(', ') ||
    t.trade.none
  );
}

/** Tiles of a deal that the engine will not let change hands just now. */
const soldNow = (state: PublicState, ...deal: { properties: string[] }[]) => deal.flatMap((b) => b.properties).filter((id) => beingSold(state, id, D));

function Summary({ trade }: { trade: TradeT }) {
  return (
    <span>
      {bundleText(trade.offer)} ⇄ {bundleText(trade.request)}
    </span>
  );
}

/** What a trade does for me and for them: rough worth, colour groups completed or broken. */
function PreviewLine(props: { state: PublicState; meId: string; otherId: string; give: TradeBundle; get: TradeBundle }) {
  const { give, get } = props;
  if (!give.properties.length && !get.properties.length && !give.cash && !get.cash && !give.jailCards.length && !get.jailCards.length) return null;
  const p = tradePreview(props.state, props.meId, props.otherId, give, get);
  return (
    <div className="trade-preview">
      <span>{t.trade.worth(money(p.gives), money(p.gets))}</span>
      {p.mine.completes.map((g) => (
        <span key={`mc${g}`} className="trade-good">
          ✅ {t.trade.youComplete(groupName(g))}
        </span>
      ))}
      {p.mine.breaks.map((g) => (
        <span key={`mb${g}`} className="trade-warn">
          ⚠️ {t.trade.youBreak(groupName(g))}
        </span>
      ))}
      {p.theirs.completes.map((g) => (
        <span key={`tc${g}`} className="trade-warn">
          ⚠️ {t.trade.theyComplete(groupName(g))}
        </span>
      ))}
    </div>
  );
}

/** A tile as a little deed: its colour bar, its name, and whether it is mortgaged. */
function Deeds({ ids, cash, cards, tag }: { ids: string[]; cash: number; cards: number; tag: string }) {
  return (
    <div className="deeds">
      {ids.map((id) => (
        <span key={id} className="deed" style={{ borderTopColor: groupColor(D.ownables[id]?.group) ?? 'var(--ink)' }}>
          {tileName(id)}
        </span>
      ))}
      {cash > 0 && <span className="deed deed-cash">{money(cash)}</span>}
      {cards > 0 && <span className="deed deed-cash">{t.trade.jailCard}</span>}
      {!ids.length && !cash && !cards && <span className="deed deed-none">{t.trade.none}</span>}
      <span className="deed-tag">{tag}</span>
    </div>
  );
}

/**
 * An offer to me as a card: who wants what, the two sides as deeds, what it does for both,
 * and Đồng ý / Trả giá / Từ chối. Shown on the game screen and in Giao dịch.
 */
export function OfferCard({ trade, state, room, onCounter }: { trade: TradeT; state: PublicState; room: RoomView; onCounter: () => void }) {
  const self = me(room, state)!;
  const mortgaged = trade.offer.properties.filter((id) => state.ownables[id].mortgaged);
  const [unmortgage, setUnmortgage] = useState<string[]>([]);
  const selling = soldNow(state, trade.offer, trade.request);
  const who = sideLabel(state, room, trade.from);
  const getsLand = trade.offer.properties.length > 0;
  const givesLand = trade.request.properties.length > 0;
  const title = getsLand && givesLand ? t.trade.wants(who) : givesLand ? t.trade.wantsBuy(who) : getsLand ? t.trade.wantsSell(who) : t.trade.from(who);
  const p = tradePreview(state, self.id, trade.from, trade.request, trade.offer);
  return (
    <div className="trade-offer incoming offer-card" role="group" aria-label={title}>
      <strong className="offer-title">{title}</strong>
      <div className="offer-sides">
        <Deeds ids={trade.offer.properties} cash={trade.offer.cash} cards={trade.offer.jailCards.length} tag={t.trade.youGetTag} />
        <span className="offer-swap" aria-hidden>
          ⇄
        </span>
        <Deeds ids={trade.request.properties} cash={trade.request.cash} cards={trade.request.jailCards.length} tag={t.trade.youGiveTag} />
      </div>
      {p.mine.completes.map((g) => (
        <p key={`mc${g}`} className="trade-good">
          ✅ {t.trade.full(groupName(g))}
        </p>
      ))}
      {p.mine.breaks.map((g) => (
        <p key={`mb${g}`} className="trade-warn">
          ⚠️ {t.trade.youBreak(groupName(g))}
        </p>
      ))}
      {p.theirs.completes.map((g) => (
        <p key={`tc${g}`} className="trade-warn">
          ⚠️ {t.trade.theyFull(who, groupName(g))}
        </p>
      ))}
      {mortgaged.map((id) => (
        <label key={id} className="row">
          <input
            type="checkbox"
            checked={unmortgage.includes(id)}
            onChange={() => setUnmortgage(unmortgage.includes(id) ? unmortgage.filter((x) => x !== id) : [...unmortgage, id])}
          />
          {t.trade.unmortgageNow} {tileName(id)} ({money(unmortgageCost(state, self.id, id))})
        </label>
      ))}
      {selling.length > 0 && <p className="trade-warn">{t.trade.waitSelling(selling.map(tileName).join(', '))}</p>}
      <div className="buttons">
        <button className="primary" disabled={selling.length > 0} onClick={() => act({ type: 'respondTrade', tradeId: trade.id, accept: true, unmortgage })}>
          {t.trade.accept}
        </button>
        <button onClick={onCounter}>{t.trade.counter}</button>
        <button onClick={() => act({ type: 'respondTrade', tradeId: trade.id, accept: false })}>{t.trade.reject}</button>
      </div>
    </div>
  );
}

/** Says how my offers were answered: accepted, or why not (a computer's reasons). */
export function useTradeAnswers(room: RoomView, state: PublicState | null): void {
  const log = useStore((s) => s.log);
  const seen = useRef(log.length ? log[log.length - 1].id : 0);
  useEffect(() => {
    const self = state && me(room, state);
    const fresh = log.filter((l) => l.id > seen.current);
    if (log.length) seen.current = log[log.length - 1].id;
    if (!self) return;
    for (const { event: e } of fresh) {
      const mine = e.from === self.id || (typeof e.from === 'string' && teammates(state!, e.from, self.id));
      if (e.type === 'tradeRejected' && mine) {
        const who = nameOf(room, e.player as string);
        pushToast('TRADE_ANSWER', (t.trade.refused[String(e.reason)] ?? t.trade.refused.plain)(who));
      }
      if (e.type === 'tradeAccepted') {
        const tr = e.trade as TradeT | undefined;
        if (tr && (tr.from === self.id || teammates(state!, tr.from, self.id))) pushToast('TRADE_ANSWER', t.trade.accepted(nameOf(room, tr.to)));
      }
    }
  }, [log, room, state]);
}
