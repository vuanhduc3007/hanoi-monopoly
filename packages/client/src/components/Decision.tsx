import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  auctionFloor,
  contributionShares,
  sicboStake,
  gambleWorst,
  loanOfferFor,
  looseTilesOf,
  portalTargetsFor,
  marketChoicesOf,
  paradePreview,
  garageOf,
  raisableCash,
  rollOptionsOf,
  tourGuestsOf,
  whyCantBuild,
  whyCantFreeBuild,
  whyCantMarket,
  whyCantRewind,
  type BuildBlock,
  type PublicState,
} from '@hanoi-monopoly/engine';
import { D } from '../lib/gameData';
import { SKILL_LOOK } from '../art/looks';
import { Print } from '../art/Print';
import { VEHICLE_PRINT } from '../lib/fx';
import { cardName, describeCard, money, pct, sicboName, t, tileName } from '../i18n/vi';
import {
  isMyTurn,
  me,
  nameOf,
  ownedBy,
  ownedBySide,
  readySkill,
  skillsOf,
  teammates,
  traitOf,
  unmortgageCost,
  waitingFor,
  type OwnSkill,
} from '../lib/selectors';
import { act, send } from '../net/connection';
import type { RoomView } from '../net/protocol';
import { useAnimSettled } from '../store';
import { ConfirmButton } from './Confirm';
import { LandAdvice } from './LandAdvice';
import { INSTEAD_OF_ROLL, picksTile, refusal, tileChoices, type PickMode, type TilePick } from '../lib/tilePick';

interface Props {
  state: PublicState;
  room: RoomView;
  openAssets: () => void;
  openTrade: () => void;
  /** The player is choosing a tile on the board for a skill. */
  pick?: PickMode;
  setPick?: (mode: PickMode) => void;
}

