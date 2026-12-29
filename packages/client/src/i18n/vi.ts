/**
 * Every player-facing string lives here (CLAUDE.md). Card and character
 * descriptions are generated from the JSON effect data, so numbers stay in
 * sync with data/*.json.
 */
import { cashOnBoard, contributionShares, dataFor, modeOverrides, salaryOnBoard, sicboStake, type Effect, type GameEvent } from '@hanoi-monopoly/engine';
import { charOf, D, tableKind, tableOpponents, tablePlayers } from '../lib/gameData';

const nf = new Intl.NumberFormat('vi-VN');
/** Building before the whole group is owned: 2 of 3 tiles (economy.json). */
const EARLY = D.economy.earlyBuild!;
export const number = (n: number) => nf.format(n);
export const money = (n: number) => `${nf.format(n)} ${D.economy.currency}`;
/** At most one decimal: 5,5% (Math.round also cleans what floating point leaves behind). */
export const pct = (rate: number) => `${nf.format(Math.round(rate * 1000) / 10)}%`;

/** Dân độ xe's vehicles, in the order of his `stages`. */
export const VEHICLE_ICON = ['🧑‍🦽', '🛵', '🚗', '🏎️'];
type Stage = { name: string; dice: number; dropLowest?: boolean };
const stagesOf = () => Object.values(D.characters).flatMap((c) => c.passives).find((e) => e.type === 'vehicle')!.stages as Stage[];
export const vehicleName = (stage: number): string => stagesOf()[stage]?.name ?? '';
export const vehicleDice = (stage: number): string => {
  const v = stagesOf()[stage];
  return v.dropLowest ? `tung ${v.dice} xúc xắc, bỏ con thấp nhất` : `tung ${v.dice} xúc xắc`;
};

/** Sốt đất: from when lone land follows the full sets. */
const loneLand = (r: { fromRound: number; everyRounds: number }): string => {
  const lag = D.economy.landRushLoneLag;
  return lag === undefined ? 'Đất lẻ giữ giá thường.' : `Đất lẻ giữ giá thường, đến vòng ${r.fromRound + lag * r.everyRounds} mới tăng theo.`;
};

export const tileName = (ref: string) => D.ownables[ref]?.name ?? D.board.find((t) => t.ref === ref)?.name ?? ref;
export const groupName = (g: string) => D.groups[g]?.name ?? g;
/** Tip parameters (lib/tutorial.ts). */
type P = Record<string, string | number | boolean>;
const n = (x: string | number | boolean | undefined) => Number(x ?? 0);
export const charName = (id: string | null | undefined) => (id ? (D.characters[id]?.name ?? id) : 'Không nhân vật');
/** "Cò đất", or "Cò đất + Thợ xây" in a Song nhân vật game. */
export const charNames = (ids: string[]) => (ids.length ? ids.map(charName).join(' + ') : charName(null));
/** The four sides of the board as the engine numbers them (from the start, the way the pieces walk). */
const SIDES = ['cạnh dưới', 'cạnh trái', 'cạnh trên', 'cạnh phải'];
export const sideName = (side: unknown) => SIDES[Number(side)] ?? '';
/** "Trung áp", "Sào huyệt": what stands on a station or utility with this many works. */
export function worksName(propertyId: string, level: number): string {
  const def = D.ownables[propertyId];
  for (const c of Object.values(D.characters)) {
    for (const e of c.passives) {
      const here = ((e.properties as string[] | undefined) ?? []).includes(propertyId) || ((e.kinds as string[] | undefined) ?? []).includes(def?.kind);
      if (e.type === 'tile_works' && here) return (e.levels as string[])[level - 1] ?? '';
    }
  }
  return '';
}
/** A skill by its type (no two characters share one). */
export const skillName = (type: unknown) =>
  Object.values(D.characters)
    .flatMap((c) => [c.skill, ...(c.extraSkill ? [c.extraSkill] : [])])
    .find((x) => x.type === type)?.name ?? '';
export const cardName = (id: string) => D.cards[id]?.name ?? id;

/** Ván đầu tiên: what each starter's skill does, in one line. */
const SKILL_LINE: Record<string, string> = {
  C10: 'Thợ xây: xây một nhà không mất tiền. Có đất cùng nhóm thì bấm nút kỹ năng.',
  C21: 'Cảnh sát: bắt một đối thủ vào Bãi giữ xe. Bấm nút kỹ năng đầu lượt.',
  C13: 'Thánh săn sale: mua một ô trống ở xa, giá rẻ. Bấm nút kỹ năng.',
  C23: 'Kỹ thuật viên: tăng ca, lượt này đi hai lần. Bấm nút kỹ năng trước khi tung.',
};