/** S6 — whatever the game is waiting for, from the viewer's side. */
export function Decision({ state, room, openAssets, openTrade, pick = null, setPick = () => undefined }: Props) {
  const self = me(room, state);
  const pend = state.pending;
  const waiting = waitingFor(state);
  const settled = useAnimSettled();
  if (state.status !== 'playing') return null;
  const mySeat = room.seats.find((x) => x.id === room.you);
  if (mySeat?.control === 'bot' && self && !self.bankrupt) {
    return (
      <section className="panel decision bot-playing">
        <p>{t.act.botPlaying(t.botReason[mySeat.botReason ?? ''] ?? '')}</p>
        <button className="primary" onClick={() => send('reclaim')}>
          {t.act.reclaim}
        </button>
      </section>
    );
  }
  // Let the dice land and the piece arrive before asking anything.
  if (!settled && pend && pend.type !== 'postRoll') {
    return (
      <section className="panel decision">
        <p className="muted">{t.act.moving}</p>
      </section>
    );
  }

  if (pend?.type === 'auction') return <Auction key={pend.propertyId} state={state} room={room} />;

  if (pend?.type === 'sicboBet') return <SicboBet state={state} room={room} />;
  if (pend?.type === 'marketPick' || pend?.type === 'marketBuy') return <Market state={state} room={room} />;
  const mine = !!self && waiting === self.id && !self.bankrupt;
  if (!mine) {
    return (
      <section className="panel decision">
        <p className="muted">{t.act.waitingFor(nameOf(room, waiting))}</p>
      </section>
    );
  }

  /** Nghịch chuyển quang âm: turn the turn back instead of paying. */
  const rewindButton = (
    <button data-coach="skill" onClick={() => act({ type: 'useSkill', skill: 'rewind' })}>
      {t.act.rewindUse(readySkill(self, 'rewind')?.name ?? '')}
    </button>
  );
  /** Short of cash: raise it right here (sell, mortgage, trade) before choosing. */
  const raiseButtons = (
    <>
      <button data-coach="assets" onClick={openAssets}>{t.board.assets}</button>
      <button data-coach="trade" onClick={openTrade}>{t.board.trade}</button>
    </>
  );
  let body: JSX.Element;
  switch (pend?.type) {
    case 'buy': {
      // Con bạc may buy on a bet (Liều ăn nhiều) when a lost bet is still affordable.
      const rule = traitOf(self, 'gamble_payment');
      const canBet =
        !!rule &&
        (rule.kinds as string[]).includes('buy') &&
        pend.price >= ((rule.minAmount as number) ?? 0) &&
        self.cash >= gambleWorst(rule, pend.price);
      body = (
        <>
          <p className="buy-prompt">{t.act.buyPrompt(tileName(pend.propertyId))}</p>
          <LandAdvice id={pend.propertyId} state={state} room={room} playerId={self.id} price={pend.price} />
          <div className="buttons">
            <button className="primary" data-coach="buy" disabled={self.cash < pend.price} onClick={() => act({ type: 'buy' })}>
              {t.act.buy(money(pend.price))}
            </button>
            {canBet && (
              <>
                <button className="bet" onClick={() => act({ type: 'buy', gamble: 'tai' })}>{t.act.buyBet(sicboName('tai'))}</button>
                <button className="bet" onClick={() => act({ type: 'buy', gamble: 'xiu' })}>{t.act.buyBet(sicboName('xiu'))}</button>
              </>
            )}
            <button onClick={() => act({ type: 'declineBuy' })}>{t.act.decline}</button>
          </div>
          <p className="muted decline-hint">{t.act.declineHint(money(auctionFloor(D, { propertyId: pend.propertyId })))}</p>
          {canBet && <p className="muted">{betHint(rule!, pend.price)}</p>}
        </>
      );
      break;
    }
    case 'gamble': {
      const rule = traitOf(self, 'gamble_payment');
      body = (
        <>
          <p className="rent-due">{t.act.gamblePrompt(money(pend.task.amount), reasonOf(pend.task.reason))}</p>
          {rule && <p className="muted">{betHint(rule, pend.task.amount)}</p>}
          <div className="buttons">
            <button className="bet" data-coach="bet" onClick={() => act({ type: 'gamble', pick: 'tai' })}>{t.act.betTai}</button>
            <button className="bet" data-coach="bet" onClick={() => act({ type: 'gamble', pick: 'xiu' })}>{t.act.betXiu}</button>
            <button className="primary pay" onClick={() => act({ type: 'gamble', pick: null })}>
              {t.act.payNormal(money(pend.task.amount))}
            </button>
          </div>
        </>
      );
      break;
    }
    case 'postRoll': {
      const sum = pend.dice.reduce((a, b) => a + b, 0) + (pend.extra ?? 0);
      const adjust = traitOf(self, 'adjust_roll');
      const may = rollOptionsOf(state, D)!;
      const dirs: number[] = (adjust?.directions as number[]) ?? [1, -1];
      // Bay nhanh: one more die on top (not on the roll that leaves jail).
      const thirdDie = may.thirdDie ? readySkill(self, 'third_die') : undefined;
      body = (
        <>
          <p>{t.act.postRoll(sum)}</p>
          <div className="buttons">
            {may.adjust && dirs.includes(-1) && <button onClick={() => act({ type: 'adjustStep', delta: -1 })}>{t.act.stepMinus}</button>}
            {may.adjust && dirs.includes(1) && <button onClick={() => act({ type: 'adjustStep', delta: 1 })}>{t.act.stepPlus}</button>}
            {may.reroll && <button onClick={() => act({ type: 'useSkill', skill: 'reroll' })}>{t.act.reroll}</button>}
            {thirdDie && <button onClick={() => act({ type: 'useSkill', skill: 'third_die' })}>{t.act.thirdDie(thirdDie.name)}</button>}
            <button className="primary" onClick={() => act({ type: 'confirmRoll' })}>
              {may.stays ? t.act.stayInJail : t.act.confirm}
            </button>
          </div>
        </>
      );
      break;
    }
    case 'chooseCard':
      body = (
        <>
          <p>{t.act.chooseCard}</p>
          <div className="card-choice">
            {pend.options.map((id) => (
              <button key={id} className={`card-flip deck-${D.cards[id].deck}`} onClick={() => act({ type: 'chooseCard', cardId: id })}>
                <div className="card-name">{cardName(id)}</div>
                <div className="card-text">{describeCard(id)}</div>
              </button>
            ))}
          </div>
        </>
      );
      break;
    case 'payRent': {
      const owner = state.ownables[pend.propertyId]?.owner;
      const off = pend.discount ? ((readySkill(self, 'rent_discount')?.rate as number) ?? 0) : 0;
      body = (
        <>
          <p className="rent-due">
            {t.act.rentDue(tileName(pend.propertyId), nameOf(room, owner), money(pend.task.amount))}
          </p>
          <div className="buttons">
            <button className="primary pay" data-coach="pay" onClick={() => act({ type: 'payRent' })}>
              {t.act.payRent(money(pend.task.amount))}
            </button>
            {pend.discount && (
              <button data-coach="skill" onClick={() => act({ type: 'useSkill', skill: 'rent_discount' })}>
                {t.act.rentDiscountUse(money(Math.ceil(pend.raw * (1 - off) - 1e-9)))}
              </button>
            )}
            {pend.rewind && rewindButton}
            {self.cash < pend.task.amount && raiseButtons}
          </div>
        </>
      );
      break;
    }
    case 'payTax':
      // Only asked when the turn can be turned back; everybody else's tax is paid at once.
      body = (
        <>
          <p className="rent-due">{t.act.taxDue(tileName(pend.task.reason), money(pend.task.amount))}</p>
          <div className="buttons">
            <button className="primary pay" data-coach="pay" onClick={() => act({ type: 'payRent' })}>
              {t.act.payRent(money(pend.task.amount))}
            </button>
            {rewindButton}
            {self.cash < pend.task.amount && raiseButtons}
          </div>
        </>
      );
      break;
    case 'jailChoice':
      body = (
        <>
          <p className="rent-due">{t.act.jailChoice}</p>
          <div className="buttons">
            <button className="primary" onClick={() => act({ type: 'jailChoice', go: false })}>
              {t.act.jailSkip}
            </button>
            <button onClick={() => act({ type: 'jailChoice', go: true })}>{t.act.jailGo}</button>
          </div>
          <p className="muted">{t.act.jailChoiceHint}</p>
        </>
      );
      break;
    case 'revealCard':
      body = <p>{t.act.flipHint}</p>;
      break;
    case 'eventCancel':
      body = (
        <>
          <p>{t.act.eventCancel(cardName(pend.cardId))}</p>
          <p className="muted">{describeCard(pend.cardId)}</p>
          <div className="buttons">
            <button className="primary" onClick={() => act({ type: 'useSkill', skill: 'cancel_event_for_self' })}>
              {t.act.useSkill}
            </button>
            <button onClick={() => act({ type: 'declineSkill' })}>{t.act.skip}</button>
          </div>
        </>
      );
      break;
    case 'liquidation': {
      const loan = loanOfferFor(state, self.id, D);
      // "Declare bankruptcy" first sells and mortgages whatever is needed (GDD 4.10): say which
      // of the two endings this click has.
      const canPay = raisableCash(state, self.id, D) >= pend.task.amount;
      const giveUp = () => act({ type: 'declareBankruptcy' });
      body = (
        <>
          {pend.task.kind === 'rent' && D.ownables[pend.task.reason] && (
            <p className="rent-due">
              {t.act.rentDue(tileName(pend.task.reason), nameOf(room, pend.task.owner), money(pend.task.amount))}
            </p>
          )}
          <p>{t.act.liquidation(money(pend.task.amount), money(self.cash))}</p>
          <div className="buttons">
            {loan && (
              <button onClick={() => act({ type: 'borrow' })}>
                {t.act.borrow(nameOf(room, loan.lender), money(loan.amount), money(loan.owed))}
              </button>
            )}
            <button data-coach="assets" onClick={openAssets}>{t.board.assets}</button>
            <button data-coach="trade" onClick={openTrade}>{t.board.trade}</button>
            <button className="primary" disabled={self.cash < pend.task.amount} onClick={() => act({ type: 'payDebt' })}>
              {t.act.payDebt}
            </button>
            {canPay ? (
              self.cash < pend.task.amount && (
                <ConfirmButton
                  className=""
                  label={t.act.autoRaise}
                  title={t.act.autoRaiseTitle}
                  body={[t.act.autoRaiseBody]}
                  yes={t.act.autoRaiseConfirm}
                  no={t.act.notYet}
                  onYes={giveUp}
                />
              )
            ) : (
              <ConfirmButton
                label={t.act.bankrupt}
                title={t.act.bankruptTitle}
                body={[
                  t.act.bankruptBody,
                  t.act.bankruptTrade,
                  ...(traitOf(self, 'bailout') || traitOf(self, 'revive') ? [t.act.bankruptSaved] : []),
                ]}
                yes={t.act.bankruptConfirm}
                no={t.act.notYet}
                onYes={giveUp}
              />
            )}
          </div>
        </>
      );
      break;
    }
    case 'inheritMortgage': {
      const full = unmortgageCost(state, self.id, pend.propertyId);
      const interest = full - D.ownables[pend.propertyId].mortgage;
      body = (
        <>
          <p>{t.act.inherit(tileName(pend.propertyId))}</p>
          <div className="buttons">
            <button disabled={self.cash < full} onClick={() => act({ type: 'resolveMortgage', unmortgage: true })}>
              {t.act.inheritUnmortgage(money(full))}
            </button>
            <button className="primary" onClick={() => act({ type: 'resolveMortgage', unmortgage: false })}>
              {t.act.inheritKeep(money(interest))}
            </button>
          </div>
        </>
      );
      break;
    }
    default:
      body = <TurnActions state={state} room={room} pick={pick} setPick={setPick} />;
  }
  return <section className={`panel decision${pick ? ' picking' : ''}`}>{body}</section>;
}

function TurnActions({
  state,
  room,
  pick,
  setPick,
}: {
  state: PublicState;
  room: RoomView;
  pick: PickMode;
  setPick: (mode: PickMode) => void;
}) {
  const self = me(room, state)!;
  const roll = state.turn.phase === 'roll';
  if (!isMyTurn(room, state)) return null;
  const jailbreak = readySkill(self, 'free_jail_exit');
  if (pick) return <Picking state={state} room={room} pick={pick} setPick={setPick} />;
  return (
    <>
      {self.inJail && roll && <p>{t.act.jailPrompt}</p>}
      {roll && self.gear !== undefined && <p>{t.act.gear.next(self.gear)}</p>}
      <div className="buttons">
        {self.inJail && roll && (
          <>
            <button data-coach="roll" disabled={self.cash < D.economy.jailFine} onClick={() => act({ type: 'payJailFine' })}>
              {t.act.payFine(money(D.economy.jailFine))}
            </button>
            {self.jailCards.length > 0 && <button onClick={() => act({ type: 'useJailCard' })}>{t.act.useJailCard}</button>}
            {jailbreak && <button onClick={() => act({ type: 'useSkill', skill: 'free_jail_exit' })}>{jailbreak.name}</button>}
          </>
        )}
        {roll ? (
          <button className="primary" data-coach="roll" onClick={() => act({ type: 'roll' })}>
            {t.act.roll}
          </button>
        ) : null}
        {!roll && (
          <button className="primary" data-coach="endTurn" onClick={() => act({ type: 'endTurn' })}>
            {t.act.endTurn}
          </button>
        )}
      </div>
      {skillsOf(self).map((own) => (
        <TurnSkill key={own.skill.type} own={own} state={state} room={room} setPick={setPick} />
      ))}
    </>
  );
}