export const t = {
  appTitle: 'Cờ Tỷ Phú Hà Nội',
  tagline: 'Từ ven đô vào Phố cổ — đất càng gần Hồ Gươm càng đắt.',
  defaultName: (n: number) => `Người chơi ${n}`,
  /** Computer players, by their number at the table: names from folk tales. */
  botName: (n: number) => {
    const names = ['Chú Cuội', 'Cô Tấm', 'Thạch Sanh', 'Thánh Gióng', 'Chị Hằng', 'Trạng Quỳnh', 'Mai An Tiêm'];
    return names[n - 1] ?? `Máy ${n}`;
  },
  spectator: 'Khán giả',
  bot: 'Máy',
  computer: 'Máy',
  host: 'Chủ phòng',
  you: 'Bạn',

  // S1
  home: {
    yourName: 'Tên của bạn',
    create: 'Tạo phòng',
    solo: '🤖 Chơi với máy',
    soloHint: (bots: number) => `Không cần đợi ai: bạn và ${bots} máy, bấm Bắt đầu là chơi. Bạn bè vào bằng mã phòng, kể cả giữa ván: họ ngồi thay một máy.`,
    joinCode: 'Mã phòng',
    joinTitle: 'Hoặc vào phòng của bạn bè',
    joinHint: 'Mã gồm 6 chữ và số, nằm trong lời mời bạn nhận được.',
    join: 'Vào phòng',
    watch: 'Xem',
    invited: 'Bạn được mời vào phòng',
    otherwise: 'Hoặc tự mở bàn',
    howTo: 'Cách chơi',
    howToText: [
      `Mỗi lượt tung 2 xúc xắc, đi theo số bước. Qua ${D.board[0].name} nhận lương.`,
      'Dừng ở ô chưa có chủ: mua theo giá in hoặc từ chối để đấu giá.',
      `Nhóm ${EARLY.minGroupSize} ô: có ${EARLY.minGroupSize - EARLY.missing}/${EARLY.minGroupSize} ô cùng màu là xây được nhà đầu tiên trên các ô đó. Có đủ bộ thì xây tiếp, lên khách sạn, và thuê đất trống cũng gấp ${D.economy.monopolyBaseRentMultiplier}.`,
      'Thẻ Cơ hội, Cộng đồng và Hanoi Event có thể làm thay đổi cả bàn.',
      'Người cuối cùng không phá sản thắng. Càng về sau tiền thuê càng tăng (Sốt đất, nhất là đất đủ bộ), nên ván không kéo dài mãi.',
    ],
    connecting: 'Đang kết nối…',
    waking: 'Máy chủ đang thức dậy. Thường mất khoảng 1 phút, bạn cứ để nguyên trang này, dậy là vào ngay.',
    serverWaking: '😴 Máy chủ đang thức dậy, khoảng 1 phút. Bạn cứ bấm tạo phòng, máy chủ dậy là vào ngay.',
    serverReady: '🟢 Máy chủ đã sẵn sàng',
    giveUp: 'Thôi, không đợi nữa',
    reconnecting: 'Mất kết nối, đang nối lại…',
    retryNow: 'Thử lại ngay',
    toHome: 'Về trang chủ',
  },

  leave: {
    title: 'Rời phòng giữa ván?',
    body: (code: string) => `Máy sẽ chơi thay bạn. Muốn chơi tiếp thì vào lại bằng mã ${code} trên đúng máy và trình duyệt này.`,
    bodyAlone: 'Ván này không còn người nào khác, nên bạn rời đi là ván kết thúc luôn.',
    stay: 'Ở lại',
    confirm: 'Rời ván',
  },

  // S2
  donate: {
    button: '☕ Ủng hộ tác giả',
    title: 'Ủng hộ tác giả',
    body: 'Game miễn phí và không có quảng cáo. Nếu bạn thấy vui, có thể mời tác giả một ly cà phê bằng cách quét mã bằng ứng dụng ngân hàng.',
    qrAlt: 'Mã QR chuyển khoản ngân hàng của tác giả',
  },
  view: {
    switchTo: (mode: string) => (mode === '2d' ? 'Chuyển sang bàn cờ 2D (nhẹ hơn cho máy yếu)' : 'Chuyển sang bàn cờ 3D'),
  },

  surrender: {
    button: 'Đầu hàng',
    title: 'Đầu hàng?',
    body: 'Bạn rời ván ngay và không quay lại được. Tiền và đất về ngân hàng (đất đem đấu giá); đang nợ ai thì mọi thứ về tay người đó.',
    bodyTeam: 'Bạn rời ván ngay và không quay lại được. Đất và thẻ của bạn ở lại với đồng đội, ví chung vẫn của đội.',
    confirm: 'Đầu hàng',
    cancel: 'Chơi tiếp',
    busy: 'Xong quyết định đang chờ rồi mới đầu hàng được',
    alone: 'Mình tôi rời ván',
    team: 'Đề nghị cả đội đầu hàng',
    bodyTeamChoice:
      'Rời ván một mình: đất và thẻ của bạn ở lại với đồng đội, ví chung vẫn của đội. Hoặc đề nghị cả đội đầu hàng: chỉ khi mọi đồng đội còn trụ đều đồng ý thì cả đội mới thua (tiền và đất về ngân hàng).',
    proposed: (names: string, agreed: number, total: number) => `${names} muốn cả đội đầu hàng (${agreed}/${total} đồng ý)`,
    waitingMates: (agreed: number, total: number) => `Bạn đã đồng ý cả đội đầu hàng — chờ đồng đội (${agreed}/${total})`,
    waitingDecision: 'Cả đội đã đồng ý — đội sẽ đầu hàng ngay khi xong quyết định đang chờ',
    agree: 'Đồng ý',
    decline: 'Không, chơi tiếp',
    withdraw: 'Rút lại',
  },

  lobby: {
    title: 'Phòng chờ',
    code: 'Mã phòng',
    copyLink: 'Sao chép lời mời',
    copied: 'Đã sao chép',
    share: 'Gửi lời mời',
    /** What a friend receives: the code too, because some browsers do not carry it over from the link. */
    invitation: (code: string, link: string) =>
      `Vào chơi Cờ Tỷ Phú Hà Nội với mình nhé!\n${link}\nMã phòng: ${code} (nếu trang chưa tự điền)`,
    addBot: '🤖 Thêm máy',
    botLevel: 'Máy chơi',
    alone: 'Cần ít nhất 2 người: gửi lời mời cho bạn bè, hoặc bấm Thêm máy để chơi ngay.',
    removeBot: 'Bỏ',
    kick: 'Mời ra',
    kickTitle: (name: string) => `Mời ${name} ra khỏi phòng?`,
    kickBody: 'Người này sẽ rời phòng ngay và không vào lại phòng này được nữa.',
    kickConfirm: 'Mời ra',
    kickCancel: 'Thôi',
    /** Someone who dropped out: the seat is freed, they may come back. */
    freeTitle: (name: string) => `Bỏ ghế của ${name}?`,
    freeBody: 'Người này đang mất kết nối. Bỏ ghế để chơi trước; họ vẫn vào lại phòng này được nếu ván chưa bắt đầu.',
    freeConfirm: 'Bỏ ghế',
    absent: 'Ván vẫn bắt đầu được khi có người mất kết nối: ai đã sẵn sàng thì máy chơi thay đến khi họ quay lại, ai chưa thì không có trong ván.',
    players: 'Người chơi',
    ready: 'Sẵn sàng',
    notReady: 'Chưa sẵn sàng',
    toggleReady: 'Sẵn sàng',
    cancelReady: 'Hủy sẵn sàng',
    start: 'Bắt đầu',
    waitingHost: 'Chờ chủ phòng bắt đầu…',
    settings: 'Cấu hình phòng',
    characters: 'Nhân vật',
    dual: (max: number) => `Song nhân vật (tối đa ${max} người)`,
    dualHint: 'Mỗi người chọn 2 nhân vật: có đủ điểm mạnh, điểm yếu và dùng được cả hai kỹ năng.',
    /** The table is too big for it right now. */
    dualTooMany: (n: number) => `Đang có ${n} người (tính cả máy) nên ván này mỗi người vẫn chơi 1 nhân vật.`,
    scholarshipFund: 'Quỹ khuyến học',
    buildingLimit: 'Giới hạn số nhà / khách sạn của ngân hàng',
    landRush: 'Sốt đất',
    landRushHint: (r: { fromRound: number; everyRounds: number; step: number }) =>
      `Từ vòng ${r.fromRound}, tiền thuê đất đủ bộ ×${1 + r.step}, rồi cứ ${r.everyRounds} vòng lại tăng thêm (×${1 + 2 * r.step}, ×${1 + 3 * r.step}…). ${loneLand(r)} Ai đã đủ bộ mà còn giữ đất lẻ thì nộp thuế đầu cơ ${pct(D.economy.speculationTax ?? 0)} giá đất mỗi lần qua ${D.board[0].name}.`,
    board: 'Bàn cờ',
    boards: {
      auto: 'Tự động theo số người',
      hint: (ext: number, large: number) => `Tự động: bàn 40 ô đến ${ext - 1} người, 48 ô từ ${ext} người, 56 ô từ ${large} người.`,
      standard: 'Tiêu chuẩn 40 ô (tối đa 6)',
      extended: 'Mở rộng 48 ô (tối đa 6)',
      large: 'Đại 56 ô',
    },
    maxPlayers: 'Số người tối đa',
    allowSpectators: 'Cho phép khán giả',
    teams: 'Chế độ đội',
    teamOptions: (n: number) => (n === 0 ? 'Không (mỗi người một phe)' : `${n} đội`),
    teamHint: 'Cả đội dùng chung một ví (tiền khởi đầu cộng lại) và chung đất: ai trong đội cũng xây, bán, thế chấp được mọi ô của đội, đất tính chung nhóm màu và cắm cờ màu đội. Đồng đội không thu tiền thuê của nhau; thẻ và kỹ năng chỉ nhắm vào đội khác. Giao dịch giữa các đội: cả đội nhận được đề nghị, ai trong đội cũng trả lời được. Ví hết mà không xoay nổi thì cả đội cùng phá sản. Đội cuối cùng còn trụ thắng. Lượt đi xen kẽ giữa các đội.',
    joinTeam: 'Vào đội',
    shuffleTeams: 'Xáo đội ngẫu nhiên',
    unevenTeams: 'Các đội phải có người và lệch nhau tối đa 1 người.',
    draft: 'Chọn nhân vật',
    drafts: { pick: 'Lần lượt chọn', random: 'Bốc thăm ngẫu nhiên' },
    draftHint: 'Bốc thăm: thứ tự lượt và nhân vật của mọi người đều do máy bốc ngẫu nhiên.',
    on: 'Bật',
    off: 'Tắt',
    leave: 'Rời phòng',
    spectators: (n: number) => `${n} khán giả`,
    rename: 'Đổi tên',
  },

  // S3
  pick: {
    title: 'Chọn nhân vật',
    yourTurn: 'Đến lượt bạn chọn',
    /** Song nhân vật: the first, then the second character. */
    yourFirst: 'Đến lượt bạn chọn nhân vật thứ nhất',
    yourSecond: (first: string) => `Chọn nhân vật thứ hai, đi cùng ${first}`,
    waiting: (name: string) => `${name} đang chọn…`,
    order: 'Thứ tự chọn',
    passive: 'Nội tại',
    drawback: 'Điểm yếu',
    skill: 'Kỹ năng',
    taken: (name: string) => `Đã chọn: ${name}`,
    choose: (name: string) => `Chọn ${name}`,
    orders: 'Thứ tự chọn và thứ tự đi',
    turnOrder: 'Thứ tự lượt',
    turnOrderTeams: 'các đội đi xen kẽ, đội có người tung cao nhất đi trước',
    random: 'Chọn ngẫu nhiên',
    drawing: (name: string) => `Đang bốc thăm cho ${name}…`,
    drawTitle: 'Bốc thăm nhân vật',
    /** What playing each character comes down to, in a few words (the numbers are in the details). */
    taglines: {
      C01: 'Mua đứt đất lẻ của đối thủ',
      C02: 'Ăn vạ để giảm tiền thuê, né CSGT',
      C03: 'Tung lại, chỉnh bước đi',
      C04: 'Bóc phốt, chặn thu tiền thuê',
      C05: 'Nhân đôi tiền thuê một nhóm',
      C06: 'Chọn thẻ đẹp, hủy thẻ xấu',
      C07: 'Ra trường lương cao, xin học bổng',
      C08: 'Bay thẳng tới ô mình muốn',
      C09: 'Mở sòng tài xỉu, làm nhà cái',
      C10: 'Xây nhà không mất tiền',
      C11: 'Bắt đáy đất thế chấp, ăn cổ tức',
      C12: 'Thu quỹ khu phố, đóng cửa nhà người khác',
      C13: 'Mua đất từ xa, giá rẻ',
      C14: 'Tăng tiền thuê mãi mãi',
      C15: 'Dời nhà sang ô đắt hơn',
      C16: 'Cho vay nóng, con nợ trả thuê cao',
      C17: 'Đổi chỗ với đối thủ',
      C18: 'Lên sóng nhận quà, thách PK đối thủ',
      C19: 'Đánh thuế đất lẻ ngày càng nặng',
      C20: 'Quay ngược thời gian',
      C21: 'Bắt đối thủ vào Bãi giữ xe, thu tiền',
      C22: 'Dẫn tour lĩnh lương, đi xích lô',
      C23: 'Tăng ca: đi hai lần một lượt',
      C24: 'Ở tù mà vẫn hái ra tiền',
      C25: 'Xây điện cao áp, ăn chia tiền thuê',
      C26: 'Dâng nước ngập cả một cạnh bàn',
      C27: 'Kéo khách của người khác về mình',
      C28: 'Biến bến xe thành sào huyệt',
      C29: 'Mở concert, ai đi qua cũng mua vé',
      C30: 'Đưa khách về sân bay, thêm xúc xắc',
      C31: 'Đi bão, cuốn cả phố theo',
      C32: 'Càng xui càng có tiền',
      C33: 'Bán trà đá, ai ghé cũng ra tiền',
      C34: 'Mở chợ, cả bàn phải bán đất',
      C35: 'Từ xe lăn độ dần lên xe đua',
    } as Record<string, string>,
  },

  teams: {
    alive: (left: number, size: number) => `còn ${left}/${size} người`,
    names: ['Đội Rồng', 'Đội Phượng', 'Đội Lân', 'Đội Quy'],
    won: (team: string, names: string) => `${team} thắng! (${names})`,
    teammate: 'Đồng đội',
    wallet: (amount: string) => `💰 ví chung ${amount}`,
    walletTitle: 'Cả đội dùng chung một ví: ai trả hay nhận tiền cũng vào ví này',
  },

  characters: {
    button: 'Nhân vật',
    title: 'Nhân vật trong ván',
    others: 'Các nhân vật khác',
    ready: 'Kỹ năng sẵn sàng',
    cooldown: (n: number) => `Kỹ năng hồi lại sau ${n} lượt nữa`,
    usedForGood: 'Kỹ năng đã dùng',
    noCharacter: 'Không nhân vật',
    off: 'Ván này tắt nhân vật.',
  },

  // S4
  board: {
    roomCode: 'Phòng',
    worth: (amount: string) => `tài sản ${amount}`,
    showWhere: 'Bấm để xem người này đang đứng ở đâu',
    here: (name: string) => `📍 ${name}`,
    owes: (lender: string, amount: string) => `nợ ${lender} ${amount}`,
    salaryUp: (salary: string, up: string) => `💼 Lương lần tới ${salary}${up ? ` (đã tăng ${up})` : ''}`,
    speculation: (amount: string, tiles: number) => `🏷️ Thuế đầu cơ ${amount} mỗi lần qua ${D.board[0].name} (${tiles} ô lẻ)`,
    idleTax: (amount: string, tiles: number) => `🟥 Thuế đất bỏ hoang ${amount} khi qua ${D.board[0].name} lần tới (${tiles} ô lẻ)`,
    vehicle: (stage: number, next?: number) => `${VEHICLE_ICON[stage]} ${vehicleName(stage)}${next ? `, lên ${vehicleName(stage + 1).toLowerCase()} ở vòng ${next}` : ''}`,
    luck: (n: number, max: number) => `🌧️ Vía xui ${n}/${max}`,
    stall: (tile: string, chairs: number, seats: number) => `🍵 Quán ở ${tile}: ${chairs} ghế nhựa${seats ? `, còn đón ${seats} khách` : ', đang nghỉ bán'}`,
    burnLuck: (who: string, rate: number) => `Đất của ${who} thu tiền thuê cao hơn ${pct(rate)} (trừ khách sạn)`,
    speculationSoon: (amount: string, tiles: number, round: number) => `🏷️ Từ vòng ${round} nộp thuế đầu cơ ${amount} mỗi vòng (${tiles} ô lẻ)`,
    owesTitle: 'Tín dụng đen: tự trừ khi qua Hoàng thành lần tới',
    worthTitle: 'Tổng tài sản: tiền mặt + giá đất (đất thế chấp tính nửa giá) + tiền xây nhà',
    fund: 'Quỹ khuyến học',
    fundOff: 'Quỹ tắt',
    active: 'Đang hiệu lực',
    noEffects: 'Không có thẻ ⏳',
    decks: 'Bộ thẻ',
    dice: 'Xúc xắc',
    round: (n: number) => `Vòng ${n}`,
    landRush: (factor: number, next: { round: number; factor: number }) =>
      `Sốt đất: thuê đất đủ bộ ×${factor} (×${next.factor} từ vòng ${next.round})`,
    landRushSoon: (next: { round: number; factor: number }) => `Sốt đất từ vòng ${next.round}: thuê đất đủ bộ ×${next.factor}`,
    turnOf: (name: string) => `Lượt của ${name}`,
    log: 'Nhật ký',
    chat: 'Trò chuyện',
    send: 'Gửi',
    chatPlaceholder: 'Nhắn gì đó…',
    players: 'Người chơi',
    inJail: 'Đang ở Bãi giữ xe',
    bankrupt: 'Phá sản',
    disconnected: 'Mất kết nối',
    botPlaying: 'Máy đang chơi thay',
    assets: 'Tài sản',
    trade: 'Giao dịch',
    clockPaused: 'Tạm dừng (giao dịch)',
    clockExtended: `(+${Math.round((D.config.timers.assetsExtraSec ?? 120) / 60)} phút suy nghĩ)`,
    seconds: (n: number) => (n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : `${n}s`),
    until: (name: string) => `đến lượt kế của ${name}`,
    /** Lasts several of the player's turns. */
    untilTurns: (name: string, n: number) => `hết sau ${n} lượt của ${name}`,
    /** Waits until it happens. */
    untilUsed: 'chờ đến khi dùng được',
    blockRent: (who: string) => `Đất của ${who} không thu tiền thuê`,
    fundraiser: (who: string, share: number) =>
      `Thuế, phí, tiền phạt của đối thủ chảy vào túi ${who}${share ? `; đối thủ trả tiền thuê thì ${who} được tặng thêm ${pct(share)}` : ''}`,
    flood: (side: string, rate: number, own: number, who: string) =>
      `Ngập ${side}: tiền thuê giảm ${pct(rate)}${own ? `, riêng đất của ${tableKind().teams ? 'đội ' : ''}${who} tăng ${pct(own)}` : ''}`,
    closedTile: (tile: string) => `${tile} không thu tiền thuê`,
    promote: (who: string) => `${who} chờ kéo một đối thủ sắp trả tiền thuê sang đất của mình`,
    concert: (tile: string, ticket: string, who: string) => `Đối thủ của ${who} đi qua ${tile} thì mua vé ${ticket}`,
    deckNames: { chance: 'Cơ hội', community: 'Cộng đồng', event: 'Hanoi Event' },
  },

  // S5
  tile: {
    price: 'Giá mua',
    owner: 'Chủ',
    ownerMortgaged: (name: string) => `${name} (đang thế chấp)`,
    ownerForSale: (name: string) => `${name} (thế chấp quá hạn chuộc, ai cũng mua được)`,
    /** Sign on the board: a mortgaged tile past its time to redeem. */
    saleSign: 'Bán',
    forSale: 'Đang thế chấp, quá hạn chuộc',
    buyMortgaged: (price: string) => `Mua ô thế chấp (${price})`,
    mortgageSplit: (bank: string, owner: string) => `Ngân hàng thu nợ ${bank}, chủ cũ nhận ${owner}. Đất về tay bạn đã chuộc.`,
    buyMortgagedWhy: {
      notYourTurn: 'Chỉ mua được trong lượt của bạn, khi không có quyết định đang chờ',
      grace: 'Chủ còn hạn chuộc: hết lượt kế tiếp của họ mà chưa chuộc thì bạn mua được',
      forbidden: 'Nhân vật của bạn không được sở hữu ô này',
      buildings: 'Nhóm này đang có nhà của chủ',
      limit: 'Mỗi lượt chỉ mua được 1 ô thế chấp',
      noCash: 'Không đủ tiền',
    } as Record<string, string>,
    noOwner: 'Ngân hàng',
    rent: 'Tiền thuê',
    base: 'Đất trống',
    baseGroup: 'Đất trống (đủ bộ)',
    baseGroupTeam: 'Đất trống (đội đủ bộ)',
    house: (n: number) => `${n} nhà`,
    hotel: 'Khách sạn',
    buildCost: 'Giá xây',
    mortgage: 'Thế chấp',
    mortgaged: 'Đang thế chấp',
    buildings: 'Công trình',
    transportRent: (n: number) => `Sở hữu ${n} ô`,
    utilityRent: (n: number, mult: number) => `Sở hữu ${n} ô: ${number(mult)} × tổng xúc xắc`,
    landRush: (factor: number) => `Đang Sốt đất: tiền thuê đất đủ bộ dưới đây đã nhân ${factor}`,
    landRushOn: (factor: number) => `Ô này đang được nhân ${factor}`,
    landRushLone: 'Ô này là đất lẻ, chưa được nhân. Gom đủ bộ là được nhân ngay',
    speculation: (amount: string) => `Đất lẻ của người đã đủ bộ: chủ ô nộp thuế đầu cơ ${amount} mỗi lần qua ${D.board[0].name}. Hỏi mua lúc này dễ hơn`,
    idle: (stamps: number, next: string) =>
      `Đất bỏ hoang: đang có ${stamps} dấu đỏ, chủ ô nộp ${next} khi qua ${D.board[0].name} lần tới. Đổi hoặc bán để có người đủ bộ là hết`,
    stampSign: (n: number) => `Đất bỏ hoang: ${n} dấu đỏ`,
    stall: (who: string, takes: string, seats: number, reach: number) =>
      seats ? `Quán trà đá của ${who}: đối thủ dừng trong ${reach} ô quanh quán thì ${who} nhận ${takes}, còn đón ${seats} khách` : `Quán trà đá của ${who}: đang nghỉ bán tới lượt kế của ${who}`,
    ownerBoost: (rate: string) => `Nhân vật của chủ đất: tiền thuê dưới đây đã tăng ${rate}`,
    ownerBoostRooms: (rate: string) => `Nhân vật của chủ đất: tiền thuê dưới đây đã tăng ${rate} (trừ khách sạn)`,
    /** Works on a station or a utility (Phú thợ điện, Thủy Tinh, Thuyền trưởng). */
    works: 'Công trình xây được ở đây',
    worksMultiplier: (mult: number) => `${number(mult)} × tổng xúc xắc`,
    worksBonus: (amount: string) => `thêm ${amount}`,
    worksCost: (cost: string) => `giá xây ${cost}`,
    solar: (who: string, rate: string) => `☀️ ${who} lắp điện mặt trời ở đây: hưởng ${rate} mỗi lần thu tiền thuê`,
    solarSign: (who: string) => `Điện mặt trời của ${who}`,
    concertSign: (ticket: string) => `Đang có concert, vé ${ticket}`,
    floodSign: 'Đang ngập',
    /** Signs for what is in force on the tile (⏳ cards, skills). */
    rentSign: (factor: number) => `Tiền thuê đang ×${number(factor)}`,
    blockedSign: 'Đang bị Bóc phốt: không thu tiền thuê',
    closedSign: 'Bị lập biên bản: không thu tiền thuê',
    raisedSign: (n: number) => `Đã Tăng giá phòng ${n} lần`,
    /** The same on the tile's card, one line for each. */
    inForce: {
      rent: (change: number) => `tiền thuê ô này ${change < 0 ? 'giảm' : 'tăng'} ${pct(Math.abs(change))}, chưa tính vào bảng dưới`,
      blocked: () => 'ô này không thu tiền thuê',
      closed: () => 'ô này không thu tiền thuê',
    } as Record<'rent' | 'blocked' | 'closed', (change: number) => string>,
    forceBuy: (price: string) => `Ép mua lại (${price})`,
    forceBuyHint: 'Quyền của nhân vật bạn: chủ ô không từ chối được.',
    forceBuyWhy: {
      notYourTurn: 'Chỉ ép mua được trong lượt của bạn, khi không có quyết định đang chờ',
      forbidden: 'Nhân vật của bạn không được sở hữu ô này',
      noCash: 'Không đủ tiền',
    } as Record<string, string>,
    heritage: 'Di sản — không mua bán được',
    /** Tiles nobody can own: what happens to whoever stops there. */
    go: (salary: string) => `Mỗi lần đi qua hoặc dừng ở đây, bạn nhận lương ${salary}.`,
    tax: (amount: string, toFund: boolean) => `Dừng ở đây phải nộp ${amount}${toFund ? ' vào Quỹ khuyến học' : ''}.`,
    taxFree: 'Nhân vật của bạn được miễn khoản này.',
    card: (deck: string) => `Dừng ở đây thì rút 1 thẻ ${deck}.`,
    jail: (fine: string, turns: number) =>
      `Đi ngang hoặc dừng ở đây thì không sao. Bị bắt vào thì phải nộp phạt ${fine}, dùng thẻ Giấy tờ xe hoặc tung đôi mới ra được; sau ${turns} lượt thì buộc phải nộp phạt.`,
    goToJail: (jail: string) => `Dừng ở đây thì bị bắt, vào thẳng ${jail} và không được nhận lương.`,
    goToJailChoice: 'Cảnh sát dừng ở đây được chọn: vào Bãi giữ xe, hoặc miễn và đứng yên tại chỗ.',
    goToJailImmune: 'Nhân vật của bạn không bị bắt ở đây.',
    park: (fund: string) => `Dừng đúng ô này nhận hết Quỹ khuyến học (đang có ${fund}). Đi ngang thì không được.`,
    parkOff: 'Chỗ nghỉ chân: không mất tiền, không được tiền.',
    close: 'Đóng',
  },

  // S6
  act: {
    roll: 'Tung xúc xắc',
    endTurn: 'Kết thúc lượt',
    buy: (price: string) => `Mua (${price})`,
    decline: 'Không mua, đem đấu giá',
    declineHint: (from: string) => `Cả bàn trả giá, từ ${from}. Bạn vẫn được trả giá.`,
    buyPrompt: (tile: string) => `Mua ${tile}?`,
    auction: (tile: string) => `Đấu giá ${tile}`,
    highBid: (amount: string, who: string) => `Giá cao nhất: ${amount} — ${who}`,
    noBid: 'Chưa ai trả giá',
    noBidFrom: (start: string) => `Chưa ai trả giá · giá khởi điểm ${start} (nửa giá đất)`,
    bid: 'Trả giá',
    pass: 'Không trả giá',
    passed: 'Bạn không trả giá ô này. Đang chờ người khác…',
    leading: 'Bạn đang dẫn giá. Chờ xem có ai trả cao hơn không…',
    teamLeading: (who: string) => `Đội bạn đang dẫn giá (${who}). Chờ xem có ai trả cao hơn không…`,
    payFine: (fine: string) => `Nộp phạt ${fine}`,
    useJailCard: 'Dùng Giấy tờ xe',
    jailPrompt: 'Bạn đang ở Bãi giữ xe',
    stayInJail: 'Ở lại Bãi giữ xe',
    postRoll: (sum: number) => `Bạn tung được ${sum}`,
    stepMinus: '−1 bước',
    stepPlus: '+1 bước',
    reroll: 'Chạy cuốc đêm (tung lại)',
    confirm: 'Đi',
    chooseCard: 'Chọn 1 trong 2 thẻ',
    rentDue: (tile: string, owner: string, amount: string) => `Bạn dừng ở ${tile} của ${owner}: phải trả ${amount}`,
    payRent: (amount: string) => `Trả tiền (${amount})`,
    rentDiscountUse: (amount: string) => `Ăn vạ: chỉ trả ${amount}`,
    rewindUse: (name: string) => `${name}: quay ngược, không trả`,
    taxDue: (tile: string, amount: string) => `Bạn dừng ở ${tile}: phải nộp ${amount}`,
    thirdDie: (name: string) => `${name} (tung thêm 1 xúc xắc)`,
    flipHint: 'Bấm vào lá bài giữa bàn để lật thẻ',
    moving: 'Đang di chuyển…',
    botPlaying: (why: string) => `Máy đang chơi thay bạn${why ? ` (${why})` : ''}. Trong lúc đó máy không giao dịch gì với đất của bạn.`,
    reclaim: 'Tôi chơi tiếp',
    useSkill: 'Dùng kỹ năng',
    skip: 'Bỏ qua',
    eventCancel: (card: string) => `Dùng Giải hạn để hủy "${card}" với bạn?`,
    liquidation: (amount: string, cash: string) =>
      `Bạn cần trả ${amount} nhưng chỉ có ${cash}. Bán nhà, thế chấp (nút Tài sản) hoặc giao dịch cho đủ tiền rồi bấm Trả nợ.`,
    payDebt: 'Trả nợ',
    bankrupt: 'Tuyên bố phá sản',
    bankruptTitle: 'Phá sản thật chứ?',
    bankruptBody:
      'Bán hết nhà và thế chấp hết đất bạn vẫn không đủ trả. Phá sản là thua ván này: tiền và đất về tay người bạn nợ, nợ ngân hàng thì đất đem đấu giá.',
    bankruptSaved: 'Nhân vật của bạn có nội tại cứu phá sản: nếu chưa dùng và đủ điều kiện thì nó cứu bạn trước.',
    bankruptTrade: 'Còn một cách: mở Giao dịch, bán đất cho người khác với giá cao hơn giá thế chấp.',
    bankruptConfirm: 'Chấp nhận phá sản',
    autoRaise: 'Để máy gom tiền trả giúp',
    autoRaiseTitle: 'Để máy bán và thế chấp giúp?',
    autoRaiseBody:
      'Máy bán nhà trước, rồi thế chấp đất, từ nhóm rẻ nhất, đến khi vừa đủ tiền trả. Bạn vẫn chơi tiếp. Muốn tự chọn bán ô nào thì mở Tài sản.',
    autoRaiseConfirm: 'Gom tiền và trả',
    notYet: 'Khoan đã',
    inherit: (tile: string) => `Bạn nhận ${tile} đang thế chấp`,
    inheritUnmortgage: (cost: string) => `Chuộc ngay (${cost})`,
    inheritKeep: (cost: string) => `Giữ thế chấp, trả lãi ${cost}`,
    jailChoice: 'Bạn sắp vào Bãi giữ xe. Là Cảnh sát nên bạn được chọn:',
    jailSkip: 'Miễn, đứng yên tại chỗ',
    jailGo: 'Vào Bãi giữ xe',
    jailChoiceHint: 'Không mất tiền, lần nào cũng được chọn. Vào thì mất lượt nhưng không phải trả tiền thuê.',
    market: {
      title: (host: string) => `Phiên chợ của ${host}`,
      pick: (seller: string) => `Chọn ô mà ${seller} phải bán:`,
      pickHint: 'Người bán nhận giá niêm yết (ô đang thế chấp thì ngân hàng trừ nợ trước). Ô được bán sẽ bày ra cho mọi người mua.',
      waiting: (n: number) => `Đang chờ ${n} người chọn đất…`,
      chosen: (seller: string, tile: string) => `${seller} bán ${tile}`,
      choosing: (seller: string, chooser: string) => `${seller}: ${chooser} đang chọn`,
      buy: 'Bạn mua ô nào?',
      buyTurn: (name: string) => `Tới lượt ${name} chọn mua…`,
      stall: 'Đang bày bán',
      from: (name: string) => `của ${name}`,
      completes: 'đủ bộ!',
      helps: (have: number, all: number) => `bạn sẽ có ${have}/${all} ô`,
      dear: 'không đủ tiền',
      ownSide: 'đất bên bạn vừa bán',
      mortgaged: 'đang thế chấp',
      pass: 'Không mua',
      next: (names: string) => `Lượt sau: ${names}`,
      none: 'Cần ít nhất hai bên có đất lẻ (chưa đủ bộ, chưa xây nhà trong nhóm)',
      use: (name: string, n: number) => `${name} (${n} người phải bán đất)`,
    },
    parade: {
      use: (name: string) => `${name}`,
      nobody: 'Chưa có đối thủ nào phía trước để cuốn theo (không tính người đứng đúng chỗ dừng, trên đất nhà mình hoặc ở Bãi giữ xe)',
      hint: (names: string) => `Có thể cuốn theo: ${names}`,
    },
    burnLuck: (name: string, amount: string, rate: string) => `${name} (nhận ${amount}, tiền thuê +${rate})`,
    noLuck: (name: string) => `${name}: chưa có vía xui nào để đốt`,
    gear: {
      use: (name: string) => `${name}`,
      pick: 'Lần tung này đi bằng xe nào?',
      noOlder: (name: string) => `${name}: chưa có xe đời cũ hơn`,
      oneDie: (name: string) => `${name}: đang tắc đường, xe nào cũng chỉ tung 1 xúc xắc`,
      next: (stage: number) => `${VEHICLE_ICON[stage]} Lần tung này đi ${vehicleName(stage).toLowerCase()}`,
      reach: (from: number, to: number) => `${from}–${to} bước`,
    },
    foreclosed: (who: string) => `Cưỡng chế: tiền thắng đấu giá về tay ${who}`,
    foreclosedYou: 'Ô của bạn bị cưỡng chế: bạn không được đặt giá, nhưng nhận tiền bán (ô đang thế chấp thì ngân hàng trừ nợ trước).',
    waitingFor: (name: string) => `Đang chờ ${name}…`,
    skills: 'Kỹ năng',
    chooseTarget: 'Chọn đối thủ',
    rewindWhy: {
      notReady: '',
      notEnd: 'Chỉ dùng ở cuối lượt của bạn, hoặc lúc phải trả tiền thuê, nộp thuế',
      jail: 'Không dùng khi đang ở Bãi giữ xe, hoặc lượt này bắt đầu từ đó',
      changed: 'Lượt này đã mua, xây, bán, thế chấp, rút thẻ, giao dịch hoặc dùng kỹ năng khác — không quay ngược được',
    } as Record<string, string>,
    skillUsed: 'Đã dùng kỹ năng',
    skillCooldown: (name: string, n: number) => `${name}: hồi lại sau ${n} lượt nữa`,
    // Con bạc / Thợ xây / F0 / Tổ trưởng
    buyBet: (pick: string) => `Mua & cược ${pick}`,
    buyBetHint: (win: string, lose: string, bao: string) => `Thắng chỉ trả ${win} · thua trả ${lose} · ra bão trả ${bao}`,
    gamblePrompt: (amount: string, reason: string) => `Bạn phải trả ${amount}${reason}. Chơi tài xỉu?`,
    betTai: 'Cược Tài (11–17)',
    betXiu: 'Cược Xỉu (4–10)',
    payNormal: (amount: string) => `Trả bình thường (${amount})`,
    sicboBetPrompt: (host: string, stake: string) => `${host} mở sòng tài xỉu — bạn đặt ${stake} vào…`,
    sicboWaiting: (left: number) => `Mọi người đặt cùng lúc — còn ${left} người chưa đặt…`,
    sicboChoosing: 'đang chọn…',
    hostSicbo: 'Mở sòng tài xỉu',
    collect: 'Họp tổ dân phố',
    noTargets: 'Chưa có ô phù hợp',
    noTargetsWhy: (why: string) => `Chưa có ô phù hợp: ${why.charAt(0).toLowerCase()}${why.slice(1)}`,
    noLand: 'Bạn chưa có đất nào',
    chuiUsed: (tile: string) =>
      `bạn đã có nhà chui ở ${tile} (mỗi lúc chỉ 1 căn, mỗi căn 1 nhà); ô khác cần thêm đất cùng nhóm màu mới xây được`,
    // Kỹ năng chọn ô ngay trên bàn cờ
    pick: {
      /** What to press on the board, by skill. */
      hint: {
        travel: 'Chọn ô muốn đến trên bàn cờ. Đi qua Hoàng thành vẫn nhận lương.',
        stroll: 'Chọn một ô phía trước để đi xích lô tới, thay cho tung xúc xắc. Càng xa càng tốn tiền xe.',
        close_tile: 'Chọn một ô của đối thủ để lập biên bản. Số trên ô là tiền phạt chủ phải nộp cho bạn.',
        sail: 'Chọn một ô giao thông để ra khơi tới. Đi qua Hoàng thành vẫn nhận lương.',
        flash_sale: 'Chọn một ô chưa có chủ để mua giảm giá, không cần đi tới.',
        solar_panel: 'Chọn một ô đã có chủ để lắp điện mặt trời.',
        concert: 'Chọn một ô của bạn để mở concert. Số trên ô là giá vé mỗi đối thủ đi qua phải mua.',
        raise_rent: 'Chọn một ô của bạn để tăng tiền thuê.',
        move_house: 'Chọn ô lấy 1 nhà đi.',
        buyout: 'Chọn ô lẻ của đối thủ để mua đứt. Số trên ô là tiền trả cho chủ.',
        buy_mortgaged: 'Chọn ô đối thủ đang thế chấp để mua. Số trên ô là giá mua.',
        free_build: 'Chọn ô để tự tay xây miễn phí.',
        flood: 'Chọn cạnh bàn cờ cho ngập: bấm vào một ô trên cạnh đó.',
        rent_multiplier: 'Chọn nhóm màu: bấm vào một ô của nhóm đó.',
        foreclose: 'Chọn một ô đủ dấu đỏ của đối thủ để đem đấu giá. Số trên ô là giá khởi điểm.',
        move_stall: 'Chọn ô để dọn quán trà đá tới. Số 👤 trên ô là số đối thủ đang tới gần đó.',
      } as Record<string, string>,
      /** No tile will do now. */
      none: {
        stroll: 'Không đủ tiền xe, dù chỉ đi một ô',
        close_tile: 'Chưa có ô nào của đối thủ đang thu được tiền thuê',
        flash_sale: 'Chưa có ô nào mua được: hết đất trống, không đủ tiền, hoặc ô còn lại làm bạn đủ bộ màu',
        solar_panel: 'Chưa có ô nào lắp được: cần ô đã có chủ và chưa có tấm điện',
        concert: 'Bạn chưa có ô nào (không tính ô thế chấp) để mở concert',
        raise_rent: 'Chưa có ô nào tăng được: cần ô đất của bạn chưa lên khách sạn và chưa tăng tối đa',
        move_house:
          'Chưa dời được nhà nào: cần một ô có nhà (không phải khách sạn) và một nhóm màu đủ bộ khác còn xây đều được',
        buyout:
          'Chưa có ô nào mua đứt được: cần một ô đối thủ giữ lẻ trong nhóm (họ không có ô nào khác cùng nhóm), chưa có nhà, không thế chấp, mua xong bạn chưa đủ bộ màu, và đủ tiền',
        buy_mortgaged: 'Chưa có ô đối thủ nào đang thế chấp mà bạn đủ tiền mua',
        foreclose: 'Chưa có ô nào của đối thủ đủ dấu đỏ mà chủ ô chưa xây nhà trong nhóm',
      } as Record<string, string>,
      /** What the button that does it says. */
      go: {
        travel: 'Đi tới đây',
        stroll: 'Đi tới đây',
        close_tile: 'Lập biên bản',
        sail: 'Ra khơi tới đây',
        flash_sale: 'Mua ô này',
        solar_panel: 'Lắp ở đây',
        concert: 'Mở concert ở đây',
        raise_rent: 'Tăng giá ô này',
        move_house: 'Dời sang đây',
        buyout: 'Mua đứt',
        buy_mortgaged: 'Mua ô này',
        free_build: 'Xây ở đây',
        flood: 'Dâng nước',
        rent_multiplier: 'Tung tin',
        foreclose: 'Cưỡng chế',
        move_stall: 'Dọn tới đây',
      } as Record<string, string>,
      ok: 'Đồng ý',
      cancel: 'Thôi',
      again: 'Bấm lại ô đó hoặc bấm nút để đồng ý. Bấm ô khác để đổi.',
      moveTo: (tile: string) => `Dời 1 nhà từ ${tile} sang ô nào?`,
      moveAgain: 'Chọn lại ô lấy nhà',
      refused: (tile: string, why?: string) => `${tile} không chọn được${why ? `: ${why.charAt(0).toLowerCase()}${why.slice(1)}` : ' cho kỹ năng này'}.`,
      why: {
        owned: 'đã có chủ hoặc không phải ô đất',
        unowned: 'chưa có chủ',
        taken: 'đã có tấm điện rồi',
        forbidden: 'nhân vật của bạn không được mua ô này',
        completesGroup: 'mua ô này là đủ bộ màu, kỹ năng không cho phép',
        noCash: 'không đủ tiền',
        notOpponent: 'không phải đất của đối thủ',
        mortgaged: 'đang thế chấp',
        notMortgaged: 'không thế chấp',
        notLone: 'chủ ô này còn ô khác cùng nhóm',
        buildings: 'nhóm này đã có nhà hoặc công trình',
        closed: 'đang bị đóng cửa rồi',
        tooFar: 'xa quá, xích lô chỉ tới được vài ô phía trước, hoặc bạn không đủ tiền xe',
        notOwn: 'không phải ô đất của bạn',
        max: 'đã tăng tối đa',
        hotel: 'khách sạn không tăng giá phòng được',
        notIdle: 'nhóm này còn ô chưa bán, hoặc đã có người đủ bộ',
        stamps: 'chưa đủ dấu đỏ',
        here: 'quán đang ở đó rồi',
      } as Record<string, string>,
      dear: (price: string) => `giá ${price}, bạn không đủ tiền`,
      ownTag: 'của bạn',
      mortgagedTag: 'thế chấp',
      free: (tile: string, price: string) => `${tile}: chưa có chủ, giá ${price}`,
      own: (tile: string) => `${tile}: đất của bên bạn, không mất tiền`,
      rent: (tile: string, who: string, amount: string) => `${tile}: của ${who}, dừng ở đây trả ${amount} tiền thuê`,
      shuttled: (tile: string, there: string) => `${tile}: bị đưa ngay sang sân bay, không dừng lại. ${there}`,
      noRent: (tile: string, who: string) => `${tile}: của ${who}, lúc này không phải trả tiền thuê`,
      flash: (tile: string, price: string, list: string) => `${tile}: mua với giá ${price} (giá gốc ${list})`,
      solar: (tile: string, who: string, share: string) => `${tile} (${who}): mỗi lần thu tiền thuê bạn hưởng khoảng ${share}`,
      solarMortgaged: (tile: string) => `${tile}: đang thế chấp, chuộc về rồi mới có tiền thuê để hưởng`,
      concert: (tile: string, ticket: string) => `${tile}: mỗi đối thủ đi qua hoặc tới mua vé ${ticket}`,
      raise: (tile: string, rate: string, n: number, max: number) => `${tile}: tiền thuê tăng thêm ${rate} (lần ${n}/${max})`,
      move: (from: string, to: string) => `Dời 1 nhà từ ${from} sang ${to}`,
      buyout: (tile: string, who: string, price: string) => `${tile} của ${who}: giá ${price}`,
      close: (tile: string, who: string, fine: string) => `${tile} của ${who}: chủ nộp phạt ${fine}, ô không thu tiền thuê đến lượt kế của bạn`,
      foreclose: (tile: string, who: string, floor: string) => `${tile} của ${who}: đem đấu giá từ ${floor}, tiền về tay ${who}`,
      stall: (tile: string, near: number) => `Dời quán tới ${tile}${near ? `, trong 12 ô phía sau có ${near} đối thủ đang tới` : ''}`,
      build: (tile: string, hotel: boolean) => `${tile}: xây ${hotel ? 'khách sạn' : '1 nhà'} miễn phí`,
      group: (group: string, theirs: number, mine: number) => `Nhóm ${group}: đối thủ có ${theirs} ô, bên bạn có ${mine} ô`,
    },
    fare: (said: string, fare: string) => `${said}. Tiền xe ${fare}`,
    pkPick: 'Thách ai PK? Thua cũng không mất tiền.',
    /** A skill that cannot be used at this moment. */
    beforeRoll: (name: string) => `${name}: dùng thay cho tung xúc xắc, chờ lượt sau`,
    notInJail: (name: string) => `${name}: không dùng được khi ở Bãi giữ xe`,
    atTurnEnd: (name: string) => `${name}: dùng được ở cuối lượt`,
    collectSum: (name: string, sum: string) => `${name} (thu về ${sum})`,
    sicboStakes: (name: string, stake: string) => `${name} (mỗi người đặt ${stake})`,
    onAir: (name: string, gift: string) => `${name} (nhận ngay ${gift})`,
    scholarship: (name: string, amount: string, fund: boolean) => `${name} (+${amount}${fund ? ' từ Quỹ' : ' từ ngân hàng'})`,
    forcedLoan: (name: string, amount: string, owed: string) => `${name} ${amount} (thu về ${owed})`,
    forcedLoanPick: 'Ép ai vay? Họ trả khi qua Hoàng thành.',
    forcedLoanPoor: (amount: string) => `Cần ${amount} tiền mặt để giải ngân`,
    forcedLoanFar: (tiles: number) => `còn ${tiles} ô tới Hoàng thành`,
    portal: (name: string) => `${name}`,
    portalTitle: 'Trước khi tung (thay cho lượt tung) hoặc sau khi tung: đổi chỗ với một đối thủ, cả hai xử lý ô mới',
    portalPick: 'Đổi chỗ với ai?',
    borrow: (lender: string, amount: string, owed: string) => `Vay nóng ${lender} ${amount} (trả ${owed} khi qua Hoàng thành)`,
    // Cảnh sát … Tiếp viên hàng không
    arrestPick: 'Bắt ai vào Bãi giữ xe?',
    arrestNobody: 'Đối thủ nào cũng đang ở Bãi giữ xe rồi',
    tour: (name: string, guests: number, ticket: string) =>
      guests > 0 ? `${name} (về lĩnh lương, ${guests} khách × ${ticket})` : `${name} (về lĩnh lương, chưa có khách)`,
    tourHere: 'Bạn đang đứng ở điểm xuất phát rồi',
    overtime: (name: string) => `${name} (đi thêm một lần, dừng không mất gì)`,
    selfJail: (name: string) => `${name} (vào Bãi giữ xe)`,
    /** One side of the board: whose land the water would reach. */
    floodSide: (side: string, theirs: number, mine: number) =>
      `${side.charAt(0).toUpperCase()}${side.slice(1)} · ${theirs} ô đối thủ${mine ? `, ${mine} ô của bạn` : ''}`,
    promoteWaiting: (name: string) => `${name}: đang chờ một đối thủ sắp trả tiền thuê`,
  },

  // S7
  trade: {
    title: 'Giao dịch',
    with: 'Với',
    withTeam: 'Với đội',
    counter: 'Trả giá',
    sendCounter: 'Gửi trả giá',
    countering: (who: string) => `Đang trả giá đề nghị của ${who}:`,
    cancelCounter: 'Thôi trả giá',
    worth: (gives: string, gets: string) => `Bạn đưa ~${gives} · nhận ~${gets} (theo giá niêm yết)`,
    youComplete: (group: string) => `Bạn đủ bộ ${group}`,
    youBreak: (group: string) => `Bạn mất đủ bộ ${group}`,
    theyComplete: (group: string) => `Bên kia đủ bộ ${group}`,
    suggest: '💡 Gợi ý',
    speculation: (tiles: string, amount: string) => `🏷️ Bạn đã đủ bộ nên đất lẻ bị đánh thuế: ${tiles}. Mỗi lần qua ${D.board[0].name} nộp ${amount}. Bán hoặc đổi đi là hết.`,
    noSuggestions: 'Chưa có vụ đổi nào giúp bạn đủ bộ màu.',
    idleTax: (tiles: string, amount: string, rising: boolean) => `🟥 Đất bỏ hoang của bạn: ${tiles}. Lần tới qua ${D.board[0].name} nộp ${amount}${rising ? ', lần sau còn nặng hơn' : ''}. Đổi hoặc bán để có người đủ bộ là hết.`,
    suggestSwap: (give: string, get: string, who: string, group: string, cash = '') =>
      `Đổi ${give}${cash ? ` và ${cash}` : ''} lấy ${get} với ${who} — bạn đủ bộ ${group}, bên kia cũng đủ một bộ`,
    suggestBuy: (get: string, price: string, who: string, group: string) => `Mua ${get} của ${who} giá ${price} — bạn đủ bộ ${group}`,
    askBuy: 'Hỏi mua ô này',
    limit: {
      open: (who: string) => `Bạn đang có một đề nghị chờ ${who} trả lời — đợi họ trả lời hoặc hủy đề nghị đó rồi gửi tiếp.`,
      tooMany: (who: string, n: number) => `Lượt này bạn đã gửi ${who} ${n} đề nghị — chờ sang lượt sau rồi gửi tiếp.`,
    } as Record<string, (who: string, n: number) => string>,
    youGive: 'Bạn đưa',
    youGet: 'Bạn nhận',
    teamGives: 'Đội bạn đưa',
    teamGets: 'Đội bạn nhận',
    teamHint:
      'Chơi đội: giao dịch giữa các đội. Đất, giấy tờ và ví là của chung cả đội; đề nghị gửi đến một đội thì cả đội đều thấy, ai trong đội cũng chấp nhận hoặc từ chối được.',
    cash: 'Tiền',
    jailCard: 'Giấy tờ xe',
    /** Land with buildings on it (or in its group) does not change hands. */
    built: 'đang có công trình',
    /** On its way to the market, or its group is under the hammer. */
    selling: 'đang bán ở chợ hoặc đấu giá',
    waitSelling: (tiles: string) => `${tiles} đang bán ở chợ hoặc đấu giá, xong mới giao dịch được.`,
    unmortgageNow: 'Chuộc ngay',
    send: 'Gửi đề nghị',
    incoming: 'Đề nghị gửi đến bạn',
    outgoing: 'Đề nghị bạn đã gửi',
    accept: 'Đồng ý',
    reject: 'Từ chối',
    cancel: 'Hủy',
    none: 'Không có',
    from: (name: string) => `${name} đề nghị`,
    wants: (name: string) => `${name} muốn đổi đất với bạn`,
    wantsBuy: (name: string) => `${name} muốn mua đất của bạn`,
    wantsSell: (name: string) => `${name} muốn bán đất cho bạn`,
    counterFrom: (name: string) => `${name} trả giá lại`,
    youGetTag: 'bạn nhận',
    youGiveTag: 'bạn đưa',
    full: (group: string) => `Bạn đủ bộ ${group}: tiền thuê gấp đôi, xây được tới khách sạn`,
    theyFull: (who: string, group: string) => `${who} đủ bộ ${group}`,
    refused: {
      price: (who: string) => `${who} chê giá. Thêm tiền rồi gửi lại thử xem.`,
      leader: (who: string) => `${who} không giúp người đang dẫn đầu.`,
      cash: (who: string) => `${who} không muốn hết tiền mặt.`,
      away: (who: string) => `${who} đang vắng: máy chơi thay không giao dịch.`,
      plain: (who: string) => `${who} từ chối.`,
    } as Record<string, (who: string) => string>,
    accepted: (who: string) => `${who} đồng ý!`,
    computerPrice: (who: string, price: string) => `${who} bán khoảng ${price}`,
    noDeal: (who: string) => `${who} không bán cho bạn lúc này`,
    expiresLone: 'Đề nghị của máy chờ tới khi bạn trả lời.',
    expires: 'Tự hủy sau 30 giây',
    sending: (give: string, get: string) => `Sẽ gửi: bạn đưa ${give} · nhận ${get}`,
    close: 'Đóng',
  },

  // S8
  assets: {
    title: 'Quản lý tài sản',
    build: 'Xây',
    sell: 'Bán',
    mortgage: 'Thế chấp',
    unmortgage: 'Chuộc',
    nothing: 'Bạn chưa có tài sản.',
    onlyYourTurn: 'Chỉ xây, bán, thế chấp trong lượt của bạn.',
    redeemSoon: 'Chuộc trước khi hết lượt kế tiếp của bạn, nếu không người khác mua được ô này',
    onSaleNow: 'Quá hạn chuộc: người khác mua được ô này. Bạn vẫn chuộc được nếu chưa ai mua',
    saleTitle: 'Đất thế chấp của người khác đang bán',
    close: 'Đóng',
    transport: 'Giao thông',
    utility: 'Tiện ích',
    buildHotel: 'Lên khách sạn',
    teammateTile: (name: string) => `ô của đồng đội ${name}`,
    stock: (houses: number, maxHouses: number, hotels: number, maxHotels: number) =>
      `🏦 Ngân hàng còn ${houses}/${maxHouses} nhà · ${hotels}/${maxHotels} khách sạn (nhà và khách sạn tính riêng; lên khách sạn thì trả nhà về ngân hàng)`,
    housesOn: (who: string) => `nhà đang nằm trên đất của ${who}`,
    holder: (name: string, n: number) => `${name} (${n})`,
    noHotelCharacter: 'Nhân vật của bạn không được lên khách sạn',
    rulesTitle: 'Khi nào được xây nhà?',
    rules: (housesForHotel: number) => [
      'Nhóm 3 ô: có 2 ô là xây được ngay 1 nhà trên mỗi ô đang giữ. Muốn xây từ nhà thứ 2 thì phải đủ cả nhóm.',
      'Nhóm 2 ô: phải sở hữu cả 2 ô mới xây được. Mua thêm, đổi đất hoặc mua đất thế chấp của người khác để gom đủ bộ. Chế độ đội: đất của cả đội tính chung, ai trong đội cũng xây được trên mọi ô của đội.',
      'Không ô nào của bạn trong nhóm đang thế chấp.',
      'Chỉ xây trong lượt của bạn — bất cứ lúc nào trong lượt, không cần đứng trên ô đó. Mở "Tài sản" để xây.',
      'Xây đều: các ô cùng nhóm chênh nhau tối đa 1 nhà (kể cả ô của đồng đội). Muốn xây nhà thứ 2 ở một ô thì các ô khác trong nhóm phải có ít nhất 1 nhà.',
      `Đủ ${housesForHotel} nhà trên mọi ô của nhóm thì được nâng lên khách sạn.`,
      'Mỗi lần xây trả giá xây của ô; bán lại được một nửa.',
    ],
    why: {
      notYourTurn: 'Chỉ xây trong lượt của bạn',
      notBuildable: 'Ô này không xây được',
      notOwner: 'Không phải đất của bạn',
      needFullGroup: 'Cần thêm ô cùng nhóm màu (có 2/3 ô là xây được 1 nhà)',
      needWholeGroup: 'Nhóm 2 ô: cần đủ cả nhóm màu mới xây được',
      earlyMax: 'Đã xây 1 nhà. Cần đủ cả nhóm màu để xây tiếp',
      groupMortgaged: 'Có ô trong nhóm đang thế chấp',
      frozen: 'Đang bị "Đóng băng thị trường BĐS"',
      maxLevel: 'Đã xây tối đa',
      buildEvenly: 'Phải xây đều: xây các ô khác trong nhóm trước',
      noCash: 'Không đủ tiền',
      noHousesLeft: 'Ngân hàng hết nhà',
      noHotelsLeft: 'Ngân hàng hết khách sạn',
      sameTile: 'Chọn một ô khác',
      noHouseToMove: 'Ô này chưa có nhà',
      sellEvenly: 'Phải bớt đều: lấy nhà ở ô nhiều nhà nhất trong nhóm',
      housesOnly: 'Chỉ dời được nhà, không dời hay dời lên khách sạn',
    } as Record<string, string>,
    buildWorks: (name: string) => `Xây ${name}`,
    /** Why the next level of works cannot go up (where the words for houses do not fit). */
    worksWhy: { groupMortgaged: 'Ô này đang thế chấp' } as Record<string, string>,
    forceTitle: 'Ô nhân vật của bạn ép mua lại được',
  },

  // S9
  over: {
    title: 'Kết thúc ván',
    seeResults: 'Xem kết quả',
    winner: (name: string) => `${name} thắng!`,
    rank: 'Hạng',
    player: 'Người chơi',
    score: 'Tài sản',
    stats: 'Thống kê',
    bestTile: 'Ô sinh lời nhất',
    rentPaid: 'Tổng thuê đã trả',
    rentEarned: 'Tổng thuê đã thu',
    /** Under the name on phones. */
    paidShort: 'Thuê trả',
    earnedShort: 'Thuê thu',
    toLobby: 'Về phòng chờ',
    home: 'Về trang chủ',
    bankruptAt: 'Phá sản',
    won: 'Bạn thắng!',
    second: 'Suýt nữa thì thắng!',
    lost: 'Ván này chưa phải của bạn',
    watched: 'Ván đã xong',
    line: (place: number, of: number, rounds: number, kos: number) =>
      `Hạng ${place}/${of} · trụ ${rounds} vòng${kos ? ` · hạ gục ${kos} đối thủ` : ''}`,
    knockout: (tile: string, owner: string, amount: string) => `Cú hạ gục: ${tile} của ${owner}, ${amount}`,
    peak: (mine: string, round: number) => `Lúc giàu nhất bạn có ${mine}, ở vòng ${round}`,
    bestMine: (tile: string, amount: string) => `Ô hái ra tiền của bạn: ${tile}, ${amount}`,
    tipTrade: (who: string, round: number) => `Ván tới thử: nhận lời đổi đất sớm hơn. ${who} đã mời bạn từ vòng ${round}.`,
    tipSet: 'Ván tới thử: gom đủ bộ một nhóm màu rồi xây nhà, tiền thuê tăng vọt.',
    tipBuild: 'Ván tới thử: có đủ bộ thì xây nhà sớm, mở Tài sản ngay đầu lượt.',
    again: 'Ván nữa',
    againReady: 'Sẵn sàng ván nữa',
    settings: 'Đổi cài đặt',
    brag: 'Khoe với bạn bè',
    bragText: (place: number, of: number, link: string) => `Mình vừa về hạng ${place}/${of} ở Cờ Tỷ Phú Hà Nội. Chơi cùng không? ${link}`,
    harder: 'Ván tới cho máy chơi Thường',
    you: 'bạn',
  },

  errors: {
    ROOM_FULL: 'Phòng đã đủ người.',
    GAME_STARTED: 'Ván đã bắt đầu.',
    NO_SPECTATORS: 'Phòng không cho khán giả.',
    NOT_HOST: 'Chỉ chủ phòng làm được việc này.',
    NOT_READY: 'Còn người chưa sẵn sàng.',
    NOT_ENOUGH_PLAYERS: 'Cần ít nhất 2 người chơi.',
    BAD_CONFIG: 'Cấu hình không hợp lệ.',
    BAD_MESSAGE: 'Yêu cầu không hợp lệ.',
    NOT_YOUR_PICK: 'Chưa đến lượt bạn chọn.',
    CHARACTER_TAKEN: 'Nhân vật đã có người chọn.',
    NOT_A_PLAYER: 'Bạn đang là khán giả.',
    BOT_CONTROLLED: 'Máy đang chơi thay bạn đến hết ván.',
    SEAT_TAKEN: 'Chỗ này vừa có người ngồi. Chọn máy khác nhé.',
    WRONG_PHASE: 'Không làm được lúc này.',
    RULE: 'Không hợp lệ theo luật.',
    RATE_LIMIT: 'Gửi chậm lại một chút.',
    INTERNAL: 'Lỗi máy chủ.',
    CONNECT: 'Không nối được với máy chủ. Kiểm tra mạng rồi thử lại.',
    SERVER_ASLEEP: 'Máy chủ chưa dậy kịp. Bạn đợi khoảng một phút rồi bấm lại nhé.',
    ROOM_NOT_FOUND: 'Không có phòng này. Kiểm tra lại mã, hoặc phòng đã đóng.',
    ROOM_GONE: 'Phòng này không còn nữa: ván đã kết thúc, hoặc máy chủ vừa khởi động lại.',
    NO_SEAT: 'Bạn không còn ghế trong phòng này.',
    REPLACED: 'Phòng này vừa được mở ở một tab khác. Chơi tiếp ở tab đó, hoặc vào lại ở đây.',
    KICKED: 'Chủ phòng đã mời bạn ra khỏi phòng này.',
    CO_BAN_MOI_TAI_LAI_TRANG: 'Game vừa có bản mới. Tải lại trang rồi vào lại; nếu vẫn thấy dòng này thì máy chủ đang cập nhật, đợi vài phút nhé.',
    MAY_CHU_CHUA_CAP_NHAT: 'Máy chủ chưa chạy bản mới này nên chưa chơi được. Đợi vài phút rồi thử lại nhé.',
  } as Record<string, string>,

  sound: { mute: 'Tắt tiếng và rung', unmute: 'Bật tiếng và rung' },
  /** The page's title while it is out of sight. */
  alerts: {
    start: 'Ván đã bắt đầu',
    pick: 'Đến lượt bạn chọn nhân vật',
    turn: 'Đến lượt bạn!',
    ask: 'Đang chờ bạn quyết định',
    trade: 'Có người muốn giao dịch với bạn',
  },
  /** What a tile for sale is worth to you (buy prompt, auctions). */
  land: {
    rent: 'Tiền thuê',
    group: (name: string) => `nhóm ${name}`,
    stations: (n: number) => `cả ${n} bến`,
    utilities: 'cả điện và nước',
    withSet: (set: string, rent: string) => `đủ ${set} ${rent}`,
    withHouse: (rent: string) => `có 1 nhà ${rent}`,
    perPoint: (rent: string) => `${rent} × điểm xúc xắc`,
    others: 'Cùng nhóm:',
    yours: 'của bạn',
    free: 'chưa có chủ',
    completes: (set: string) => `Mua là đủ ${set}`,
    firstHouse: (n: number, size: number) => `Mua là có ${n}/${size} ô cùng màu, xây được nhà đầu tiên`,
    rival: (name: string, set: string) => `${name} chỉ thiếu ô này là đủ ${set}`,
    left: 'Mua xong bạn còn',
  },
  /** Ready-made chat lines; at most 32 characters (the server cuts the rest). */
  emotes: {
    button: 'Gửi nhanh một câu',
    list: ['😱 Toang rồi!', '⏰ Nhanh lên nào!', '😂 Haha!', '🤑 Nộp tiền đây!', '😭 Cháy túi rồi', '🤝 Đổi đất không?', '👏 Đánh hay!', '🙏 Tha cho tôi!'],
  },
  // Hướng dẫn người mới (lib/tutorial.ts decides when each tip shows)
  tutorial: {
    name: 'Hướng dẫn người mới',
    homeToggle: '🎓 Tôi mới chơi — bật hướng dẫn từng bước trong ván',
    lobbyToggle: '🎓 Hướng dẫn người mới (giải thích dần trong lúc chơi)',
    restart: 'Xem lại hướng dẫn từ đầu',
    button: (on: boolean) => (on ? 'Hướng dẫn người mới: đang bật (bấm để tắt)' : 'Hướng dẫn người mới: đang tắt (bấm để bật)'),
    learnerTag: '🎓 Người mới',
    learnerTitle: 'Đang bật hướng dẫn — có thêm vài giây mỗi lần quyết định',
    gotIt: 'Đã hiểu',
    turnOff: 'Tắt hướng dẫn',
    progress: (done: number, total: number) => `${done}/${total}`,
    /** Ván đầu tiên: one short line each, no title, no counter, numbers from the game. */
    short: {
      roll: () => 'Tới lượt bạn. Bấm để tung xúc xắc.',
      buy: () => 'Mua đi! Ai dừng ở đây sẽ phải trả tiền cho bạn.',
      skill: (p: P) => SKILL_LINE[String(p.characters).split(',')[0]] ?? 'Nhân vật của bạn có kỹ năng riêng: bấm nút kỹ năng trong lượt.',
      rentIncome: (p: P) => `+${money(n(p.amount))}! ${p.from} vừa trả tiền thuê cho bạn.`,
      earlyBuild: (p: P) => `Có ${p.held}/${p.size} ô nhóm này rồi: mở Tài sản để xây nhà.`,
      fullGroup: (p: P) => `Đủ bộ ${groupName(String(p.group))}! Mở Tài sản để xây nhà, mỗi nhà ${money(n(p.cost))}.`,
      nearGroup: (p: P) => `Còn thiếu ${tileName(String(p.tile))} là đủ bộ: hỏi mua của ${p.owner} trong Giao dịch.`,
      incomingTrade: (p: P) => `${p.from} mời bạn giao dịch: xem thẻ bên dưới, đồng ý hoặc trả giá.`,
      auction: () => 'Trả giá, hoặc bấm Không trả giá để bỏ qua.',
      liquidation: () => 'Thiếu tiền? Thế chấp đất hoặc bán nhà trong Tài sản.',
      payRent: (p: P) => `Đất của ${p.owner}: trả ${money(n(p.amount))} tiền thuê.`,
      endTurn: () => 'Xong rồi thì bấm Kết thúc lượt.',
    } as Record<string, (p: P) => string>,
    tips: {
      welcome: (p: P) => ({
        title: 'Chào mừng đến Cờ Tỷ Phú Hà Nội!',
        body: [
          `Mỗi lượt bạn tung 2 xúc xắc và đi theo số bước. Mỗi lần đi qua ${p.start} bạn nhận lương ${money(n(p.salary))}.`,
          'Mua đất, thu tiền thuê khi người khác dừng trên đất của bạn, gom đủ bộ màu để xây nhà cho tiền thuê tăng vọt.',
          p.team
            ? 'Đội nào hết tiền mà không xoay nổi thì cả đội bị loại; đội cuối cùng còn trụ lại là đội thắng.'
            : 'Ai phá sản thì bị loại; người cuối cùng còn trụ lại là người thắng.',
          'Hướng dẫn sẽ hiện dần theo ván chơi. Bật/tắt bất cứ lúc nào bằng nút 🎓 ở trên.',
        ],
      }),
      team: () => ({
        title: 'Chơi theo đội',
        body: [
          'Người cùng đội có cùng nhãn đội cạnh tên. Cả đội dùng chung một ví và chung đất: bạn xây, bán, thế chấp được cả ô của đồng đội (mở Tài sản). Dừng trên đất của đồng đội thì không mất tiền thuê.',
          'Ví hết mà không xoay nổi thì cả đội cùng phá sản. Đội thắng khi mọi đội khác phá sản hết.',
          'Giao dịch là giữa các đội (không giao dịch với đồng đội): đề nghị gửi tới đội bạn thì ai trong đội cũng trả lời được.',
          'Nút 🏳: rời ván một mình (đất ở lại với đội) hoặc đề nghị cả đội đầu hàng — chỉ khi mọi đồng đội đồng ý.',
        ],
      }),
      roll: () => ({
        title: 'Tới lượt bạn!',
        body: ['Bấm Tung xúc xắc (nút đang nhấp nháy). Đồng hồ ở trên đếm ngược; hết giờ máy sẽ tung giúp bạn.'],
      }),
      doubles: () => ({
        title: 'Tung đôi — được tung tiếp',
        body: ['Hai xúc xắc ra cùng số nên bạn được đi thêm một lần nữa. Cẩn thận: tung đôi 3 lần liền sẽ bị đưa vào Bãi giữ xe.'],
      }),
      jail: (p: P) => ({
        title: 'Bạn đang ở Bãi giữ xe',
        body: [
          `Có 3 cách ra: Nộp phạt ${money(n(p.fine))} để ra ngay; dùng thẻ Giấy tờ xe nếu có; hoặc bấm Tung xúc xắc — ra đôi là được ra miễn phí.`,
          `Sau ${p.turns} lượt không tung được đôi thì phải nộp phạt để ra.`,
        ],
      }),
      buy: (p: P) => ({
        title: p.land ? 'Đất chưa có chủ' : 'Ô chưa có chủ',
        body: [
          `${tileName(String(p.tile))} đang bán giá ${money(n(p.price))}. Bấm Mua để sở hữu: từ giờ ai dừng ở đây phải trả tiền thuê cho bạn. Ô của bạn sẽ được cắm cờ màu của bạn.`,
          ...(p.land ? ['Mua là mua đất trống. Nhà thì xây sau: nhóm 3 ô có 2 ô là xây được nhà đầu tiên.'] : []),
          p.afford
            ? 'Không muốn mua thì bấm Đấu giá: ô được đem ra đấu cho cả bàn (bạn cũng được trả giá). Đầu ván nên mua nhiều — đất là thứ sinh ra tiền.'
            : 'Bạn chưa đủ tiền nên chỉ có thể bấm Đấu giá.',
        ],
      }),
      auction: (p: P) => ({
        title: `Đấu giá ${tileName(String(p.tile))}`,
        body: p.seller ? [
          `Cán bộ thuế cưỡng chế ô này của ${p.seller}. Ai trả cao nhất khi đồng hồ hết thì được, giá khởi điểm ${money(n(p.floor))}. Nhập số tiền rồi bấm Trả giá.`,
          `Tiền bán về tay ${p.seller}. Không ai mua thì ô vẫn của ${p.seller}.`,
        ] : [
          'Ai trả cao nhất khi đồng hồ hết thì được ô này. Giá khởi điểm là nửa giá đất, nên có thể mua rẻ hơn giá gốc đến một nửa. Nhập số tiền rồi bấm Trả giá.',
          'Không ai trả nổi giá khởi điểm thì ô vẫn của ngân hàng.',
          'Mỗi lần có người trả giá, đồng hồ đếm lại vài giây. Không muốn mua thì bấm Không trả giá để cả bàn khỏi chờ.',
        ],
      }),
      payRent: (p: P) => ({
        title: 'Trả tiền thuê',
        body: [
          `${tileName(String(p.tile))} là đất của ${p.owner} nên bạn phải trả ${money(n(p.amount))}. Bấm Trả tiền.`,
          'Tiền thuê gấp đôi khi chủ có đủ bộ màu, và tăng mạnh theo số nhà — đó cũng là cách bạn sẽ kiếm tiền từ người khác.',
        ],
      }),
      revealCard: () => ({
        title: 'Rút thẻ',
        body: [
          'Bạn dừng ở ô thẻ (Cơ hội, Cộng đồng hoặc Hanoi Event). Bấm vào lá bài giữa bàn cờ để lật.',
          'Có thẻ cho tiền, có thẻ bắt trả tiền, có thẻ ảnh hưởng cả bàn một thời gian — xem mục Đang hiệu lực giữa bàn cờ.',
        ],
      }),
      chooseCard: () => ({
        title: 'Chọn 1 trong 2 thẻ',
        body: ['Bạn được xem 2 lá và giữ 1. Đọc kỹ rồi bấm vào lá có lợi hơn cho bạn.'],
      }),
      sicbo: (p: P) => ({
        title: `Sòng tài xỉu của ${p.host}`,
        body: [
          'Chọn Tài (tổng 3 xúc xắc 11–17) hoặc Xỉu (4–10). Đoán đúng bạn được trả tiền, đoán sai mất tiền cược; ra bộ ba giống nhau (bão) thì nhà cái ăn hết.',
          'Mọi người đặt cùng lúc; hết giờ máy chọn ngẫu nhiên giúp bạn.',
        ],
      }),
      gamble: () => ({
        title: 'Liều ăn nhiều',
        body: [
          'Nhân vật Con bạc của bạn được cược tài xỉu cho khoản phải trả này: thắng thì trả ít đi, thua thì trả nhiều hơn, ra bão thì khỏi trả.',
          'Không muốn liều thì bấm Trả bình thường.',
        ],
      }),
      postRoll: () => ({
        title: 'Chỉnh nước đi',
        body: ['Nhân vật của bạn được chỉnh số bước, tung lại hoặc tung thêm xúc xắc trước khi đi. Muốn giữ nguyên thì bấm Đi.'],
      }),
      inheritMortgage: (p: P) => ({
        title: 'Nhận đất đang thế chấp',
        body: [
          `${tileName(String(p.tile))} bạn vừa nhận đang bị thế chấp. Chuộc ngay thì ô thu tiền thuê lại luôn; giữ thế chấp thì trả trước tiền lãi, chuộc sau ở Tài sản.`,
        ],
      }),
      incomingTrade: (p: P) => ({
        title: p.team ? `${p.from} muốn giao dịch với đội bạn` : `${p.from} muốn giao dịch với bạn`,
        body: [
          'Bấm Giao dịch (nút có số đỏ) để xem họ đưa gì và đòi gì, rồi Chấp nhận hoặc Từ chối.',
          'Đề nghị tự hủy sau ít giây nếu bạn không trả lời.',
        ],
      }),
      fullGroup: (p: P) => ({
        title: `Đủ bộ ${groupName(String(p.group))} — xây nhà được rồi!`,
        body: [
          `Bạn sở hữu cả nhóm nên tiền thuê đất trống đã gấp đôi và không còn bị giới hạn 1 nhà mỗi ô. Bấm Tài sản để xây nhà (${money(n(p.cost))} mỗi nhà) — mỗi nhà làm tiền thuê tăng vọt, đây là cách thắng chính.`,
          'Xây lúc nào cũng được trong lượt của bạn, không cần đứng trên ô đó.',
        ],
      }),
      earlyBuild: (p: P) => ({
        title: `Có ${p.held}/${p.size} ô nhóm ${groupName(String(p.group))} — xây được 1 nhà`,
        body: [
          `Chưa cần đủ bộ: bấm Tài sản để xây 1 nhà trên mỗi ô bạn đang giữ, ví dụ ${tileName(String(p.tile))} (${money(n(p.cost))}). Tiền thuê tăng ngay.`,
          'Gom nốt ô còn thiếu thì mới xây được nhà thứ 2 trở lên và khách sạn.',
        ],
      }),
      mortgageSale: (p: P) => ({
        title: 'Có đất thế chấp đang bán',
        body: [
          `${p.owner} thế chấp ${tileName(String(p.tile))} mà quá hạn chưa chuộc, nên bạn mua được với giá ${money(n(p.price))}: bấm vào ô đó, hoặc mở Tài sản.`,
          `Ngân hàng thu nợ ${money(n(p.toBank))}, ${p.owner} nhận ${money(n(p.toOwner))}. Mỗi lượt mua tối đa 1 ô. Đất của bạn cũng vậy: thế chấp xong nhớ chuộc trước khi hết lượt kế tiếp.`,
        ],
      }),
      landRush: (p: P) => ({
        title: p.started ? `Đang Sốt đất: đất đủ bộ ×${p.factor}` : 'Sắp Sốt đất',
        body: [
          p.started
            ? `Tiền thuê đất đủ bộ đang nhân ${p.factor}, và cứ ${p.every} vòng lại tăng thêm cho đến hết ván.`
            : `Từ vòng ${p.round}, tiền thuê đất đủ bộ nhân ${p.factor}, rồi cứ ${p.every} vòng lại tăng thêm.`,
          'Đất lẻ chưa được nhân, nên đây là lúc mở Giao dịch để gom đủ bộ. ' + (p.idle ? 'Ôm đất lẻ thì bị Cán bộ thuế đánh thuế đất bỏ hoang.' : 'Đủ bộ rồi mà còn ôm đất lẻ thì mỗi vòng phải nộp thuế đầu cơ.'),
        ],
      }),
      idleTax: (p: P) => ({
        title: 'Đất lẻ của bạn bị đánh thuế',
        body: [
          `Trong ván có Cán bộ thuế: ${p.count} ô của bạn thuộc nhóm đã bán hết mà chưa ai đủ bộ. Lần tới qua ${D.board[0].name} bạn nộp ${money(n(p.amount))}${p.rising ? ', lần sau còn nặng hơn' : ''}.`,
          'Bấm Giao dịch để đổi hoặc bán: có người đủ bộ là nhóm đó hết bị đánh thuế.',
        ],
      }),
      market: (p: P) => ({
        title: `${p.host} mở phiên chợ`,
        body: ['Ai có đất lẻ đều phải bán một ô cho chợ theo giá niêm yết, và người kế tiếp chọn ô nào.', 'Chọn xong, mọi người lần lượt mua lại đất bày ở chợ.'],
      }),
      speculation: (p: P) => ({
        title: 'Bạn đang nộp thuế đầu cơ',
        body: [
          `Bạn đã đủ một bộ mà còn giữ ${p.count} ô đất lẻ, nên mỗi lần qua ${D.board[0].name} nộp ${money(n(p.amount))}.`,
          'Bấm Giao dịch để bán hoặc đổi các ô lẻ đó lấy thứ bạn cần.',
        ],
      }),
      built: (p: P) => ({
        title: 'Có nhà rồi — xây tiếp',
        body: [
          `Tiền thuê tăng theo từng nhà. Xây đều các ô trong nhóm; đủ ${p.hotelAt} nhà trên mọi ô thì Lên khách sạn — lên khách sạn thì ${p.hotelAt} nhà của ô đó trả về ngân hàng.`,
          'Cần tiền gấp thì bán nhà lại cho ngân hàng ở Tài sản (được một nửa giá xây).',
        ],
      }),
      nearGroup: (p: P) => ({
        title: `Chỉ thiếu 1 ô để đủ bộ ${groupName(String(p.group))}`,
        body: [
          `${tileName(String(p.tile))} đang thuộc ${p.owner}. Thử bấm Giao dịch: đưa tiền hoặc đổi một ô khác để lấy nó — nút 💡 Gợi ý tìm sẵn vụ đổi có lợi cho cả hai, còn bấm vào ô đó trên bàn cờ có nút Hỏi mua ô này.`,
          'Đủ cả nhóm màu thì xây được nhiều nhà trên mỗi ô và lên khách sạn.',
        ],
      }),
      lowCash: (p: P) => ({
        title: 'Sắp hết tiền',
        body: [
          `Khi phải trả mà không đủ tiền, mở Tài sản: Thế chấp đất để nhận ngay ${p.rate}% giá đất (đất thế chấp không thu được tiền thuê), hoặc bán nhà.`,
          'Thế chấp rồi thì nhớ chuộc trước khi hết lượt kế tiếp của bạn, vì sau đó người khác mua được ô đó.',
          'Chỉ khi bán và thế chấp hết mà vẫn thiếu thì mới phá sản.',
        ],
      }),
      liquidation: (p: P) => ({
        title: 'Thiếu tiền trả nợ!',
        body: [
          `Bạn phải trả ${money(n(p.amount))} nhưng chỉ có ${money(n(p.cash))}. Mở Tài sản để bán nhà hoặc thế chấp đất, hoặc Giao dịch bán đất cho người khác.`,
          'Gom đủ rồi bấm Trả nợ, hoặc bấm Để máy gom tiền trả giúp. Chỉ khi bán hết, thế chấp hết vẫn thiếu thì mới phá sản.',
        ],
      }),
      mortgaged: (p: P) => ({
        title: 'Chuộc đất về',
        body: [
          `${tileName(String(p.tile))} đang thế chấp nên không thu được tiền thuê. Bạn đang dư tiền: vào Tài sản bấm Chuộc (trả lại tiền thế chấp cộng ${p.interest}% lãi).`,
          'Để quá hạn (hết lượt kế tiếp của bạn) thì người khác mua được ô này.',
        ],
      }),
      rentIncome: (p: P) => ({
        title: 'Có tiền thuê về!',
        body: [`${p.from} vừa trả bạn ${money(n(p.amount))} tiền thuê. Càng nhiều đất, đủ bộ và nhiều nhà thì khoản này càng lớn.`],
      }),
      skill: (p: P) => {
        const ids = String(p.characters).split(',');
        const skills = ids.flatMap((id) => [charOf(id).skill, charOf(id).extraSkill].flatMap((x) => (x ? [x.name] : [])));
        return {
          title: `Nhân vật của bạn: ${charNames(ids)}`,
          body: [
            ids.length > 1
              ? `Bạn có nội tại, điểm yếu của cả hai nhân vật và các kỹ năng: ${skills.join(', ')}. Mỗi kỹ năng có nút riêng trong khung bên dưới khi dùng được, dùng xong chờ riêng vài lượt.`
              : `Nhân vật có nội tại (tự có tác dụng), điểm yếu và kỹ năng ${skills.join(', ')}. Nút kỹ năng hiện trong khung bên dưới khi dùng được (một số kỹ năng tự kích hoạt); dùng xong phải chờ vài lượt.`,
            'Bấm Nhân vật để đọc chi tiết nhân vật của mọi người.',
          ],
        };
      },
      endTurn: () => ({
        title: 'Xong lượt',
        body: ['Trước khi bấm Kết thúc lượt bạn vẫn có thể xây nhà, thế chấp hay gửi giao dịch. Hết đồng hồ lượt thì tự kết thúc.'],
      }),
      tileInfo: () => ({
        title: 'Xem thông tin ô đất',
        body: ['Bấm vào bất kỳ ô nào trên bàn cờ để xem giá, tiền thuê theo số nhà và ai đang sở hữu. Cờ cắm trên ô mang màu của chủ đất.'],
      }),
      waiting: () => ({
        title: 'Trong lúc chờ người khác',
        body: [
          'Bạn vẫn có thể mở Tài sản, gửi Giao dịch, xem Nhân vật hoặc trò chuyện.',
          'Trên điện thoại, danh sách người chơi, nhật ký và chat nằm trong nút Người chơi · Nhật ký · Trò chuyện.',
        ],
      }),
      assetsIntro: (p: P) => ({
        title: 'Quản lý tài sản',
        body: [
          `Đất xếp theo nhóm màu. Xây: có 2/3 ô cùng nhóm là xây được 1 nhà mỗi ô, đủ bộ thì xây tiếp (xây đều các ô); đủ ${p.hotelAt} nhà thì Lên khách sạn.`,
          `Bán: bán nhà lại cho ngân hàng được ${p.sellRate}% giá xây. Thế chấp: nhận ngay ${p.rate}% giá đất, ô đó ngưng thu tiền thuê. Chuộc: trả lại tiền thế chấp cộng ${p.interest}% lãi; quá hạn thì người khác mua được ô đó.`,
          ...(p.stock
            ? ['Ngân hàng có hạn số nhà và số khách sạn (dòng 🏦 ở trên, hai kho riêng). Hết nhà thì không ai xây thêm nhà được cho tới khi có người bán nhà hoặc lên khách sạn.']
            : []),
          `Chỉ thao tác được trong lượt của bạn. Mở bảng này được cộng thêm ${p.minutes} phút vào đồng hồ (một lần mỗi quyết định).`,
        ],
      }),
      tradeIntro: (p: P) => ({
        title: 'Giao dịch',
        body: [
          p.team
            ? 'Chọn đội ở ô Với đội. Cột Đội bạn đưa: đất (của bất kỳ ai trong đội) và tiền từ ví chung; cột Đội bạn nhận: những gì muốn lấy của đội kia. Rồi bấm Gửi đề nghị — cả đội kia đều thấy.'
            : 'Chọn người ở ô Với. Cột Bạn đưa: chọn đất và nhập tiền bạn đưa; cột Bạn nhận: những gì bạn muốn lấy. Rồi bấm Gửi đề nghị.',
          `Gửi được cả khi không phải lượt mình. Đồng hồ của bạn tạm dừng khi bảng này mở; đề nghị tự hủy sau ${p.sec} giây nếu không được trả lời.`,
        ],
      }),
    } as Record<string, (p: P) => { title: string; body: string[] }>,
  },

  /** Ván đầu tiên: the first screen a newcomer sees, and the game it opens. */
  first: {
    lead: 'Mua đất Hà Nội, xây nhà, thu tiền thuê.',
    who: 'Bạn muốn làm ai?',
    play: 'Chơi ngay',
    gentle: (bots: number) => `Ván đầu gặp ${bots} máy chơi hiền, khoảng 15 phút`,
    friends: 'Chơi với bạn bè',
    full: (n: number) => `Bàn thường, đủ ${n} nhân vật`,
    namePlaceholder: 'Tên bạn (không bắt buộc)',
    starters: {
      C10: 'Xây nhà không mất tiền',
      C21: 'Bắt đối thủ vào Bãi giữ xe, thu tiền',
      C13: 'Mua đất từ xa, giá rẻ',
      C23: 'Tăng ca: đi hai lần một lượt',
    } as Record<string, string>,
  },

  /** Computer players' level, shown beside their names. */
  level: {
    label: 'Máy chơi',
    gentle: 'Hiền',
    normal: 'Thường',
    tag: (level: string) => (level === 'gentle' ? 'Máy hiền' : 'Máy'),
    hint: 'Máy hiền mua ít, xây chậm, hợp cho người mới. Máy thường chơi hết sức.',
  },

  /** A friend who arrives during a game. */
  late: {
    title: 'Ván đang diễn ra',
    body: 'Bạn có thể ngồi thay một máy và chơi tiếp từ chỗ nó đang đứng, hoặc chỉ xem.',
    take: (bot: string, cash: string) => `Ngồi thay ${bot} (${cash})`,
    watch: 'Chỉ xem',
    afterGame: 'Hết ván này bạn sẽ có chỗ ở phòng chờ.',
    taken: (name: string, bot: string) => `${name} vào thay ${bot}`,
  },

  /** Back after a computer played for you. */
  away: {
    title: 'Trong lúc bạn vắng',
    rounds: (n: number) => (n > 0 ? `Máy chơi thay bạn ${n} vòng.` : 'Máy chơi thay bạn một lúc.'),
    cash: (before: string, now: string) => `Tiền: ${before} → ${now}`,
    gained: (tiles: string) => `Mua thêm: ${tiles}`,
    lost: (tiles: string) => `Mất: ${tiles}`,
    noTrade: 'Máy không giao dịch đất nào của bạn.',
    ok: 'Chơi tiếp',
  },

  /** Big moments over the board. */
  moment: {
    fullSet: (group: string) => `ĐỦ BỘ ${group.toUpperCase()}!`,
    fullSetBody: 'Thuê gấp đôi. Xây được tới khách sạn!',
    fullSetOther: (who: string, group: string) => `${who} đủ bộ ${group}`,
    fullSetOtherBody: 'Cẩn thận khi đi qua: tiền thuê gấp đôi.',
    bigRent: (amount: string) => `+${amount}!`,
    bigRentBody: (who: string, tile: string) => `${who} trả tiền thuê ${tile} cho bạn`,
    paidRent: (amount: string) => `−${amount}`,
    paidRentBody: (owner: string, tile: string) => `Bạn trả ${owner} tiền thuê ${tile}`,
    firstRent: (amount: string) => `Tiền thuê đầu tiên: +${amount}`,
    knockout: (who: string) => `${who} phá sản!`,
    knockoutBy: (who: string, by: string, tile: string) => `${who} phá sản vì tiền thuê ${tile} của ${by}`,
    knockoutBank: (who: string) => `${who} phá sản`,
    youOut: 'Bạn phá sản',
  },

  /** Help sheet behind 🎓. */
  help: {
    title: 'Trợ giúp',
    now: 'Lúc này',
    rules: 'Luật chính',
    seen: 'Gợi ý đã xem',
    tips: 'Hiện gợi ý trong ván',
    restart: 'Xem lại gợi ý từ đầu',
    button: 'Trợ giúp',
    close: 'Đóng',
    tapTile: 'Bấm vào một ô trên bàn để xem giá và tiền thuê.',
  },

  /** Board line on small screens: the tile just reached or tapped. */
  tileLine: {
    free: (tile: string, price: string) => `${tile} · ${price} · chưa có chủ`,
    owned: (tile: string, owner: string, rent: string) => `${tile} · của ${owner} · thuê ${rent}`,
    mine: (tile: string, rent: string) => `${tile} · của bạn · thuê ${rent}`,
    mortgaged: (tile: string, owner: string) => `${tile} · của ${owner} · đang thế chấp`,
    plain: (tile: string) => tile,
    perPoint: (amount: string) => `${amount} mỗi điểm xúc xắc`,
  },

  celebrate: {
    /** Land is bought bare: say so, houses come later from Tài sản. */
    bought: (name: string, tile: string, land = false) => (land ? `${name} mua đất ${tile} (đất trống)` : `${name} mua ${tile}`),
    house: (name: string, tile: string) => `${name} xây nhà ở ${tile}`,
    hotel: (name: string, tile: string) => `${name} lên khách sạn ở ${tile}`,
    works: (name: string, works: string, tile: string) => `${name} xây ${works} ở ${tile}`,
    takenOver: (name: string, tile: string, from: string) => `${name} mua ${tile} của ${from}`,
  },
  diceResult: (name: string, dice: number[], sum: number) => `${name} tung ${dice.join(' + ')}${dice.length > 1 ? ` = ${sum}` : ''}`,
  doubles: 'Đôi! Được tung tiếp',
  /** Xe hơi: the lowest of three dice is left out. */
  diceDropped: (n: number) => `(bỏ con ${n})`,
  vehicle: {
    title: 'Lên đời xe!',
    body: (who: string, stage: number) => `${who} giờ chạy ${vehicleName(stage).toLowerCase()}: ${vehicleDice(stage)}`,
  },
  stall: {
    clearedTitle: 'Dẹp vỉa hè!',
    cleared: (police: string, host: string) => `${police} dẹp quán trà đá của ${host}: mất hết ghế nhựa, nghỉ bán tới lượt kế`,
  },
  sicboTitle: (host: string) => `Sòng tài xỉu của ${host}`,
  sicboGamble: (name: string) => `${name} chơi tài xỉu`,
  sicboOutcome: { win: 'Thắng!', lose: 'Thua', jackpot: 'Nổ bão!' } as Record<string, string>,
  sicboPayout: (from: string, to: string) => `${from} → ${to}`,
  cardDraw: {
    title: 'Rút thẻ',
    flip: 'Bấm vào lá bài để lật!',
    waiting: (name: string) => `${name} đang rút thẻ…`,
  },
  landRush: {
    title: (factor: number) => `Sốt đất! Đất đủ bộ ×${factor}`,
    body: 'Đất lẻ chưa tăng: mở Giao dịch để gom đủ bộ',
  },
  /** Phú thợ điện and Thủy Tinh on one side: a secret until both are there. */
  pair: {
    name: 'Điện nước hợp bích',
    title: 'Điện nước hợp bích!',
    body: (tiles: string, times: number) => `tiền thuê ${tiles} ×${times}`,
    who: (names: string[]) => (names.length > 1 ? `${names.join(' và ')} cùng đội` : `${names[0]} giữ cả Phú thợ điện lẫn Thủy Tinh`),
    always: 'nội tại ẩn',
    tile: (times: number) => `Điện nước hợp bích: tiền thuê dưới đây đã nhân ${times}`,
  },
  /** Two last-second rescues, in the skill banner. */
  rescue: {
    skill: 'Kỹ năng',
    bailoutTitle: 'Bố ơi cứu con!',
    bailout: (who: string, amount: number) => `ngân hàng trả hộ ${who} ${money(amount)}`,
    revivedTitle: 'Xuân Thu Thiền!',
    revived: (who: string, amount: number) => `${who} quay ngược thời gian, món nợ ${money(amount)} biến mất: chủ nợ không nhận được gì`,
  },
  /** Tiếp viên's Đưa đón sân bay, while the piece waits to be flown there. */
  shuttle: {
    title: 'Đưa đón sân bay!',
    body: (host: string, who: string, to: string) => (host ? `${host} đưa ${who} về ${to}` : `${who} được đưa về ${to}`),
  },
  /** MC danh hài's Nâng đỡ, while the piece is being pulled. */
  pull: {
    title: 'Nâng đỡ!',
    body: (host: string, who: string, from: string, to: string) => `${host} kéo ${who} từ ${from} sang ${to}`,
    rent: (host: string, amount: string, was: string) => `Trả ${host} ${amount} thay vì ${was} ở ô cũ`,
  },
  /** A few words under the stamps on the board (lib/fx.ts): short, they are read in a second. */
  fx: {
    yourTurn: 'Lượt của bạn!',
    rolled: (n: number) => `Ra ${n}`,
    steps: (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n)} bước`,
    tripleDoubles: 'Đôi lần thứ 3!',
    freeStop: 'Ghé qua, miễn phí',
    debt: 'Thiếu tiền!',
    rentWaived: 'Miễn thuê',
    onSale: 'Đem ra chợ',
    toBank: 'Về ngân hàng',
    auction: 'Đấu giá!',
    noBuyer: 'Không ai mua',
    worksSold: (name: string) => `Bán ${name}`,
    buildingSold: 'Bán công trình',
    mortgaged: 'Thế chấp',
    unmortgaged: 'Đã chuộc',
    traded: 'Giao dịch thành công!',
    cardKept: 'Giữ thẻ',
    immune: 'Được miễn thẻ',
    jailed: 'Bị giữ xe',
    free: 'Được ra!',
    stillIn: 'Chưa ra được',
    letGo: 'Được đi tiếp',
    graduated: (amount: string) => `Ra trường! Lương ${amount}`,
    skillReady: (name: string) => `${name || 'Kỹ năng'} đã hồi`,
    badLuck: (n: number, max: number) => `Vía xui ${n}/${max}`,
    surrendered: 'Đầu hàng',
    teamSurrendered: 'Cả đội đầu hàng',
  },
  arrest: {
    title: 'CSGT thổi còi!',
    body: (name: string) => `${name} bị giữ xe — về Bãi giữ xe vi phạm`,
    byPolice: (who: string, name: string) => `${who} bắt ${name} vào Bãi giữ xe`,
    selfTitle: 'Tự thú!',
    self: (name: string) => `${name} tự vào Bãi giữ xe`,
  },
  /** Where money comes from or goes to, besides rent, cards and taxes: the log says it in brackets. */
  reasons: {
    jailFine: 'phạt ra Bãi giữ xe',
    characterFee: 'phí phát thải',
    inheritedMortgage: 'lãi thế chấp',
    adjustStep: 'phí chỉnh bước',
    dividend: 'cổ tức',
    goDonation: 'góp Quỹ khuyến học',
    contribution: 'họp tổ dân phố',
    closeTile: 'phạt lập biên bản',
    fare: 'tiền xích lô',
    pk: 'thua PK',
    sicbo: 'tài xỉu',
    parkBonus: 'thưởng Văn Miếu',
    loanRepay: 'trả nợ tín dụng đen',
    donate: 'donate',
    idleTax: 'thuế đất bỏ hoang',
    idleShare: 'trích thuế đất',
    parade: 'tiền đi bão',
    burnLuck: 'đốt vía',
    teaStall: 'bán trà đá',
    teaTreat: 'cốc trà đá mát lạnh',
    stallFee: 'phí gian hàng',
    speculation: 'thuế đầu cơ',
    jailBounty: 'tiền nộp phạt cho cảnh sát',
    jailWage: 'lương trong tù',
    royalty: 'tiền bản quyền',
    showFee: 'cát-xê',
    streamGift: 'quà người xem',
    solar: 'điện mặt trời',
    tour: 'vé tour',
    concert: 'vé concert',
    buildFee: 'phí xây dựng',
  } as Record<string, string>,
  money: {
    rent: (tile: string) => `Thuê ${tile}`,
    jailFine: 'Phạt ra Bãi giữ xe',
    fee: 'Phí',
    salary: 'Lương',
    soldMortgaged: (tile: string) => `Bán ${tile}`,
    bought: (tile: string) => `Mua ${tile}`,
    foreclosed: (tile: string) => `Bị cưỡng chế ${tile}`,
    marketSold: (tile: string) => `Bán ${tile} ở chợ`,
    forcedSale: (tile: string) => `Bị ép bán ${tile}`,
    built: 'Xây nhà',
    works: (name: string) => `Xây ${name}`,
    bank: 'Ngân hàng',
    fund: 'Quỹ khuyến học',
    mortgage: 'Thế chấp',
    borrowed: 'Vay nóng',
    lent: 'Cho vay',
    commission: 'Hoa hồng',
    rentBonus: 'Thưởng tiền thuê',
    bailout: 'Bố ơi cứu con',
    revived: 'Xuân Thu Thiền',
    soldBuilding: 'Bán công trình',
    boughtOut: (tile: string) => `Bị mua đứt ${tile}`,
    scholarship: 'Học bổng',
    rewind: 'Quay ngược thời gian',
    trade: 'Giao dịch',
    bankrupt: 'Phá sản',
    surrendered: 'Đầu hàng',
    pkWon: 'Thắng PK',
  },
  mobile: { zoomIn: 'Phóng to bàn cờ', zoomOut: 'Thu nhỏ bàn cờ', more: 'Người chơi · Nhật ký · Trò chuyện', less: 'Thu gọn' },
  botReason: { disconnect: 'mất kết nối', afk: 'treo máy', left: 'đã rời ván' } as Record<string, string>,
  clockKind: {
    roll: 'Tung',
    buy: 'Quyết định',
    decision: 'Quyết định',
    auction: 'Đấu giá',
    turn: 'Lượt',
    liquidation: 'Thanh lý',
    pick: 'Chọn',
  } as Record<string, string>,
};

// ---------------------------------------------------------------- descriptions from data

const list = (ids: string[]) => ids.map(tileName).join(', ');
const groups = (gs: string[]) => gs.map((g) => `nhóm ${groupName(g)}`).join(', ');
const target = (e: Effect) => [e.properties ? list(e.properties) : '', e.groups ? groups(e.groups) : ''].filter(Boolean).join(', ');
const charList = (ids: string[]) => ids.map((i) => charName(i)).join(', ');

/** Vietnamese description of a card effect (from cards.json). */
export function describeEffect(e: Effect): string {
  switch (e.type) {
    case 'move_to':
      return e.tile === 'GO' ? `Đi đến ${D.board[0].name}, nhận lương` : `Đi đến ${tileName(e.tile as string)}`;
    case 'move_to_nearest':
      return e.target === 'transport'
        ? `Đi đến ô giao thông gần nhất phía trước; có chủ thì trả gấp ${e.rentMultiplier}, chưa có thì được mua`
        : `Đi đến ô tiện ích gần nhất phía trước; có chủ thì tung xúc xắc, trả ${e.rollRentMultiplier} × tổng`;
    case 'move_relative':
      return `Lùi ${-e.steps} ô (không nhận lương)`;
    case 'go_to_jail':
      return 'Vào Bãi giữ xe';
    case 'jail_free_card':
      return 'Giữ lại; ra Bãi giữ xe miễn phí; giao dịch được';
    case 'gain':
      return `Nhận ${money(e.amount)}`;
    case 'pay_bank':
      return `Trả ${money(e.amount)}`;
    case 'repairs':
      return `Trả ${money(e.perHouse)}/nhà, ${money(e.perHotel)}/khách sạn`;
    case 'pay_each_player':
      return e.total !== undefined
        ? `Trả tổng ${money(e.total)}, chia đều cho các người chơi khác (làm tròn lên hàng chục)`
        : `Trả mỗi người chơi ${money(e.amount)}`;
    case 'collect_from_each':
      return e.total !== undefined
        ? `Các người chơi khác góp cho bạn tổng ${money(e.total)} (chia đều, làm tròn lên hàng chục)`
        : `Mỗi người chơi chuyển bạn ${money(e.amount)}`;
    case 'bank_pays_all':
      return `Ngân hàng lì xì mỗi người ${money(e.amount)}`;
    case 'rent_multiplier':
      return `Thuê ${target(e)} ${e.multiplier === 2 ? 'x2' : `+${Math.round((e.multiplier - 1) * 100)}%`}`;
    case 'repairs_all': {
      const to = e.toCharacter ? ` cho ${charName(e.toCharacter)} (không có thì cho ngân hàng)` : '';
      return e.perHouse
        ? `Mỗi chủ trả ${money(e.perHouse)}/nhà, ${money(e.perHotel)}/khách sạn${to}`
        : `Mỗi chủ trả ${money(e.perHotel)}/khách sạn${to}`;
    }
    case 'character_pays':
      return `${charName(e.character)} trả ${money(e.amount)} ${e.to === 'fund' ? 'vào Quỹ' : 'cho ngân hàng'}; không có thì: ${describeEffect(e.fallback)}`;
    case 'character_gain':
      return `${charName(e.character)} nhận ${money(e.amount)} từ ngân hàng; không có thì: ${describeEffect(e.fallback)}`;
    case 'bank_pays_owners':
      return `Ngân hàng trả ${money(e.amountPerProperty)} cho chủ mỗi ô ${list(e.properties)}`;
    case 'single_die':
      return `Mọi người tung 1 xúc xắc (không có đôi); người trong Bãi giữ xe vẫn tung 2. ${charList(e.immune)} miễn`;
    case 'all_pay_owner':
      return `Mỗi người trả ${money(e.amount)} cho chủ ${tileName(e.property)}`;
    case 'pay_percent_cash':
      return `Mỗi người nộp ${pct(e.percent)} tiền mặt (làm tròn xuống hàng chục)${
        e.overrides ? `; ${Object.entries(e.overrides).map(([c, p]) => `${charName(c)} ${pct(p as number)}`).join(', ')}` : ''
      }`;
    case 'owners_pay_bank':
      return `Chủ ${groups(e.groups)} trả ${money(e.amountPerProperty)} mỗi ô sở hữu`;
    case 'unmortgage_interest':
      return e.value === 0 ? 'Chuộc thế chấp không mất lãi' : `Chuộc thế chấp mất ${pct(e.value)} lãi`;
    case 'build_freeze':
      return 'Không ai được xây mới';
    case 'landing_fee':
      return `Dừng ở ${list(e.properties)} trả thêm ${money(e.amount)} vào Quỹ${e.immune?.length ? `; ${charList(e.immune)} miễn` : ''}`;
    case 'each_roll_one_die':
      return e.then === 'go_to_jail'
        ? `Mỗi người tung 1 xúc xắc, ra ${e.onFace} thì vào Bãi giữ xe${e.immune?.length ? `; ${charList(e.immune)} miễn` : ''}`
        : `Mỗi người tung 1 xúc xắc, ra ${e.onFace} trả ${money(e.then.amount)} vào Quỹ`;
    case 'richest_cash_gain':
      return `Người nhiều tiền mặt nhất nhận ${money(e.amount)} (hòa thì chia đều)`;
    case 'composite':
      return (e.effects as Effect[]).map(describeEffect).join('; ');
    case 'bank_to_fund':
      return `thêm ${money(e.amount)} vào Quỹ`;
    case 'all_pay_character':
      return `Mỗi người trả ${money(e.amount)} cho ${charName(e.character)}; không có thì: ${describeEffect(e.fallback)}`;
    case 'all_pay':
      return `Mỗi người trả ${money(e.amount)} vào Quỹ${
        e.overrides ? `; ${Object.entries(e.overrides).map(([c, a]) => `${charName(c)} trả ${money(a as number)}`).join(', ')}` : ''
      }`;
    case 'drawer_gain':
      return `người rút nhận ${money(e.amount)}`;
    case 'fund_share':
      return `Nhận ${pct(e.rate)} Quỹ khuyến học (ít nhất ${money(e.min)}, thiếu thì ngân hàng bù)`;
    case 'skill_ready':
      return `Kỹ năng của bạn hồi lại ngay; đang sẵn sàng rồi thì nhận ${money(e.orGain)}`;
    case 'character_skill_ready':
      return `Kỹ năng của ${charName(e.character)} hồi lại ngay (đang sẵn sàng rồi thì nhận ${money(e.orGain)}); không có thì: ${describeEffect(e.fallback)}`;
    case 'character_jail':
      return `${charName(e.character)} vào Bãi giữ xe; không có thì: ${describeEffect(e.fallback)}`;
    case 'character_pays_each':
      return `${charName(e.character)} trả tổng ${money(e.total)}, chia đều cho các đối thủ (làm tròn lên hàng chục); không có thì: ${describeEffect(e.fallback)}`;
    case 'amnesty':
      return `Mọi người đang ở Bãi giữ xe được ra miễn phí; không có ai thì: ${describeEffect(e.fallback)}`;
    case 'auction_random':
      return `Ngân hàng đem đấu giá ngẫu nhiên một ô chưa có chủ; hết ô trống thì: ${describeEffect(e.fallback)}`;
    default:
      return e.type;
  }
}

export function describeCard(id: string): string {
  const c = D.cards[id];
  return `${describeEffect(c.effect)}${c.kind === 'duration' ? ' ⏳' : ''}`;
}

/** Vietnamese description of a character passive / drawback / skill entry. */
export function describeTrait(e: Effect, awake = false): string {
  if (e.hidden && !awake) return 'Nội tại ẩn: ???';
  const start = D.board[0].name;
  switch (e.type) {
    case 'go_salary':
      return `Lương ${boardSalary(e.value)}`;
    case 'purchase_discount':
      return `Mua ${e.properties ? list(e.properties) : groups(e.groups)} giảm ${pct(e.rate)}`;
    case 'event_override':
      return `Thẻ ${cardName(e.card)} lấy ${pct(e.percent)} tiền mặt (người khác ${pct(D.cards[e.card].effect.percent)})`;
    case 'tax_override':
      return e.amount === 0 ? `Miễn ${tileName(e.tax)}` : `${tileName(e.tax)} trả ${money(e.amount)}`;
    case 'bailout':
      return `1 lần mỗi ván: khi sắp phá sản (đã bán hết nhà, thế chấp hết đất mà vẫn thiếu), ngân hàng trả hộ phần thiếu nếu không quá ${
        e.scaleWithBoard ? boardCash(e.maxAmount) : money(e.maxAmount)
      }`;
    case 'ignore_go_to_jail_tile':
      return 'Dừng ô CSGT thổi còi không bị vào Bãi giữ xe';
    case 'immune_events':
      return `Miễn thẻ ${(e.cards as string[]).map((id) => `"${cardName(id)}"`).join(', ')}`;
    case 'landing_fee':
      return `Dừng ở ${list(e.properties)} trả thêm ${money(e.amount)} phí phát thải (vào Quỹ)`;
    case 'rent_discount':
      return `Giảm ${pct(e.rate)} một lần trả tiền thuê`;
    case 'adjust_roll':
      return `Mỗi vòng 1 lần cộng hoặc trừ ${e.delta} bước sau khi tung${e.maxUses ? `, tối đa ${e.maxUses} lần/ván` : ''}`;
    case 'reroll':
      return 'Tung lại xúc xắc, dùng kết quả mới';
    case 'rent_bonus_from_bank':
      return `Nhận thêm ${pct(e.rate)} tiền thuê thu được (tối thiểu ${money(e.min)}) từ ngân hàng`;
    case 'card_payment_multiplier':
      return `Mọi khoản phải trả từ thẻ x${String(e.value).replace('.', ',')}`;
    case 'block_rent':
      return 'Chọn 1 đối thủ, đất của họ không thu thuê trong 1 vòng';
    case 'commission_on_opponent_bank_purchase':
      return `Nhận ${money(e.amount)} mỗi khi đối thủ mua đất từ ngân hàng (kể cả đấu giá)`;
    case 'no_hotels':
      return 'Không được lên khách sạn';
    case 'rent_multiplier':
      return `1 nhóm màu tùy chọn, thuê x${e.multiplier} trong 1 vòng (mọi chủ đều hưởng)`;
    case 'draw_two_choose_one':
      return `Rút thẻ ${((e.decks as string[] | undefined) ?? ['chance', 'community']).map((d) => DECK_NAMES[d] ?? d).join(', ')}: rút 2 chọn 1`;
    case 'forbidden_properties':
      return `Không được sở hữu ${list(e.properties)}`;
    case 'cancel_event_for_self':
      return 'Hủy hiệu ứng của 1 thẻ Event đối với bản thân';
    case 'park_bonus':
      return `Dừng Văn Miếu nhận thêm ${money(e.amount)} (${money(e.amountWhenFundOff)} khi Quỹ tắt)`;
    case 'starting_cash':
      return `Bắt đầu ${boardCash(e.value)}`;
    case 'auto_salary_upgrade':
      return `Ra trường: từ lần thứ ${e.afterGoPasses} qua ${start}, lương tăng lên ${money(e.salary)}`;
    case 'free_jail_exit':
      return 'Ra Bãi giữ xe miễn phí';
    case 'travel':
      return `Thay cho tung xúc xắc: chọn một ô bất kỳ rồi đi thẳng tới đó (qua ${D.board[0].name} vẫn nhận lương); dừng ở ô nào xử lý như bình thường. Không dùng khi đang ở Bãi giữ xe`;
    case 'buyout':
      return `Mua đứt 1 ô lẻ của đối thủ (họ không giữ ô nào khác cùng nhóm, nhóm chưa có nhà, ô không thế chấp${
        e.completesGroup === false ? ', không được mua ô làm bạn đủ bộ màu' : ''
      }), trả chủ ${pct(e.premium)} giá đất`;
    case 'scholarship':
      return `Rút tối đa ${money(e.maxAmount)} từ Quỹ khuyến học; Quỹ trống hoặc tắt thì ngân hàng cấp ${money(e.fallbackAmount)}`;
    // ---- C13–C17
    case 'auction_discount':
      return `Thắng đấu giá chỉ phải trả ${pct(1 - (e.rate as number))} giá đã đặt`;
    case 'flash_sale':
      return `Mua ngay 1 ô chưa có chủ ở bất kỳ đâu trên bàn, giảm ${pct(e.rate)} giá, không cần đi tới${
        e.completesGroup === false ? ' (không được mua ô làm bạn đủ bộ màu)' : ''
      }`;
    case 'rent_bonus_groups':
      return `Tiền thuê ở ${groups(e.groups)} cao hơn ${pct(e.rate)}`;
    case 'raise_rent':
      return `Chọn 1 ô đất của mình: tiền thuê ô đó tăng thêm ${pct(e.rate)} mãi mãi (khi bạn còn giữ ô, không tính khi ô đã lên khách sạn), mỗi ô tối đa ${e.maxPerTile} lần`;
    case 'move_house':
      return 'Dời 1 nhà từ ô này sang ô khác của mình, miễn phí (ô nhận phải đang được phép xây, vẫn xây và bớt đều; không dời khách sạn)';
    case 'loan_shark':
      return `Đối thủ thiếu tiền trả nợ được vay nóng của bạn phần còn thiếu (tối đa ${money(e.maxAmount)}), trả lại ${pct(
        1 + (e.rate as number),
      )} khi qua ${D.board[0].name}`;
    case 'forced_loan':
      return `Ép một đối thủ tùy chọn vay ${money(e.amount)}: họ phải trả ${money(
        Math.ceil((e.amount as number) * (e.repayRate as number) - 1e-9),
      )} khi qua ${D.board[0].name}, không trả nổi thì phá sản về tay bạn`;
    case 'portal':
      return 'Chọn một đối thủ (trừ người ở Bãi giữ xe) để đổi chỗ, trước khi tung xúc xắc (thay cho lượt tung) hoặc sau khi tung. Bạn xử lý ô mới trước, rồi đối thủ xử lý ô cũ của bạn như vừa dừng ở đó: trả tiền thuê, rút thẻ, được mua ô trống…; không ai nhận lương. Không dùng khi đang ở Bãi giữ xe';
    // ---- C09–C12
    case 'gamble_payment':
      return `Khi mua đất của ngân hàng hoặc nộp thuế, phạt, tiền thẻ từ ${money(e.minAmount ?? 0)}: được chơi tài xỉu — thắng trả bớt ${pct(e.winRate)}, thua trả thêm ${pct(e.loseRate)}, ra bão ${e.jackpotRate >= 1 ? 'khỏi trả' : `trả bớt ${pct(e.jackpotRate)}`}`;
    case 'host_sicbo':
      return `Bạn làm nhà cái tài xỉu: mọi đối thủ cùng lúc đặt Tài hoặc Xỉu, ${
        e.pot !== undefined
          ? `tổng tiền cược ${money(e.pot)} chia đều (làm tròn lên hàng chục)${perOpponent((n) => money(sicboStake(e, n)))}`
          : `mỗi người ${money(e.stake)}`
      }; người thắng nhận ${pct(1 - (e.commission ?? 0))} tiền cược, ra bão nhà cái ăn hết`;
    case 'build_discount':
      return `Xây nhà, khách sạn rẻ hơn ${pct(e.rate)}`;
    case 'free_build':
      return `Xây 1 nhà miễn phí${
        e.anyTile ? `; được xây "nhà chui" (1 nhà) lên ô chưa đủ bộ màu, tối đa ${e.anyTileMax ?? 1} căn cùng lúc` : ''
      }`;
    case 'dividend':
      return `Mỗi lần qua ${D.board[0].name} nhận cổ tức ${pct(e.rate)} giá đất đang giữ (trừ đất thế chấp)`;
    case 'buy_mortgaged':
      return `Mua 1 ô đối thủ đang thế chấp với ${pct(e.priceRate)} giá đất, không cần chờ họ hết hạn chuộc. Đất về tay bạn đã chuộc, chủ cũ nhận phần còn lại sau khi trả nợ ngân hàng`;
    case 'go_donation':
      return `Mỗi lần qua ${D.board[0].name} góp ${money(e.amount)} vào Quỹ khuyến học`;
    // ---- C18–C20
    case 'opponent_go_donation':
      return `Donate: mỗi lần đối thủ qua ${D.board[0].name}, họ donate cho bạn ${money(e.amount)}`;
    case 'stream_fundraiser':
      return `${e.opening ? `Người xem tặng ngay ${money(e.opening)}. ` : ''}Đến lượt kế của bạn, mọi khoản đối thủ phải nộp cho ngân hàng hoặc Quỹ (thuế, phí, tiền phạt, tiền thẻ) chuyển vào túi bạn${
        e.rentShare ? `, và mỗi lần đối thủ trả tiền thuê thì người xem tặng bạn thêm ${pct(e.rentShare)} số đó` : ''
      }`;
    // ---- C19, C31–C35
    case 'idle_tax':
      return `Thuế đất bỏ hoang: nhóm màu đã bán hết mà chưa ai đủ bộ thì mọi ô trong nhóm bị đánh thuế, kể cả ô của bạn. Mỗi lần chủ ô qua ${start}, ô thêm 1 dấu đỏ (tối đa ${e.maxStamps}) và chủ nộp ${pct(e.rate)} giá đất cho mỗi dấu, không bao giờ quá tiền lương vừa nhận. Bạn được trích ${pct(e.share)} tiền thuế của đối thủ. Có người đủ bộ thì dấu mất hết. Thuế này thay cho Thuế đầu cơ của Sốt đất`;
    case 'foreclose':
      return `Đem đấu giá 1 ô đủ dấu đỏ của đối thủ (chủ ô chưa xây nhà trong nhóm), giá khởi điểm ${pct(e.floorRate)} giá đất. Chủ ô nhận tiền bán (ô đang thế chấp thì ngân hàng trừ nợ trước) nhưng không được đặt giá; không ai mua thì ô ở lại với chủ`;
    case 'parade':
      return `Tung ${(e.dice as number | undefined) ?? 1} xúc xắc: đoàn bão chạy từ ô bạn đứng, cuốn theo mọi đối thủ trên đường tới chỗ dừng (không quá ${start}); bạn đứng yên. Mỗi người bị cuốn bạn nhận ${money(e.perHead)}. Dừng ở đất của bạn thì họ trả tiền thuê, ô khác thì không mất gì. Ai đang đứng trên đất nhà mình hoặc ở Bãi giữ xe thì không bị cuốn`;
    case 'bad_luck':
      return `Vía xui: mỗi lần phải trả tiền thuê, thuế, phạt, tiền thẻ từ ${money(e.minAmount)} trở lên hoặc bị bắt vào Bãi giữ xe thì được 1 vía, giữ tối đa ${e.max}`;
    case 'burn_luck':
      return `Đốt hết vía xui: mỗi vía nhận ${money(e.cash)} và tiền thuê đất của bạn tăng ${pct(e.rentRate)} đến lượt kế (trừ khách sạn)`;
    case 'tea_stall':
      return `Quán trà đá mở sẵn ở ${tileName(e.startTile)}: đối thủ dừng trong ${e.reach} ô quanh quán thì ngân hàng trả bạn ${money(e.pay)}, khách được ${money(e.treat)}; mỗi vòng tối đa ${e.maxGuests} khách. Mỗi lượt không dọn hàng thêm 1 ghế nhựa (tối đa ${e.maxChairs}), mỗi ghế thêm ${money(e.perChair)} một khách. ${charName(e.clearedBy)} dừng đúng ô có quán thì quán mất hết ghế và nghỉ bán tới lượt kế của bạn`;
    case 'move_stall':
      return 'Dọn quán trà đá sang ô bất kỳ, ghế nhựa đếm lại từ đầu';
    case 'stall_fee':
      return `Phí gian hàng: mỗi ô bán được ở phiên chợ, ngân hàng trả bạn ${money(e.amount)}`;
    case 'market':
      return 'Mọi người có đất lẻ (chưa đủ bộ, chưa xây nhà trong nhóm), kể cả bạn, phải bán 1 ô cho chợ theo giá niêm yết (ô đang thế chấp thì ngân hàng trừ nợ trước); người kế tiếp chọn ô nào. Sau đó mọi người lần lượt mua 1 ô ở chợ (không phải ô bên mình vừa bán), ai vừa bán ô đắt nhất mua trước. Ô không ai mua về ngân hàng';
    case 'vehicle':
      return `Lên đời xe: ${(e.stages as { fromRound: number; rentRate?: number }[])
        .map((v, i) => `${vehicleName(i)} ${VEHICLE_ICON[i]} từ vòng ${v.fromRound} (${vehicleDice(i)}${v.rentRate ? `, chỉ trả ${pct(v.rentRate)} tiền thuê` : ''})`)
        .join('; ')}. Đang ở Bãi giữ xe thì vẫn tung 2`;
    case 'gear_down':
      return 'Trước khi tung: lần tung này đi bằng một chiếc xe đời cũ hơn (tiền thuê vẫn trả đủ). Tung đôi được tung tiếp thì lại đi xe tốt nhất';
    case 'rewind':
      return 'Cuối lượt của bạn, hoặc ngay khi dừng ở ô phải trả tiền thuê hay nộp thuế (trước khi trả): quay ngược cả lượt — về lại ô đầu lượt, tiền trao tay trong lượt đó hoàn lại như cũ, rồi tung lại. Không dùng được nếu trong lượt đã mua, xây, bán, thế chấp, rút thẻ, giao dịch, dùng kỹ năng khác, hoặc đang ở Bãi giữ xe hay bắt đầu lượt từ đó';
    case 'revive':
      return 'Xuân Thu Thiền (1 lần mỗi ván): khi bán hết vẫn không trả nổi nợ, thời gian quay ngược — món nợ biến mất, bạn về lại ô đầu lượt gần nhất với số tiền lúc đó';
    case 'collect_contribution':
      return e.totalToSelf !== undefined
        ? `Các đối thủ góp tổng ${money(e.totalToSelf)} cho bạn và ${money(e.totalToFund)} vào Quỹ khuyến học (chia đều, làm tròn lên)${perOpponent(
            (n) => {
              const s = contributionShares(e, n);
              return `${money(s.toSelf)} + ${money(s.toFund)}`;
            },
          )}`
        : `Mỗi đối thủ góp ${money(e.toSelf)} cho bạn và ${money(e.toFund)} vào Quỹ khuyến học`;
    case 'build_fee':
      return `Phí xây dựng: mỗi lần đối thủ xây nhà, khách sạn hoặc công trình, họ nộp cho bạn ${money(e.amount)}`;
    case 'close_tile':
      return `Chọn 1 ô của đối thủ: chủ nộp phạt cho bạn ${money(e.fine)}, thêm ${money(e.perLevel)} mỗi nhà hoặc cấp công trình, và ô đó không thu được tiền thuê đến lượt kế của bạn`;
    case 'pk_live':
      return `Thách một đối thủ, hai bên cùng tung 2 xúc xắc. Người xem tặng bạn ${money(e.giftPerPoint)} mỗi điểm bạn tung được. Bạn cao điểm hơn hoặc hòa thì đối thủ nộp ${money(e.stake)}, thua thì không mất gì`;
    case 'stroll':
      return `Thay cho tung xúc xắc: đi xích lô tới một ô tự chọn trong ${e.maxSteps} ô phía trước, tiền xe ${money(e.farePerStep)} mỗi ô (qua ${start} vẫn nhận lương). Không dùng khi đang ở Bãi giữ xe`;
    case 'debtor_rent':
      return `Ai đang nợ bạn thì trả tiền thuê cho bạn cao hơn ${pct(e.rate)}`;
    // ---- C21–C30
    case 'jail_bounty':
      return `Mỗi khi đối thủ vào Bãi giữ xe, họ nộp cho bạn ${money(e.amount)}`;
    case 'jail_choice':
      return 'Người nhà: mỗi lần sắp vào Bãi giữ xe, được chọn Miễn (đứng yên tại chỗ, không mất tiền) hoặc Vào';
    case 'arrest':
      return 'Bắt một đối thủ vào Bãi giữ xe';
    case 'salary_growth':
      return `Thâm niên: sau mỗi lần qua ${start}, lương tăng thêm ${money(e.step)}`;
    case 'tour':
      return `Thay cho tung xúc xắc: đi thẳng về ${start} lĩnh lương, mỗi đối thủ đứng trên đường về mua vé tour ${money(e.ticket)}. Không dùng khi đang ở Bãi giữ xe`;
    case 'rent_discount_kinds':
      return `Điện nước đầy đủ: tiền thuê phải trả ở ${kindNames(e.kinds)} giảm ${pct(e.rate)}`;
    case 'overtime':
      return 'Đi hai lần trong một lượt: tung và đi thêm một lần trước khi tung lượt chính. Ô dừng giữa chừng không mất gì (bỏ qua tiền thuê, thuế, rút thẻ, CSGT) mà vẫn mua được đất trống và nhận được Quỹ ở Văn Miếu. Không dùng khi đang ở Bãi giữ xe';
    case 'jail_rent_bonus':
      return `Trong lúc bạn ở Bãi giữ xe, mọi ô của bạn thu tiền thuê cao hơn ${pct(e.rate)}`;
    case 'jail_wage':
      return `Mỗi lượt bạn kết thúc ở Bãi giữ xe, nhận lương ${money(e.amount)}`;
    case 'self_jail':
      return 'Thay cho tung xúc xắc: tự vào Bãi giữ xe để hưởng nội tại';
    case 'tile_works':
      return `Xây được ở ${e.kinds ? 'ô giao thông của mình' : list(e.properties)}: ${(e.levels as string[])
        .map((name, i) => {
          const cost = money(e.costs[i]);
          return `${name} (${cost}, tiền thuê ${e.bonus ? `thêm ${money(e.bonus[i])}` : `${e.multipliers[i]} × tổng xúc xắc`})`;
        })
        .join(', ')}`;
    case 'power_pair':
      return `${t.pair.name} (nội tại ẩn, đang bật): ${t.pair.body(list(e.properties), e.multiplier)}`;
    case 'forced_purchase':
      return `Trong lượt của mình, ép mua lại ${list(e.properties)} từ đối thủ với ${pct(e.premium)} giá gốc`;
    case 'solar_panel':
      return `Chọn 1 ô đã có chủ: từ giờ đến cuối ván, bạn hưởng ${pct(e.rate)} mỗi lần ô đó thu tiền thuê. Ô của đối thủ thì trích từ tiền thuê của họ, ô của mình thì ngân hàng trả thêm. Mỗi ô 1 tấm`;
    case 'flood':
      return `Chọn 1 cạnh bàn cờ cho ngập trong ${e.turns} lượt của bạn: tiền thuê trên cạnh đó giảm ${pct(e.rate)}${
        e.ownBonus ? `, riêng đất của bạn tăng ${pct(e.ownBonus)}` : ''
      }`;
    case 'show_fee':
      return `Cát-xê: mỗi khi đối thủ rút thẻ, ngân hàng trả bạn ${money(e.amount)}`;
    case 'promote':
      return 'Chờ sẵn đến khi dùng được: đối thủ sắp trả tiền thuê cho người khác thì bị kéo sang ô đắt nhất của bạn mà vẫn rẻ hơn, và trả cho bạn. Khi chỉ còn một phe đối thủ: họ dừng ở ô của bạn thì bị đưa lên ô đắt hơn kế tiếp của bạn';
    case 'sail':
      return `Thay cho tung xúc xắc: đi thẳng tới một ô giao thông bất kỳ (qua ${start} vẫn nhận lương). Không dùng khi đang ở Bãi giữ xe`;
    case 'doubles_royalty':
      return `Tiền bản quyền: mỗi khi có người tung đôi (kể cả bạn), ngân hàng trả bạn ${money(e.amount)}`;
    case 'concert':
      return `Mở concert ở 1 ô của bạn đến lượt kế: đối thủ đi bộ qua hoặc tới đó mua vé bằng ${pct(e.rate)} tiền thuê ô đó (ít nhất ${money(e.minTicket)})`;
    case 'airport_shuttle':
      return `Khi bạn giữ ${tileName(e.property)}: đối thủ dừng ở ô sát bên được đưa ngay về đó (trừ ô đã có nhà)`;
    case 'rent_bonus_properties':
      return `Tiền thuê ở ${list(e.properties)} cao hơn ${pct(e.rate)}`;
    case 'third_die':
      return 'Sau khi tung, tung thêm 1 xúc xắc và cộng vào số bước';
    default:
      return e.type;
  }
}

/** "Điện lực, Nước sạch": the tiles of these kinds. */
const kindNames = (kinds: string[]) =>
  Object.keys(D.ownables)
    .filter((id) => kinds.includes(D.ownables[id].kind))
    .map(tileName)
    .join(', ');

/** "Đội Rồng" — team names wrap around after the fourth. */
export function teamName(team: number): string {
  const names = t.teams.names;
  return names[team % names.length] + (team >= names.length ? ` ${Math.floor(team / names.length) + 1}` : '');
}

/** " — bàn 8 người: mỗi đối thủ 80 tỷ" for skills split among the opponents. */
function perOpponent(each: (opponents: number) => string): string {
  const n = tablePlayers();
  const opp = tableOpponents();
  if (n < 2) return '';
  return opp === n - 1 ? ` — bàn ${n} người: mỗi đối thủ ${each(opp)}` : ` — ${opp} đối thủ (đội khác): mỗi người ${each(opp)}`;
}

/** Salary on the current board; " trên bàn này" where the 40-tile board pays another figure. */
function boardSalary(value: number): string {
  const v = salaryOnBoard(D, value);
  return v === salaryOnBoard(dataFor('standard'), value) ? money(v) : `${money(v)} trên bàn này`;
}

/** Starting cash on the current board; " trên bàn này" where the 40-tile board starts with another figure. */
function boardCash(value: number): string {
  const v = cashOnBoard(D, value);
  return v === cashOnBoard(dataFor('standard'), value) ? money(v) : `${money(v)} trên bàn này`;
}

/** "Bàn 56 ô: lương ×1,2, tiền khởi đầu ×1,3 so với bàn 40 ô" — what this board changes. */
export function boardNote(): string | null {
  const parts: string[] = [];
  const fmt = (x: number) => String(x).replace('.', ',');
  if ((D.economy.goSalaryMultiplier ?? 1) !== 1) parts.push(`lương ×${fmt(D.economy.goSalaryMultiplier!)}`);
  if ((D.economy.startingCashMultiplier ?? 1) !== 1) parts.push(`tiền khởi đầu ×${fmt(D.economy.startingCashMultiplier!)}`);
  return parts.length ? `Bàn ${D.board.length} ô: ${parts.join(', ')} so với bàn 40 ô (đã tính trong các con số dưới đây)` : null;
}

const DECK_NAMES: Record<string, string> = { chance: 'Cơ hội', community: 'Cộng đồng', event: 'Hanoi Event' };

/** A character's text at a table of `players` (defaults to the current table); `awake`: the hidden passive works and is no secret any more. */
export function describeCharacter(id: string, players?: number, awake = false) {
  const c = charOf(id, players);
  // The note is about the rules. Starting cash is tuned for nearly every table and has its own line.
  const rules = (o: { passives?: unknown; drawbacks?: unknown; skill?: unknown; extraSkill?: unknown }) => !!(o.passives || o.drawbacks || o.skill || o.extraSkill);
  const sizes = (D.characters[id].byTableSize ?? []).filter(rules).flatMap((o) => o.players);
  const own = modeOverrides(D.characters[id], players ?? tablePlayers(), tableKind()).filter(rules);
  const modeName = [
    own.some((m) => m.teams) ? 'Đội' : null,
    own.some((m) => m.dual) ? 'Song nhân vật' : null,
  ].filter(Boolean).join(' + ');
  const notes = [
    players !== undefined && (sizes.includes(players) || own.some((m) => m.players)) ? `bàn ${players} người` : null,
    modeName ? `chế độ ${modeName}` : null,
  ].filter(Boolean);
  // A trait switched off at this table (0% off, 0 commission) is not worth a line.
  const working = c.passives.filter(
    (e) => !(e.type === 'build_discount' && e.rate === 0) && !(e.type === 'commission_on_opponent_bank_purchase' && e.amount === 0),
  );
  return {
    name: c.name,
    /** Present when this table size / mode uses its own numbers. */
    tableNote: notes.length ? `Chỉ số riêng cho ${notes.join(', ')}` : null,
    passives: working.length ? working.map((e) => describeTrait(e, awake)) : ['Không'],
    drawbacks: c.drawbacks.length ? c.drawbacks.map((e) => describeTrait(e)) : ['Không'],
    skill: skillSaid(c.skill),
    extraSkill: c.extraSkill ? skillSaid(c.extraSkill) : null,
  };
}

const skillSaid = (skill: Effect & { name: string }) => `${skill.name}: ${describeTrait(skill)} (${skillRecharge(skill)})`;

/** "dùng lại sau 3 lượt" / "1 lần mỗi ván" from characters.json. */
export function skillRecharge(skill: Effect): string {
  const rounds = skill.recharge === false ? 0 : ((skill.cooldownRounds as number | undefined) ?? D.characterRules.skillCooldownRounds);
  return rounds > 0 ? `dùng lại sau ${rounds} lượt` : '1 lần mỗi ván';
}

// ---------------------------------------------------------------- event log

export type NameOf = (playerId: string) => string;

export interface Who {
  name: NameOf;
}

const to = (target: unknown, name: NameOf): string => {
  const x = target as { kind: string; id?: string };
  if (x?.kind === 'player') return name(x.id!);
  if (x?.kind === 'fund') return 'Quỹ khuyến học';
  return 'ngân hàng';
};

const reasonText = (r: unknown): string => {
  const s = String(r);
  if (D.cards[s]) return ` (${cardName(s)})`;
  if (s === 'TAX1' || s === 'TAX2') return ` (${tileName(s)})`;
  if (t.reasons[s]) return ` (${t.reasons[s]})`;
  if (D.ownables[s]) return ` (thuê ${tileName(s)})`;
  return '';
};

/** One use of a skill, for the banner. `n` names a player: "bạn" for the one reading. */
interface SkillSay {
  e: GameEvent;
  events: GameEvent[];
  n: (id: unknown) => string;
  /** Whose tile it is about. */
  owner?: string | null;
}
const placeOf = (e: GameEvent) => (e.propertyId ? tileName(String(e.propertyId)) : (D.board[e.position as number]?.name ?? ''));
const sum = (e: GameEvent) => money(e.amount as number);
/** Who paid the user of the skill for `reason` in this update, and how much. */
const paid = ({ e, events }: SkillSay, reason: string) =>
  events
    .filter((x) => x.type === 'payment' && x.reason === reason && (x.to as { id?: string }).id === e.player)
    .map((x) => ({ from: x.from as string, amount: x.amount as number }));
const payers = (x: SkillSay, reason: string) =>
  paid(x, reason).map((p) => `${x.n(p.from)} ${money(p.amount)}`).join(', ');

/** What the banner on the board says when a skill is used: a new skill is one line here. */
export const SKILL_SAYS: Record<string, (x: SkillSay) => string> = {
  block_rent: ({ e, n }) => `${n(e.player)} bóc phốt ${n(e.target)}: đất của ${n(e.target)} không thu được tiền thuê`,
  rent_multiplier: ({ e, n }) => `${n(e.player)} tung tin quy hoạch nhóm ${groupName(String(e.group))}: tiền thuê tăng`,
  rent_discount: ({ e, events, n }) => {
    const landlord = (events.find((x) => x.type === 'payment' && x.kind === 'rent' && x.from === e.player)?.to as { id?: string } | undefined)?.id;
    return `${n(e.player)} ăn vạ: trả ${landlord ? `${n(landlord)} ` : ''}${money(e.to as number)} thay vì ${money(e.from as number)}`;
  },
  cancel_event_for_self: ({ e, n }) => `${n(e.player)} giải hạn: không chịu thẻ "${cardName(String(e.cardId))}"`,
  foreclose: ({ e, n }) => `${n(e.player)} cưỡng chế ${placeOf(e)} của ${n(e.target)}: đấu giá từ ${sum(e)}`,
  market: ({ e, n }) => `${n(e.player)} mở phiên chợ: ai có đất lẻ phải bán một ô`,
  parade: ({ e, events, n }) => {
    const swept = e.swept as string[];
    const got = events.find((x) => x.type === 'gain' && x.reason === 'parade')?.amount as number | undefined;
    return swept.length
      ? `${n(e.player)} đi bão, cuốn ${swept.map(n).join(', ')} tới ${placeOf(e)}${got ? `, nhận ${money(got)}` : ''}`
      : `${n(e.player)} đi bão tới ${placeOf(e)} mà không cuốn được ai`;
  },
  burn_luck: ({ e, n }) => `${n(e.player)} đốt ${e.luck} vía xui, nhận ${sum(e)}, tiền thuê tăng tới lượt kế`,
  move_stall: ({ e, n }) => `${n(e.player)} dọn quán trà đá tới ${placeOf(e)}`,
  gear_down: ({ e, n }) => `${n(e.player)} về số, lần tung này đi ${vehicleName(e.stage as number).toLowerCase()}`,
  forced_loan: ({ e, events, n }) => {
    const owed = events.find((x) => x.type === 'loan' && x.player === e.target)?.owed as number | undefined;
    return `${n(e.player)} ép ${n(e.target)} vay ${sum(e)}${owed ? `, trả ${money(owed)} khi qua ${D.board[0].name}` : ''}`;
  },
  collect_contribution: (x) => `${x.n(x.e.player)} họp tổ dân phố, thu tiền: ${payers(x, 'contribution') || 'mỗi đối thủ một phần'}`,
  tour: (x) => `${x.n(x.e.player)} dẫn tour về ${D.board[0].name}${x.e.guests ? `, bán vé: ${payers(x, 'tour') || `${x.e.guests} khách`}` : ', không có khách nào'}`,
  travel: ({ e, n }) => `${n(e.player)} đi du lịch tới ${placeOf(e)}`,
  sail: ({ e, n }) => `${n(e.player)} ra khơi tới ${placeOf(e)}`,
  stroll: ({ e, n }) => `${n(e.player)} đi xích lô tới ${placeOf(e)}`,
  overtime: ({ e, n }) => `${n(e.player)} tăng ca: lượt này đi hai lần`,
  stream_fundraiser: ({ e, n }) => `Thuế, phí, tiền phạt của đối thủ chảy vào túi ${n(e.player)}`,
  solar_panel: ({ e, n, owner }) => `${n(e.player)} lắp điện mặt trời ở ${placeOf(e)}${owner && owner !== e.player ? ` của ${n(owner)}` : ''}`,
  flood: ({ e, n }) => `${n(e.player)} dâng nước, ${sideName(e.side)} ngập lụt`,
  promote: ({ e, n }) => `${n(e.player)} chờ kéo một đối thủ sang đất của mình`,
  concert: ({ e, n }) => `${n(e.player)} mở concert ở ${placeOf(e)}: đối thủ đi qua mua vé ${sum(e)}`,
  raise_rent: ({ e, n }) => `${n(e.player)} tăng giá phòng ở ${placeOf(e)} (lần ${e.raises})`,
  move_house: ({ e, n }) => `${n(e.player)} dời 1 nhà từ ${tileName(String(e.from))} sang ${placeOf(e)}`,
  portal: ({ e, n }) => `${n(e.player)} đổi chỗ với ${n(e.target)}`,
  scholarship: ({ e, n }) => `${n(e.player)} săn được học bổng ${sum(e)}`,
  rewind: ({ e, n }) => `${n(e.player)} quay ngược cả lượt, tung lại từ đầu`,
  pk_live: ({ e, events, n }) => {
    const pk = events.find((x) => x.type === 'pkRolled' && x.player === e.player);
    if (!pk) return `${n(e.player)} PK với ${n(e.target)}`;
    return `${n(e.player)} PK với ${n(e.target)}: ${pk.won ? `${n(e.target)} thua, nộp ${money(pk.stake as number)}` : `${n(e.target)} thắng, không mất gì`}. Người xem tặng ${n(e.player)} ${money(pk.gift as number)}`;
  },
  close_tile: ({ e, n }) => `${n(e.player)} lập biên bản ${placeOf(e)}: ${n(e.target)} nộp ${sum(e)}, ô này không thu được tiền thuê`,
  /** A skill without a line of its own. */
  other: ({ e, n }) => `${n(e.player)} dùng kỹ năng${e.target ? ` với ${n(e.target)}` : ''}${placeOf(e) ? ` ở ${placeOf(e)}` : ''}`,
};

export const sicboName = (x: unknown): string => (x === 'tai' ? 'Tài' : x === 'xiu' ? 'Xỉu' : x === 'bao' ? 'Bão' : String(x));

/** One log line per event, or null for events not worth showing. */
export function formatEvent(e: GameEvent, who: Who): string | null {
  const name = who.name;
  const p = e.player ? name(e.player as string) : '';
  switch (e.type) {
    case 'turnStarted':
      return `— ${p} bắt đầu lượt${e.inJail ? ' (đang ở Bãi giữ xe)' : ''}`;
    case 'diceRolled': {
      // Tung lại keeps the third die that was thrown before (Bay nhanh).
      const dice = [...(e.dice as number[]), ...(e.extra === undefined ? [] : [e.extra as number])].join(' + ') + (e.dropped === undefined ? '' : ` ${t.diceDropped(e.dropped as number)}`);
      if (e.purpose === 'reroll') return `${p} tung lại: ${dice}`;
      if (e.purpose === 'overtime') return `${p} tung lượt tăng ca: ${dice}`;
      // Bay nhanh already says it (skillUsed).
      if (e.purpose === 'thirdDie') return null;
      if (e.purpose === 'utilityRent') return `${p} tung xúc xắc tính tiền điện nước: ${dice}`;
      if (typeof e.purpose === 'string' && D.cards[e.purpose]) return `${p} tung 1 xúc xắc: ${dice}`;
      return `${p} tung ${dice}`;
    }
    case 'stepAdjusted':
      return `${p} chỉnh ${(e.delta as number) > 0 ? '+' : ''}${e.delta} bước`;
    case 'tripleDoubles':
      return `${p} tung đôi 3 lần liên tiếp!`;
    case 'moved':
      if (e.parade) return `${p} bị đoàn bão cuốn tới ${D.board[e.to as number]?.name ?? ''}`;
      return e.rewind ? `${p} quay ngược thời gian về ${D.board[e.to as number]?.name ?? ''}` : null;
    case 'revived':
      return `Xuân Thu Thiền: ${p} quay ngược thời gian, món nợ ${money(e.amount as number)} biến mất`;
    case 'landed':
      return `${p} dừng ở ${D.board[e.position as number].name}`;
    case 'salary':
      return `${p} qua ${D.board[0].name}, nhận lương ${money(e.amount as number)}`;
    case 'purchased':
      if (e.flash) return null; // Flash sale already says it (skillUsed)
      return `${p} mua ${tileName(e.propertyId as string)} giá ${money(e.price as number)}`;
    case 'purchaseDeclined':
      return `${p} không mua ${tileName(e.propertyId as string)}`;
    case 'auctionStarted':
      return `Đấu giá ${tileName(e.propertyId as string)}${e.startBid ? `, khởi điểm ${money(e.startBid as number)}` : ''}`;
    case 'bid':
      return `${p} trả ${money(e.amount as number)}`;
    case 'auctionEnded':
      return e.winner
        ? `${name(e.winner as string)} thắng đấu giá ${tileName(e.propertyId as string)} giá ${money(e.price as number)}${
            e.bid !== undefined ? ` (đặt ${money(e.bid as number)}, săn sale)` : ''
          }${e.seller ? `, ${name(e.seller as string)} nhận ${money(e.toSeller as number)}${(e.toSeller as number) < (e.price as number) ? ' (ngân hàng thu nợ phần còn lại)' : ''}` : ''}`
        : `Không ai mua ${tileName(e.propertyId as string)}`;
    case 'landRush':
      return `🔥 Sốt đất: từ vòng ${e.round} tiền thuê đất đủ bộ ×${e.factor}`;
    case 'rentDue':
      return null;
    case 'rentWaived':
      return e.why === 'mortgaged'
        ? `${tileName(e.propertyId as string)} đang thế chấp — không thu thuê`
        : e.why === 'blocked'
          ? `${tileName(e.propertyId as string)} bị Bóc phốt — không thu thuê`
          : e.why === 'closed'
            ? `${tileName(e.propertyId as string)} đang bị đóng cửa — không thu thuê`
            : e.why === 'team'
            ? `${p} vào ${tileName(e.propertyId as string)} của đồng đội — miễn thuê`
            : null;
    case 'payment':
      return `${name(e.from as string)} trả ${to(e.to, name)} ${money(e.amount as number)}${reasonText(e.reason)}${e.stream ? ' — đang lên sóng gây quỹ' : ''}`;
    case 'paymentSkipped':
      return null;
    case 'gain':
      return `${p} nhận ${money(e.amount as number)}${reasonText(e.reason)}`;
    case 'rentBonus':
      return `${p} nhận thêm ${money(e.amount as number)} từ ngân hàng`;
    case 'commission':
      return `${p} nhận hoa hồng ${money(e.amount as number)}`;
    case 'fundCollected':
      return `${p} nhận toàn bộ Quỹ khuyến học: ${money(e.amount as number)}`;
    case 'fundDeposit':
      return `Ngân hàng góp ${money(e.amount as number)} vào Quỹ`;
    case 'cardDrawn':
      return `${p} rút thẻ "${cardName(e.cardId as string)}": ${describeCard(e.cardId as string)}`;
    case 'cardDrawing':
      return `${p} rút một thẻ ${t.board.deckNames[e.deck as 'chance']}…`;
    case 'cardKept':
      return `${p} giữ thẻ ${cardName(e.cardId as string)}`;
    case 'cardEffect':
      return null;
    case 'deckEmpty':
      return 'Bộ thẻ đã hết';
    case 'effectStarted':
      return null;
    case 'effectExpired':
      return null;
    case 'jailed':
      return `${p} vào Bãi giữ xe`;
    case 'leftJail':
      return `${p} ra Bãi giữ xe${e.how === 'doubles' ? ' nhờ tung đôi' : e.how === 'card' ? ' bằng Giấy tờ xe' : e.how === 'amnesty' ? ' nhờ đặc xá' : e.how === 'skill' ? ' (Xin nghỉ phép)' : ''}`;
    case 'stayedInJail':
      return `${p} chưa ra được Bãi giữ xe`;
    case 'goToJailIgnored':
      return e.choice ? `${p} là Cảnh sát, được miễn vào Bãi giữ xe` : `${p} được CSGT cho đi tiếp`;
    case 'built':
      if (e.works) return `${p} xây ${worksName(e.propertyId as string, e.level as number)} ở ${tileName(e.propertyId as string)}`;
      return `${p} ${e.free ? 'tự tay xây' : 'xây'} ${e.hotel ? 'khách sạn' : 'nhà'} ở ${tileName(e.propertyId as string)}${e.free ? ' (miễn phí)' : ''}`;
    case 'sicbo':
      return `${p} chơi tài xỉu (đặt ${sicboName(e.pick)}): ${(e.dice as number[]).join(' + ')} = ${e.total} → ${sicboName(e.result)} — ${
        e.outcome === 'win' ? 'thắng' : e.outcome === 'jackpot' ? 'nổ bão!' : 'thua'
      }, trả ${money(e.to as number)} thay vì ${money(e.from as number)}`;
    case 'pkRolled': {
      const [mine, theirs] = [e.mine as number[], e.theirs as number[]].map((d) => d.reduce((a, b) => a + b, 0));
      const target = name(e.target as string);
      return `${p} PK với ${target}: ${mine} – ${theirs}, ${e.won ? `${target} thua, nộp ${money(e.stake as number)}` : `${target} thắng, không mất gì`}`;
    }
    case 'sicboOpened':
      return `${name(e.host as string)} mở sòng tài xỉu: mỗi người cược ${money(e.stake as number)}`;
    case 'betPlaced':
      return `${p} đặt ${sicboName(e.pick)}${e.auto ? ' (hết giờ, chọn ngẫu nhiên)' : ''}`;
    case 'sicboRolled':
      return `Sòng của ${name(e.host as string)}: ${(e.dice as number[]).join(' + ')} = ${e.total} → ${sicboName(e.result)}${
        e.result === 'bao' ? ', nhà cái ăn hết' : ''
      }`;
    case 'forceBought':
      return `${p} ép mua lại ${tileName(e.propertyId as string)} của ${name(e.from as string)} giá ${money(e.price as number)}`;
    case 'shuttled':
      return `${p} dừng sát sân bay, được ${e.host ? `${name(e.host as string)} ` : ''}đưa về ${D.board[e.to as number]?.name ?? ''}`;
    case 'promoted':
      return `${name(e.host as string)} nâng đỡ ${p}: từ ${tileName(e.from as string)} sang ${tileName(e.propertyId as string)}`;
    case 'freeStop':
      return `${p} đang tăng ca, ghé qua không mất gì`;
    case 'buildingSold':
      return `${p} bán công trình ở ${tileName(e.propertyId as string)}, nhận ${money(e.refund as number)}`;
    case 'mortgaged':
      return `${p} thế chấp ${tileName(e.propertyId as string)}, nhận ${money(e.amount as number)}`;
    case 'mortgageBought':
      if (e.skill) return `Ngân hàng thu nợ ${money(e.toBank as number)}, ${name(e.from as string)} nhận ${money(e.toOwner as number)}`;
      return `${p} mua ô thế chấp ${tileName(e.propertyId as string)} của ${name(e.from as string)} giá ${money(e.price as number)} (ngân hàng thu nợ ${money(e.toBank as number)}, ${name(e.from as string)} nhận ${money(e.toOwner as number)})`;
    case 'unmortgaged':
      return `${p} chuộc ${tileName(e.propertyId as string)} (${money(e.amount as number)})`;
    case 'tradeProposed':
      return `${name((e.trade as { from: string }).from)} đề nghị giao dịch với ${name((e.trade as { to: string }).to)}`;
    case 'tradeAccepted':
      return 'Giao dịch thành công';
    case 'tradeCountered':
      return `${p} trả giá đề nghị của ${name(e.to as string)}`;
    case 'tradeRejected':
      return `${p} từ chối giao dịch${e.reason === 'price' ? ' (chê giá)' : e.reason === 'away' ? ' (đang vắng)' : ''}`;
    case 'groupCompleted':
      return `${p} đủ bộ ${groupName(e.group as string)}`;
    case 'tradeCancelled':
      return 'Giao dịch đã hủy';
    case 'debt':
      return `${p} thiếu tiền: cần ${money(e.amount as number)}`;
    case 'loan':
      return e.forced
        ? `${name(e.lender as string)} giải ngân cho ${p} ${money(e.amount as number)} — trả ${money(e.owed as number)} khi qua ${D.board[0].name}`
        : `${p} vay nóng ${name(e.lender as string)} ${money(e.amount as number)} — trả ${money(e.owed as number)} khi qua ${D.board[0].name}`;
    case 'cardImmune':
      return `${p} được miễn thẻ "${cardName(e.cardId as string)}"`;
    case 'surrendered':
      return e.heir ? `${p} đầu hàng, rời ván — đất về tay đồng đội ${name(e.heir as string)}` : `${p} đầu hàng, rời ván`;
    case 'teamSurrenderProposed':
      return `${p} đề nghị cả đội đầu hàng`;
    case 'teamSurrenderAgreed':
      return `${p} đồng ý cả đội đầu hàng`;
    case 'teamSurrenderDeclined':
      return `${p} không đồng ý đầu hàng — đội chơi tiếp`;
    case 'teamSurrendered':
      return `${teamName(e.team as number)} đầu hàng, rời ván`;
    case 'bankrupt':
      return `${p} phá sản!`;
    case 'skillUsed':
      if (e.skill === 'travel' && typeof e.position === 'number') return `${p} đi Du lịch tới ${D.board[e.position]?.name ?? ''}`;
      if (e.skill === 'flash_sale') return `${p} Flash sale: mua ${tileName(e.propertyId as string)} giá ${money(e.amount as number)}`;
      if (e.skill === 'raise_rent') return `${p} tăng giá phòng ở ${tileName(e.propertyId as string)} (lần ${e.raises})`;
      if (e.skill === 'move_house') return `${p} dời 1 nhà từ ${tileName(e.from as string)} sang ${tileName(e.propertyId as string)}`;
      if (e.skill === 'portal') return `${p} mở cổng, đổi chỗ với ${name(e.target as string)}`;
      // Its own line follows: the loan, the house, the dice.
      if (e.skill === 'forced_loan' || e.skill === 'free_build' || e.skill === 'pk_live') return null;
      if (e.skill === 'stroll') return `${p} đi xích lô tới ${D.board[e.position as number]?.name ?? ''}`;
      if (e.skill === 'close_tile') return `${p} lập biên bản ${tileName(e.propertyId as string)} của ${name(e.target as string)}, phạt ${money(e.amount as number)}`;
      if (e.skill === 'block_rent') return `${p} bóc phốt ${name(e.target as string)}: đất của ${name(e.target as string)} không thu được tiền thuê`;
      if (e.skill === 'rent_multiplier') return `${p} tung tin quy hoạch nhóm ${groupName(e.group as string)}`;
      if (e.skill === 'rent_discount') return `${p} ăn vạ: tiền thuê ${number(e.from as number)} còn ${money(e.to as number)}`;
      if (e.skill === 'cancel_event_for_self') return `${p} giải hạn, không chịu thẻ "${cardName(e.cardId as string)}"`;
      if (e.skill === 'foreclose') return `${p} cưỡng chế ${tileName(e.propertyId as string)} của ${name(e.target as string)}`;
      if (e.skill === 'market') return null; // the market says it (marketOpened)
      if (e.skill === 'parade') return `${p} đi bão, tung được ${e.die}: đoàn dừng ở ${D.board[e.position as number]?.name ?? ''}`;
      if (e.skill === 'burn_luck') return `${p} đốt ${e.luck} vía xui`;
      if (e.skill === 'move_stall') return `${p} dọn quán trà đá tới ${D.board[e.position as number]?.name ?? ''}`;
      if (e.skill === 'gear_down') return `${p} về số: lần tung này đi ${vehicleName(e.stage as number).toLowerCase()}`;
      if (e.skill === 'stream_fundraiser') return `${p} lên sóng gây quỹ: tiền thuế, phí, phạt của đối thủ chảy vào túi ${p}`;
      if (e.skill === 'arrest') return `${p} bắt ${name(e.target as string)} vào Bãi giữ xe`;
      if (e.skill === 'tour')
        return `${p} dẫn tour về ${D.board[0].name}: ${e.guests ? `${e.guests} khách, vé ${money(e.amount as number)}` : 'không có khách nào'}`;
      if (e.skill === 'overtime') return `${p} tăng ca: lượt này đi hai lần`;
      if (e.skill === 'self_jail') return `${p} tự thú, xin vào Bãi giữ xe`;
      if (e.skill === 'solar_panel') return `${p} lắp điện mặt trời ở ${tileName(e.propertyId as string)}`;
      if (e.skill === 'flood') return `${p} dâng nước, ${sideName(e.side)} ngập lụt`;
      if (e.skill === 'promote') return `${p} chờ nâng đỡ một đối thủ`;
      if (e.skill === 'sail') return `${p} ra khơi tới ${D.board[e.position as number]?.name ?? ''}`;
      if (e.skill === 'concert') return `${p} mở concert ở ${tileName(e.propertyId as string)}, vé ${money(e.amount as number)}`;
      if (e.skill === 'third_die') return `${p} bay nhanh: tung thêm được ${e.amount}`;
      if (e.skill === 'rewind') return `${p} dùng Nghịch chuyển quang âm: quay ngược cả lượt`;
      if (e.skill === 'buy_mortgaged')
        return `${p} Bắt đáy ${tileName(e.propertyId as string)} của ${name(e.from as string)} giá ${money(e.amount as number)}`;
      if (e.skill === 'buyout')
        return `${p} mua đứt ${tileName(e.propertyId as string)} của ${name(e.from as string)} giá ${money(e.amount as number)}`;
      if (e.skill === 'scholarship')
        return `${p} săn được học bổng ${money(e.amount as number)}${e.fromFund ? ' từ Quỹ khuyến học' : ' từ ngân hàng'}`;
      return `${p} dùng kỹ năng ${skillName(e.skill)}`.trim();
    case 'idleTaxed':
      return `🟥 ${p} thêm dấu đỏ ở ${(e.tiles as string[]).map(tileName).join(', ')}`;
    case 'badLuck':
      return `${p} dính thêm 1 vía xui (${e.luck}/${e.max})`;
    case 'vehicleUpgraded':
      return `${VEHICLE_ICON[e.stage as number]} ${p} lên ${vehicleName(e.stage as number).toLowerCase()}`;
    case 'stallCleared':
      return `${p} dẹp quán trà đá của ${name(e.host as string)}`;
    case 'marketOpened':
      return `🧺 ${name(e.host as string)} mở phiên chợ`;
    case 'marketPicked':
      return `${p} chọn ${tileName(e.propertyId as string)} của ${name(e.seller as string)} đem ra chợ${e.auto ? ' (hết giờ)' : ''}`;
    case 'marketSold':
      return `${p} bán ${tileName(e.propertyId as string)} cho chợ, nhận ${money(e.price as number)}${e.toBank ? ` (ngân hàng thu nợ ${money(e.toBank as number)})` : ''}`;
    case 'marketBought':
      return `${p} mua ${tileName(e.propertyId as string)} ở chợ giá ${money(e.price as number)}`;
    case 'marketPassed':
      return `${p} không mua gì ở chợ`;
    case 'marketClosed':
      return `Tan chợ${(e.unsold as string[]).length ? `: ${(e.unsold as string[]).map(tileName).join(', ')} về ngân hàng` : ''}`;
    case 'bailout':
      return `Bố ơi cứu con: ngân hàng trả hộ ${p} ${money(e.amount as number)}`;
    case 'skillTriggered':
      return `${p} ra trường, lương tăng lên ${money(e.amount as number)}`;
    case 'skillReady':
      return `${p} hồi kỹ năng ${skillName(e.skill)}`.trim();
    case 'decisionRequired':
      return null;
    case 'gameCreated':
      return 'Ván mới bắt đầu';
    case 'gameOver':
      return 'Kết thúc ván';
    default:
      return null;
  }
}

export const ENGINE_EVENT_TYPES_HANDLED = [
  'turnStarted', 'diceRolled', 'stepAdjusted', 'tripleDoubles', 'moved', 'landed', 'salary', 'purchased',
  'purchaseDeclined', 'auctionStarted', 'bid', 'auctionEnded', 'rentDue', 'rentWaived', 'payment',
  'paymentSkipped', 'gain', 'rentBonus', 'commission', 'fundCollected', 'fundDeposit', 'cardDrawn', 'cardKept',
  'cardEffect', 'cardDrawing', 'deckEmpty', 'effectStarted', 'effectExpired', 'jailed', 'leftJail', 'stayedInJail',
  'goToJailIgnored', 'built', 'buildingSold', 'mortgaged', 'unmortgaged', 'mortgageBought', 'tradeProposed', 'tradeCountered', 'tradeAccepted',
  'tradeRejected', 'tradeCancelled', 'debt', 'loan', 'cardImmune', 'bailout', 'revived', 'surrendered', 'teamSurrenderProposed', 'teamSurrenderAgreed', 'teamSurrenderDeclined', 'teamSurrendered', 'bankrupt', 'skillUsed', 'skillTriggered', 'skillReady', 'decisionRequired', 'sicbo', 'sicboOpened', 'betPlaced', 'sicboRolled',
  'gameCreated', 'gameOver', 'landRush', 'forceBought', 'shuttled', 'promoted', 'freeStop', 'pkRolled',
  'idleTaxed', 'badLuck', 'groupCompleted', 'vehicleUpgraded', 'stallCleared', 'marketOpened', 'marketPicked', 'marketSold', 'marketBought', 'marketPassed', 'marketClosed',
];