/** A tile is being chosen on the board: what to press, what the chosen one means, and the button that does it. */
function Picking({ state, room, pick, setPick }: { state: PublicState; room: RoomView; pick: TilePick; setPick: (mode: PickMode) => void }) {
  const self = me(room, state)!;
  const choices = tileChoices(state, room, self, pick);
  const chosen = pick.at === undefined ? undefined : choices.get(pick.at);
  const areas = new Map([...choices].flatMap(([pos, c]) => (c.area ? [[c.area, { pos, say: c.say }] as const] : [])));
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus({ preventScroll: true }), []);
  // The panel's own buttons go away once pressed: the keyboard goes on to the one that does it.
  // (Chosen on the board, the focus stays on the tile: a second press there does it too.)
  const go = useRef<HTMLButtonElement>(null);
  const [byPanel, setByPanel] = useState(false);
  useEffect(() => {
    if (!byPanel) return;
    setByPanel(false);
    go.current?.focus({ preventScroll: true });
  }, [byPanel]);
  return (
    <div className="picking-panel">
      <p className="travel-hint">
        <SkillPrint skill={pick.skill} />
        {pick.from ? t.act.pick.moveTo(tileName(pick.from)) : t.act.pick.hint[pick.skill]}</p>
      <div role="status">
        {chosen && <p className="pick-said">{chosen.say}</p>}
        {!chosen && pick.no !== undefined && <p className="pick-refused">{refusal(state, self, pick, pick.no)}</p>}
      </div>
      <div className="buttons">
        {!chosen &&
          [...areas].map(([area, { pos, say }]) => (
            <button
              key={area}
              style={{ borderColor: D.groups[area]?.color }}
              onClick={() => {
                setPick({ ...pick, at: pos, no: undefined });
                setByPanel(true);
              }}
            >
              {say}
            </button>
          ))}
        {chosen && (
          <button
            ref={go}
            className="primary"
            onClick={() => {
              setPick(null);
              act({ type: 'useSkill', skill: pick.skill, ...chosen.how });
            }}
          >
            {t.act.pick.go[pick.skill] ?? t.act.pick.ok}
          </button>
        )}
        {pick.from && <button onClick={() => setPick({ skill: pick.skill })}>{t.act.pick.moveAgain}</button>}
        <button ref={cancel} onClick={() => setPick(null)}>
          {t.act.pick.cancel}
        </button>
      </div>
      {chosen && <p className="muted pick-again">{t.act.pick.again}</p>}
    </div>
  );
}

/** The print of a skill, as on its card. */
const SkillPrint = ({ skill }: { skill: string }) => (SKILL_LOOK[skill] ? <Print name={SKILL_LOOK[skill].print} size={26} className="in-words" /> : null);

/** One of the player's skills during their own turn: the button, and whatever it has to ask (a target, a tile…). */
function TurnSkill({ own, state, room, setPick }: { own: OwnSkill; state: PublicState; room: RoomView; setPick: (mode: PickMode) => void }) {
  const self = me(room, state)!;
  const { skill } = own;
  const use = (how: { target?: string; group?: string; propertyId?: string; from?: string; side?: number; position?: number; stage?: number } = {}) =>
    act({ type: 'useSkill', skill: skill.type, ...how });
  const [open, setOpen] = useState(false);
  if (own.used) {
    return own.cooldown ? <p className="muted skill-cooldown">{t.act.skillCooldown(skill.name, own.cooldown)}</p> : null;
  }
  if (state.pending) return null;
  if (INSTEAD_OF_ROLL.includes(skill.type) && (state.turn.phase !== 'roll' || self.inJail)) {
    return <p className="muted skill-cooldown">{self.inJail ? t.act.notInJail(skill.name) : t.act.beforeRoll(skill.name)}</p>;
  }
  if (picksTile(skill.type)) {
    const none = tileChoices(state, room, self, { skill: skill.type }).size === 0;
    return (
      <div className="skill">
        <button data-coach="skill" disabled={none} onClick={() => setPick({ skill: skill.type })}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {skill.name}
        </button>
        {none && (
          <span className="muted"> {skill.type === 'free_build' ? t.act.noTargetsWhy(freeBuildReason(state, self.id)) : t.act.pick.none[skill.type]}</span>
        )}
      </div>
    );
  }
  const isOpponent = (id: string) => id !== self.id && !teammates(state, self.id, id);
  /** A skill that asks something first: the button opens the choices. */
  const choosing = (label: string, hint: string, choices: ReactNode, disabled = false) => (
    <div className="skill">
      <button data-coach="skill" disabled={disabled} aria-expanded={open} onClick={() => setOpen(!open)}>
        <SkillPrint skill={skill.type} />
          {t.act.skills}: {label}
      </button>
      {(open || disabled) && (
        <div className="buttons">
          <span className="muted">{hint}</span>
          {!disabled && choices}
        </div>
      )}
    </div>
  );
  if (skill.type === 'pk_live') {
    return choosing(
      skill.name,
      t.act.pkPick,
      state.players
        .filter((p) => isOpponent(p.id) && !p.bankrupt)
        .map((p) => (
          <button key={p.id} onClick={() => (setOpen(false), use({ target: p.id }))}>
            {nameOf(room, p.id)} · {money(p.cash)}
          </button>
        )),
    );
  }
  if (skill.type === 'arrest') {
    const targets = state.players.filter((p) => isOpponent(p.id) && !p.bankrupt && !p.inJail);
    return choosing(
      skill.name,
      targets.length ? t.act.arrestPick : t.act.arrestNobody,
      targets.map((p) => (
        <button key={p.id} onClick={() => (setOpen(false), use({ target: p.id }))}>
          {nameOf(room, p.id)} · {D.board[p.position].name}
        </button>
      )),
      targets.length === 0,
    );
  }
  if (skill.type === 'tour') {
    const here = self.position === 0;
    return (
      <div className="skill">
        <button data-coach="skill" disabled={here} title={here ? t.act.tourHere : undefined} onClick={() => use()}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {t.act.tour(skill.name, tourGuestsOf(state, self.id, D).length, money(skill.ticket as number))}
        </button>
      </div>
    );
  }
  if (skill.type === 'overtime' || skill.type === 'self_jail') {
    return (
      <div className="skill">
        <button data-coach="skill" onClick={() => use()}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {skill.type === 'overtime' ? t.act.overtime(skill.name) : t.act.selfJail(skill.name)}
        </button>
      </div>
    );
  }
  if (skill.type === 'promote') {
    const waits = state.activeEffects.some((e) => e.effect.type === 'promote' && e.activator === self.id);
    return (
      <div className="skill">
        {waits ? (
          <p className="muted skill-cooldown">{t.act.promoteWaiting(skill.name)}</p>
        ) : (
          <button data-coach="skill" onClick={() => use()}>
            <SkillPrint skill={skill.type} />
          {t.act.skills}: {skill.name}
          </button>
        )}
      </div>
    );
  }
  if (skill.type === 'forced_loan') {
    // Giải ngân: he picks the borrower, who pays back on passing the start — so say how far each one is from it.
    const amount = skill.amount as number;
    const owed = Math.ceil(amount * (skill.repayRate as number) - 1e-9);
    const poor = self.cash < amount;
    const targets = state.players.filter((p) => isOpponent(p.id) && !p.bankrupt);
    return choosing(
      t.act.forcedLoan(skill.name, money(amount), money(owed)),
      poor ? t.act.forcedLoanPoor(money(amount)) : t.act.forcedLoanPick,
      targets.map((p) => (
        <button key={p.id} onClick={() => (setOpen(false), use({ target: p.id }))}>
          {nameOf(room, p.id)} · {t.act.forcedLoanFar(D.board.length - p.position)}
        </button>
      )),
      poor || targets.length === 0,
    );
  }
  if (skill.type === 'portal') {
    // Mở cổng: before the roll (instead of it) or after it; he picks who to swap with.
    const targets = self.inJail ? [] : portalTargetsFor(state, self.id, D);
    return (
      <div className="skill">
        <button data-coach="skill" disabled={targets.length === 0} title={t.act.portalTitle} onClick={() => setOpen(!open)}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {t.act.portal(skill.name)}
        </button>
        {open && targets.length > 0 && (
          <div className="buttons">
            <span className="muted">{t.act.portalPick}</span>
            {targets.map((id) => {
              const q = state.players.find((x) => x.id === id)!;
              return (
                <button key={id} onClick={() => (setOpen(false), use({ target: id }))}>
                  {nameOf(room, id)} · {D.board[q.position].name}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }
  if (skill.type === 'scholarship') {
    const fromFund = state.config.scholarshipFund ? Math.min(state.fund, skill.maxAmount as number) : 0;
    const amount = fromFund > 0 ? fromFund : (skill.fallbackAmount as number);
    return (
      <div className="skill">
        <button data-coach="skill" onClick={() => use()}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {t.act.scholarship(skill.name, money(amount), fromFund > 0)}
        </button>
      </div>
    );
  }
  // Nghịch chuyển quang âm: only at the end of his own turn; says why it cannot be used.
  if (skill.type === 'rewind') {
    if (self.inJail) return <p className="muted skill-cooldown">{t.act.notInJail(skill.name)}</p>;
    if (state.turn.phase !== 'end') return <p className="muted skill-cooldown">{t.act.atTurnEnd(skill.name)}</p>;
    const why = whyCantRewind(state, self.id, D);
    return (
      <div className="skill">
        <button data-coach="skill" disabled={!!why} onClick={() => use()}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {skill.name}
        </button>
        {why && why !== 'notReady' && <span className="muted"> {t.act.rewindWhy[why]}</span>}
      </div>
    );
  }
  if (skill.type === 'market') {
    const why = whyCantMarket(state, D);
    return (
      <div className="skill">
        <button data-coach="skill" disabled={!!why} onClick={() => use()}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {t.act.market.use(skill.name, sellersNow(state))}
        </button>
        {why && <span className="muted"> {t.act.market.none}</span>}
      </div>
    );
  }
  if (skill.type === 'parade') {
    if (self.inJail) return <p className="muted skill-cooldown">{t.act.notInJail(skill.name)}</p>;
    const reach = [...new Set(paradePreview(state, self.id, D).flatMap((x) => x.swept))];
    return (
      <div className="skill">
        <button data-coach="skill" onClick={() => use()}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {t.act.parade.use(skill.name)}
        </button>
        <span className="muted"> {reach.length ? t.act.parade.hint(reach.map((id) => nameOf(room, id)).join(', ')) : t.act.parade.nobody}</span>
      </div>
    );
  }
  if (skill.type === 'burn_luck') {
    const luck = self.luck ?? 0;
    if (!luck) return <p className="muted skill-cooldown">{t.act.noLuck(skill.name)}</p>;
    return (
      <div className="skill">
        <button data-coach="skill" onClick={() => use()}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {t.act.burnLuck(skill.name, money(luck * (skill.cash as number)), pct(luck * (skill.rentRate as number)))}
        </button>
      </div>
    );
  }
  if (skill.type === 'gear_down') {
    const garage = garageOf(state, self.id, D);
    if (!garage || garage.best === 0) return <p className="muted skill-cooldown">{t.act.gear.noOlder(skill.name)}</p>;
    if (garage.oneDie) return <p className="muted skill-cooldown">{t.act.gear.oneDie(skill.name)}</p>;
    return choosing(
      t.act.gear.use(skill.name),
      t.act.gear.pick,
      garage.stages.slice(0, garage.best).map((v, stage) => (
        <button key={stage} onClick={() => (setOpen(false), use({ stage }))}>
          <Print name={VEHICLE_PRINT[stage]} size={26} className="in-words" />
          {v.name} · {t.act.gear.reach(v.dice === 1 ? 1 : 2, v.dropLowest ? 12 : v.dice * 6)}
        </button>
      )),
    );
  }
  // One-click skills: what they bring is on the button.
  if (skill.type === 'host_sicbo' || skill.type === 'collect_contribution' || skill.type === 'stream_fundraiser') {
    const crowd = state.players.filter((p) => isOpponent(p.id) && !p.bankrupt).length;
    const label =
      skill.type === 'host_sicbo'
        ? t.act.sicboStakes(skill.name, money(sicboStake(skill, crowd)))
        : skill.type === 'collect_contribution'
          ? t.act.collectSum(skill.name, money(contributionShares(skill, crowd).toSelf * crowd))
          : t.act.onAir(skill.name, money((skill.opening as number | undefined) ?? 0));
    return (
      <div className="skill">
        <button data-coach="skill" onClick={() => use()}>
          <SkillPrint skill={skill.type} />
          {t.act.skills}: {label}
        </button>
      </div>
    );
  }
  if (skill.type !== 'block_rent') return null;
  return choosing(
    skill.name,
    t.act.chooseTarget,
    state.players
      .filter((p) => isOpponent(p.id) && !p.bankrupt)
      .map((p) => (
        <button key={p.id} onClick={() => (setOpen(false), use({ target: p.id }))}>
          {nameOf(room, p.id)}
        </button>
      )),
  );
}

/** How many would have to sell a tile at a market now. */
const sellersNow = (state: PublicState): number => state.players.filter((p) => looseTilesOf(state, p.id, D).length > 0).length;

/** Thợ xây: may the free house go here? "noCash" never blocks a free house. */
function freeBuildBlock(state: PublicState, playerId: string, id: string): BuildBlock | null {
  const why = whyCantFreeBuild(state, playerId, id, D);
  return why === 'noCash' ? null : why;
}

/** Why Tự tay xây has no tile: no land at all, or the most common block over the player's land. */
function freeBuildReason(state: PublicState, playerId: string): string {
  const land = Object.keys(state.ownables).filter((id) => ownedBySide(state, id, playerId) && D.ownables[id].kind === 'property');
  if (land.length === 0) return t.act.noLand;
  const counts = new Map<BuildBlock, number>();
  for (const id of land) {
    const b = freeBuildBlock(state, playerId, id);
    if (b) counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
  if (top === 'needFullGroup') {
    // The lone-tile house ("nhà chui") is already standing somewhere: say where, not just "need the group".
    // (A house anyone could build there, with 2 of 3 tiles, answers 'earlyMax' instead.)
    const chui = land.find((id) => state.ownables[id].level > 0 && whyCantBuild(state, playerId, id, D) === 'needFullGroup');
    if (chui) return t.act.chuiUsed(tileName(chui));
  }
  return top ? t.assets.why[top] : t.act.noTargets;
}

/** "Thắng chỉ trả … · thua trả … · ra bão trả …" for Con bạc's bets. */
function betHint(rule: Record<string, unknown>, amount: number): string {
  const up = (x: number) => Math.ceil(x - 1e-9);
  return t.act.buyBetHint(
    money(up(amount * (1 - (rule.winRate as number)))),
    money(gambleWorst(rule as { type: string }, amount)),
    money(Math.max(0, up(amount * (1 - (rule.jackpotRate as number))))),
  );
}

function reasonOf(reason: string): string {
  if (reason === 'TAX1' || reason === 'TAX2') return ` (${tileName(reason)})`;
  if (reason === 'jailFine') return ' (phạt Bãi giữ xe)';
  if (reason === 'speculation') return ` (${t.reasons.speculation})`;
  if (D.cards[reason]) return ` (${cardName(reason)})`;
  return '';
}

/** Mở sòng: every bettor picks Tài / Xỉu at the same time; everyone sees who has bet what. */
function SicboBet({ state, room }: { state: PublicState; room: RoomView }) {
  const pend = state.pending as Extract<PublicState['pending'], { type: 'sicboBet' }>;
  const self = me(room, state);
  const mine = !!self && !self.bankrupt && pend.waiting.includes(self.id);
  return (
    <section className="panel decision sicbo-table">
      <p>
        <strong>{t.sicboTitle(nameOf(room, pend.host))}</strong>
      </p>
      {mine ? (
        <>
          <p>{t.act.sicboBetPrompt(nameOf(room, pend.host), money(pend.stake))}</p>
          <div className="buttons">
            <button className="bet" data-coach="bet" onClick={() => act({ type: 'placeBet', pick: 'tai' })}>{t.act.betTai}</button>
            <button className="bet" data-coach="bet" onClick={() => act({ type: 'placeBet', pick: 'xiu' })}>{t.act.betXiu}</button>
          </div>
        </>
      ) : (
        <p className="muted">{t.act.sicboWaiting(pend.waiting.length)}</p>
      )}
      <ul className="sicbo-bets">
        {pend.order.map((id) => (
          <li key={id} className={pend.bets[id] ? 'bet-done' : 'muted'}>
            {nameOf(room, id)}: {pend.bets[id] ? sicboName(pend.bets[id]) : t.act.sicboChoosing}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What a tile of the market does for the viewer's own colour groups. */
function helpOf(state: PublicState, playerId: string, id: string): { text: string; full: boolean } | null {
  const all = D.groups[D.ownables[id].group!].properties;
  const have = all.filter((x) => x !== id && ownedBySide(state, x, playerId)).length;
  if (!have) return null;
  const full = have + 1 === all.length;
  return { full, text: full ? t.act.market.completes : t.act.market.helps(have + 1, all.length) };
}

/** Phiên chợ: everybody picks what somebody else has to sell, then they buy one after the other. */
function Market({ state, room }: { state: PublicState; room: RoomView }) {
  const pend = state.pending as Extract<PublicState['pending'], { type: 'marketPick' | 'marketBuy' }>;
  const self = me(room, state);
  const alive = !!self && !self.bankrupt;
  const land = (id: string, extra: ReactNode, onClick: () => void, disabled = false) => (
    <button key={id} className="market-tile" style={{ borderColor: D.groups[D.ownables[id].group!].color }} disabled={disabled} onClick={onClick}>
      <strong>{tileName(id)}</strong> {money(D.ownables[id].price)}
      {extra}
    </button>
  );
  const help = (id: string) => {
    const h = alive ? helpOf(state, self!.id, id) : null;
    return h && <em className={h.full ? 'market-full' : ''}> · {h.text}</em>;
  };
  if (pend.type === 'marketPick') {
    const mine = alive ? pend.picks.filter((x) => x.chooser === self!.id && !x.tile) : [];
    return (
      <section className="panel decision market">
        <p>
          <strong>{t.act.market.title(nameOf(room, pend.host))}</strong>
        </p>
        {mine.length > 0 && <p className="muted">{t.act.market.pickHint}</p>}
        {mine.map((x) => (
          <div key={x.seller}>
            <p>{t.act.market.pick(nameOf(room, x.seller))}</p>
            <div className="buttons">
              {x.options.map((id) => land(id, <>{state.ownables[id].mortgaged && <span className="muted"> · {t.act.market.mortgaged}</span>}{help(id)}</>, () => act({ type: 'marketPick', seller: x.seller, propertyId: id })))}
            </div>
          </div>
        ))}
        {mine.length === 0 && <p className="muted">{t.act.market.waiting(pend.waiting.length)}</p>}
        <ul className="sicbo-bets">
          {pend.picks
            .filter((x) => !mine.includes(x))
            .map((x) => (
              <li key={x.seller} className={x.tile ? 'bet-done' : 'muted'}>
                {x.tile ? t.act.market.chosen(nameOf(room, x.seller), tileName(x.tile)) : t.act.market.choosing(nameOf(room, x.seller), nameOf(room, x.chooser))}
              </li>
            ))}
        </ul>
      </section>
    );
  }
  const buying = alive && pend.player === self!.id;
  const may = buying ? marketChoicesOf(state, self!.id, D) : [];
  const later = pend.line.filter((id) => !state.players.find((p) => p.id === id)?.bankrupt);
  return (
    <section className="panel decision market">
      <p>
        <strong>{t.act.market.title(nameOf(room, pend.host))}</strong>
      </p>
      <p>{buying ? t.act.market.buy : t.act.market.buyTurn(nameOf(room, pend.player))}</p>
      <div className="buttons">
        {pend.stall.map(({ id, from }) => {
          const ownSide = alive && (from === self!.id || teammates(state, from, self!.id));
          const no = !buying || may.includes(id) ? null : ownSide ? t.act.market.ownSide : t.act.market.dear;
          return land(
            id,
            <>
              <span className="muted"> {t.act.market.from(nameOf(room, from))}</span>
              {no ? <span className="muted"> · {no}</span> : help(id)}
            </>,
            () => act({ type: 'marketBuy', propertyId: id }),
            !may.includes(id),
          );
        })}
        {buying && <button className="primary" onClick={() => act({ type: 'marketBuy', propertyId: null })}>{t.act.market.pass}</button>}
      </div>
      {later.length > 0 && <p className="muted">{t.act.market.next(later.map((id) => nameOf(room, id)).join(', '))}</p>}
    </section>
  );
}

function Auction({ state, room }: { state: PublicState; room: RoomView }) {
  const pend = state.pending as Extract<PublicState['pending'], { type: 'auction' }>;
  const self = me(room, state);
  const { minIncrement } = D.economy.auction;
  const start = auctionFloor(D, pend);
  const min = pend.highBidder ? pend.highBid + minIncrement : start;
  const [amount, setAmount] = useState(min);
  const [passed, setPassed] = useState(false);
  const eligible = !!self && pend.eligible.includes(self.id) && !self.bankrupt;
  const value = Math.max(amount, min);
  // Whoever leads (or whose teammate does: one wallet) has nothing to raise.
  const leads = pend.highBidder !== null && pend.highBidder === self?.id;
  const teamLeads = !!self && !!pend.highBidder && teammates(state, self.id, pend.highBidder);
  return (
    <section className="panel decision" data-coach="auction">
      <p>
        <strong>{t.act.auction(tileName(pend.propertyId))}</strong> · {money(D.ownables[pend.propertyId].price)}
      </p>
      <p>{pend.highBidder ? t.act.highBid(money(pend.highBid), nameOf(room, pend.highBidder)) : t.act.noBidFrom(money(start))}</p>
      {pend.seller && (
        <p className="muted">
          {pend.seller === self?.id ? t.act.foreclosedYou : t.act.foreclosed(nameOf(room, pend.seller))}
        </p>
      )}
      {leads && <p className="ok">{t.act.leading}</p>}
      {teamLeads && <p className="ok">{t.act.teamLeading(nameOf(room, pend.highBidder))}</p>}
      {eligible && !leads && !teamLeads && passed && <p className="muted">{t.act.passed}</p>}
      {eligible && !leads && !teamLeads && !passed && (
        <div className="buttons">
          {[0, 40, 90].map((extra) => (
            <button key={extra} disabled={min + extra > self!.cash} onClick={() => act({ type: 'bid', amount: min + extra })}>
              {money(min + extra)}
            </button>
          ))}
          <input
            type="number"
            min={min}
            step={minIncrement}
            value={value}
            onChange={(e) => setAmount(Number(e.target.value))}
            aria-label={t.act.bid}
          />
          <button className="primary" disabled={value > self!.cash} onClick={() => act({ type: 'bid', amount: value })}>
            {t.act.bid}
          </button>
          <button
            onClick={() => {
              setPassed(true);
              send('pass');
            }}
          >
            {t.act.pass}
          </button>
        </div>
      )}
      {/* Last: the clock is short, so on a phone the buttons must not be below the fold. */}
      {eligible && <LandAdvice id={pend.propertyId} state={state} room={room} playerId={self!.id} />}
    </section>
  );
}
