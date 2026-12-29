# Lỗi từng gặp và test giữ chúng không quay lại

Mỗi dòng là một lỗi người chơi đã báo hoặc mô phỏng làm lộ ra. Chạy tất cả: `npx -y pnpm@9.15.0 test`.

**Quy ước:** sửa lỗi nào cũng thêm một test hỏng trước khi sửa, đạt sau khi sửa, rồi ghi vào bảng này. Test để cạnh tính năng nếu có chỗ; lỗi hiển thị chung để ở `client/test/regressions.test.tsx`, lỗi luật chỉ lộ ra qua cả ván để ở `engine/test/regressions.test.ts`.

## Luật chơi và bot (`packages/engine/test`)

| Lỗi | Test |
|---|---|
| Thỉnh thoảng có tiền, đủ đất mà không xây được nhà | `regressions` — quét 42 ván bot ở 7 kiểu bàn, so từng câu trả lời "xây được / không" với luật viết lại độc lập, nửa số ván có ngân hàng gần hết nhà |
| Bot không bao giờ lên khách sạn nên giữ hết kho nhà | `bot` — *builds up to 3 houses … on to a hotel* |
| Thợ xây không dùng được kỹ năng ở bàn nhỏ | `regressions` — *Thợ xây builds his free house on a lone tile at every classic table* |
| Bot gửi đi gửi lại một đề nghị giao dịch | `bot` — *never re-sends an offer*; `regressions` — *turns keep passing* |
| Bot F0 đứng hình khi chơi đội (Bắt đáy theo luật cũ) | `characters3` — *no Bắt đáy on a tile whose owner's teammate has houses*; `regressions` — mọi nhân vật ở 7 kiểu bàn |
| Đấu giá bàn 2 người, đối thủ hết tiền: mua đất giá 10 | `core` — *a broke table cannot take land for a token sum* |
| Không bán nhà, thế chấp được khi đang phải trả tiền thuê | `characters3` — *raising cash for rent* |
| Chơi đội vẫn giao dịch được với đồng đội | `teams` — *a player cannot trade with a teammate* |
| Cả đội đủ nhóm màu mà không ai xây được | `teams` — *any teammate builds on any tile of the team* |
| Mở cổng: người bị đổi chỗ không phải trả tiền thuê | `characters3` — *the opponent lands on his old tile for real and pays him rent* |
| Mở cổng không dùng được sau khi tung xúc xắc | `characters3` — *portal works after rolling too* |
| Spam đề nghị giao dịch | `trades` — *chống spam đề nghị* |
| Bố ơi cứu con cứu nhiều lần một ván | `characters3` — *it saves once* |
| Đấu giá: người đang dẫn tự nâng giá của chính mình | `core` — *the top bidder cannot bid against himself*; `teams` — *the team never raises its own bid* |
| Ván đông người không bao giờ kết thúc (đo bằng bot: 11% bàn 4, 45% bàn 6, 52% bàn 8 quá 200 vòng) | `landrush` — luật Sốt đất |
| Song nhân vật: giải ngân rồi quay ngược thời gian là lấy lại tiền mà người kia vẫn nợ | `dual` — *a forced loan would be free money* |
| Máy nhận lời một giao dịch không còn thực hiện được, bị từ chối, cả bàn đứng chờ hết giờ | `bot` — *turns down an offer that can no longer go through* |
| Máy nâng giá từng 10 tỷ, một ô đắt đấu mãi không xong | `bot` — *raises dear land by a share of its price* |
| Đại Ái Tiên Tôn: dừng ở ô phải trả tiền thuê thì chỉ có nút Trả tiền, phải trả xong mới quay ngược được (thiếu tiền thì không quay được) | `characters4` — *rewind at the rent: offered as he lands*, *offered even when he is short of cash* |

| Lá "Hẹn cà phê Hồ Tây" ra hoài: hai lá Cơ hội cùng đưa tới Hồ Tây, và ván nào cũng xáo lại từ đầu | `cards` — *no two cards of a deck send the drawer to the same tile*, *recentCards: what the room drew last game starts at the bottom* |
| Đại Ái Tiên Tôn: dừng ở ô thuế thì tiền bị trừ ngay, không kịp quay ngược | `characters5` — *is offered before the tax is paid* |
| Streamer bật kỹ năng mà cả vòng không ai nộp thuế thì về tay không | `characters5` — *stream_fundraiser: gifts as it opens* |

## Phòng chơi và kết nối (`packages/server/test`)

| Lỗi | Test |
|---|---|
| Tải lại trang giữa ván thì bị văng khỏi phòng | `controller` — *the same secret takes the seat back on a new connection*; `integration` — *reload with the seat secret…* |
| Vào lại phòng nhưng bot vẫn chơi hộ | `controller` — *a player replaced by a bot after disconnecting gets control back* |
| Nhập lại mã phòng ở tab mới chỉ được xem | `controller` — *re-entering the room code (reclaim)…* |
| Hết ván không về lại phòng chờ | `controller` — *the room goes straight back to its lobby* |
| Mở sòng bắt đặt lần lượt từng người | `controller` — *everyone bets at once on one clock* |
| Mở Tài sản, Giao dịch vẫn bị trừ giờ | `controller` — *thinking time* |
| Chuyển sang Zalo gửi link mời 20 giây là mất phòng | `controller` — *a player who drops out of the lobby … keeps the seat for minutes*; `integration` — *the host's phone drops the connection: the room is still there* |
| Chủ phòng rớt mạng thì cả phòng không bắt đầu được | `controller` — *while the host is away someone else runs the lobby*, *starting leaves out people who are gone and never got ready* |
| Chủ phòng vắng mặt: nếu hẹn giờ chạy sớm một chút thì không ai được giao phòng (tìm thấy khi đọc lại code, chưa ai gặp) | `controller` — *the lobby changes hands also when that timer fires a hair early* |
| Mất kết nối người chơi trong phòng chờ rồi không vào lại được | `controller` — *coming back to a lobby after the seat is gone* |
| Một người bỏ máy làm cả bàn chờ 90 giây mỗi lượt, đến 3 lượt | `controller` — *does not make the table wait out the whole turn*, *timed-out turns in a row → a bot takes over* |
| Mở Giao dịch rồi bỏ đi làm đứng cả ván | `controller` — *cannot stop the table for good* |
| Máy đi nhanh hơn bàn cờ: lượt sau tung xúc xắc khi quân trước còn đang đi | `pace` — *none of them acts while a piece is still on its way* |
| Máy gửi đề nghị giao dịch rồi đi tiếp trước khi được trả lời | `pace` — *an offer is answered before its sender plays on* |
| Đấu giá: không ai trả thêm được mà cả bàn vẫn chờ hết đồng hồ | `pace` — *closes after a moment instead of the whole countdown* |

| Ván sau trong cùng phòng lại ra đúng những lá vừa rút ở ván trước | `controller` — *cards the room saw in its last game start the next one at the bottom* |
| Trang mở từ bản cũ vào phòng của bản mới: gặp nhân vật, thẻ chưa từng có thì hỏng màn hình (chặn trước, chưa ai gặp) | `integration` — *a page from before an update is told so*; `client/connection` — *an old page is told to reload* |

## Giao diện (`packages/client/test`)

| Lỗi | Test |
|---|---|
| Xúc xắc hiện mặt lệch với kết quả | `three` — *the rolled value faces up for every value and any yaw* |
| Vào ô CSGT bị nhảy thẳng tới bãi xe | `three` — *CSGT: walk onto tile 30, arrest pause, then hop* |
| Đang chơi tự nhảy từ 3D sang 2D, màn hình trắng | `board3d` — *a lost GPU context gets a fresh canvas, never the 2D board*, *30 pop-ups … leave no GPU context open* |
| Quân cờ 2D nhảy thẳng tới ô thay vì đi từng ô | `regressions` — *walk tile by tile* |
| Quân cờ to nhỏ khác nhau, đè lên tên ô | `regressions` — *all one size, corners too, and never over the tile name* |
| Nút Tài sản tự xuống dòng khi đồng hồ chạy | `regressions` — *keep their places whatever the clock shows* |
| Tên dài tràn khỏi khung | `regressions` — *long names are cut with "…"* |
| Ô cờ đè nhau trên màn hình nhỏ | `regressions` — *a tile never grows past its cell* |
| Vòng chân quân cờ 3D đè lên dòng đầu của tên ô | `regressions` — *the ring around the feet stops above the tile name where the tile has room* |
| Quân cờ 3D ở cột bên đứng sang ô phía trên ("ra Metro Cát Linh mà cứ như đứng ở Long Biên") | `boardScene` — *a short side tile (name %i px below its top): on that tile, not on the one above*, *two pieces on a short side tile stand side by side on it, not one on the tile above* |
| Khách sạn 3D ở cột bên che tên ô phía trên (khách sạn Cầu Giấy che "Hà Đông") | `boardScene` — *buildings on a short side tile stay on it* |
| Nhãn BẠN của quân 3D nằm trên ô phía trên, che tên ô đó | `boardScene` — *your BẠN tag stays on your tile* |
| Lỗi trong lớp 3D làm cả màn hình chơi trắng xóa | `board3d` — *a 3D layer that breaks leaves the 2D board, not a blank game screen* |
| Dòng "Bộ thẻ" bị nút 3D che mất chữ trên máy tính bảng | `regressions` — *the deck line stays clear of the board buttons* |
| Chữ "Keangnam" tràn mép ô ở màn hình 1366×768 | `regressions` — *every tile of every board keeps room for its picture, its whole name and its price* |
| Chữ bàn cờ lộ qua cửa sổ, trông chồng chéo | `regressions` — *are solid: the board behind does not show through the text* |
| Nhân vật ghi "rẻ hơn 0%" ở vài cỡ bàn | `i18n` — *never advertises "0%"* |
| Mua đất mà hiện hình căn nhà | `regressions` — *buying land shows a claimed plot, not a house* |
| Đề nghị giao dịch kèm tài sản không chọn | `screens` — *sends only what is ticked on screen*, *Hỏi mua fills Giao dịch once* |
| Vào đất người khác chỉ thấy trong nhật ký, không có nút trả | `screens` — *S6 rent: a pay button* |
| Giao dịch đội không hiện cho đồng đội | `screens` — *an offer to a teammate shows for me too* |
| Mua đứt không nói rõ không mua được ô hoàn tất nhóm | `regressions` — *Mua đứt says it cannot complete a colour group* |
| Bướm của Đại Ái Tiên Tôn ra màu xanh dương | `regressions` — *a green butterfly* |
| Bản itch.io: trang trắng vì đường dẫn tuyệt đối | `itchBuild` — *uses relative paths* |
| Bản itch.io: không chép được link mời | `regressions` — *copies the invite link even where the frame refuses the clipboard* |
| Game nặng ở lần tải đầu | `regressions` — *three.js is only fetched on demand* |
| Nhật ký đứng yên sau 300 dòng, chat sau 100 dòng | `regressions` — *the log keeps following once it is full*, *so does the chat after 100 messages* |
| Bảng kết thúc ghi "u2 thắng!" khi người đó đã rời phòng | `regressions` — *name everyone who played* |
| Chat của người đã rời phòng chờ hiện "u2:" | `table` — *a line keeps its name after the writer has left* |
| Rớt mạng 10 giây là bị đưa về trang chủ, không một lời giải thích | `connection` — *is tried again for minutes*, *is tried at once when the phone comes back*, *ends with a reason* |
| Server khởi động lại: game đứng hình, không báo gì | `connection` — *a server that restarts closes with the code of a deliberate leave* |
| Mở cùng một ghế ở 2 tab: hai bên giành nhau, cả hai đứng hình | `connection` — *a seat opened in a second tab is not fought over* |
| Sai mã phòng và server không trả lời hiện cùng một câu | `connection` — *are different messages*; `lobby` — *every reason for not getting in has a text of its own* |
| Đồng hồ đếm ngược sai trên máy lệch giờ | `connection` — *are right on a computer whose clock is minutes off* |
| Cửa sổ trên điện thoại dọc lệch khỏi màn hình | `regressions` — *stay centred* |
| Bấm nhầm Rời phòng hoặc Tuyên bố phá sản là xong luôn; nút phá sản thật ra bán nhà để trả nợ | `regressions` — *buttons that cannot be taken back* |
| "Cách chơi" vẫn nói phải đủ nhóm mới xây được nhà | `regressions` — *"Cách chơi" teaches the building rule of the game* |
| Chọn nhân vật: rê chuột tới nút Chọn thì nhảy sang người khác | `screens` — *moving the mouse over the others on the way to the button* |
| Tiền đổi trước khi quân cờ đi tới nơi, lộ kết quả | `table` — *changes when the piece arrives* |
| Link mời gửi vào Zalo, Messenger không có tên, ảnh, mô tả | `itchBuild` — *show a title, a description and a picture in a chat* |
| Bấm vào ô thuế, ô thẻ, ô góc thì cửa sổ trống trơn | `screens` — *S5 every tile that cannot be bought says what happens there* |
| Lời chào hướng dẫn luôn ghi lương 200, dù nhân vật nhận lương khác | `tutorial` — *the welcome names the salary this player really gets* |
| Song nhân vật trên điện thoại: bảng chi tiết che lưới lúc chọn nhân vật thứ hai | `dual` — *the sheet of my first pick makes way for the grid* |
| Song nhân vật: hình nhân vật thứ hai đè lên chữ đầu của tên | `regressions` — *the corner portrait has room of its own* |
| Cột bên giật ngang mỗi lần khung quyết định cao lên, dòng cuối nhật ký bị cắt | `regressions` — *the side column keeps its width when its own scrollbar comes and goes* |
| Bàn 3D: kết quả xúc xắc của người khác không kịp hiện khi nước đi kế tiếp tới sớm | `regressions` — *a throw is spelled out although the next update comes before the dice have landed* |
| Khung báo "mua đất" hiện lại sau nước đi kế tiếp | `regressions` — *"mua đất" leaves for good when the next piece sets off* |
| Xây nhiều nhà liền nhau: khung báo chạy chậm hơn ván | `regressions` — *houses built one after another* |
| Thẻ vừa rút nằm đè lên lần tung kế tiếp | `regressions` — *a card lying face up makes way for the next throw* |
| Lá bài úp lóe lên ngay lúc tung xúc xắc | `regressions` — *the card to draw waits for the piece* |
| Quân cờ 3D tới nơi sau tiền và cửa sổ mua (đi trên 7 ô, máy yếu, cửa sổ bị che) | `boardScene` — *not later (long walks slowed down towards the end), not sooner*, *without animation frames* |
| Đấu giá trên điện thoại: nút trả giá nằm dưới mép màn hình | `regressions` — *the bid buttons come before the advice on the land* |
| Bàn nhỏ: xúc xắc đè lên dải thẻ vừa rút | `regressions` — *the strip with the last card sits just above the tools* |
| Phần "Đang hiệu lực" hiện mã "stream_fundraiser", không nói đất của ai bị cấm thu thuê, và không có trên điện thoại | `regressions` — *a skill in force says in Vietnamese what it does and to whom* |
| Điện thoại thật: nút Mua, Trả giá nằm dưới mép màn hình vì thanh địa chỉ chiếm chỗ | `inSight` — *a purchase whose buttons are below the edge*, *beside the board (a phone held sideways) the column scrolls* |
| Vào ván từ phòng chờ thì bàn cờ bị mất phần trên | `inSight` — *every screen opens at its top* |
| Số tiền từ 10.000 tỷ tràn khỏi ô ví trên điện thoại | `table` — *five digits are set smaller* |
| Chủ trọ: bảng thông tin ô vẫn ghi tiền thuê gốc, không cộng nội tại nhóm màu và Tăng giá phòng, nên trông như không có tác dụng | `dual` — *the tile shows the rents as raised by Chủ trọ* |
| Đại Ái Tiên Tôn: bảng Trả tiền không có nút quay ngược | `dual` — *the rewind is offered right there, before paying*; ô thuế: `newskills` — *may turn the turn back before paying* |
| Game lag khi bàn 3D đã có nhiều nhà: mỗi khung hình hơn 600 lệnh vẽ | `boardScene` — *a built-up board is drawn in a few dozen meshes, not some 600* |
| Game lag: cảnh 3D vẽ lại liên tục dù xúc xắc đã nằm yên | `boardScene` — *dice lying on the table are not redrawn* |
| Game khựng mỗi lần hiện khung mua đất, xây nhà: khung nào cũng mở một ngữ cảnh GPU mới | `popups` — *30 pop-ups one after the other share one GPU context* |
| Mạng chậm, bấm một nút hai lần: lần hai bị máy chủ từ chối, hiện "Không hợp lệ theo luật" | `connection` — *a button tapped twice sends its action once until the server answers* |
| Icon một số ô bé xíu hoặc mất hẳn, giá tiền ở hai cạnh bên bị cắt ("icon 1 số ô tự nhiên bị nhỏ quá, còn 1 số ô giá tiền bị cắt mất") | `regressions` — *every tile of every board keeps room for its picture, its whole name and its price*, *the styles of a tile keep to the shares its name was measured with* |
| Màn hình hẹp: nhãn tiền ở cột phải làm khung bàn hiện thanh cuộn và cả bàn co lại, nhãn ở hàng trên bị khung che mất | `regressions` — *a money label stays on the board* |
| Trang mới nối vào máy chủ bản cũ: hiện đủ 30 nhân vật nhưng không chọn được ai từ Cảnh sát trở đi, không nói vì sao | `connection` — *a new page on a server that is not updated yet says so*; `integration` (server) — *the version comes with the welcome* |
| Nâng đỡ kéo quân cờ sang ô khác mà không ai hiểu chuyện gì xảy ra | `newskills` — *Nâng đỡ: the piece waits on the first tile while the board says who pulls it where and for how much* |
| Vào từ trang itch mà máy chủ Render không dậy: trang chỉ gọi một lần rồi im lặng | `connection` — *calls again and again until the server really answers*, *a held request*; `lobby` — *a sleeping server is announced at once*; `http` (server) — *answers /health* |
| Công trình ở ô trên, dưới to mà ở hai cạnh bên thì nhỏ (Ga Hà Nội so với Sân bay Nội Bài) | `boardScene` — *works are the same size on every side of the board* |
| Các cấp điện, nước, bến trông giống nhau, cấp cuối không nổi bật | `three` — *every level looks different, and the last one is the landmark* |
| Không thấy lương Hướng dẫn viên đã tăng bao nhiêu | `newskills` — *the next salary and how much it has grown* |
| Có Sốt đất thì không ai giao dịch; người đủ bộ cứ ôm đất lẻ là thắng | `landrush` (engine) — *Sốt đất and lone land*, *Thuế đầu cơ* |
| Chỉ nhân đất đủ bộ thì 22% ván bàn 6 người không bao giờ kết thúc (đo bằng bot) | `landrush` (engine) — *it follows some rises later, so that a table where nobody trades ends too* |
| Càng về cuối ván càng giật ở bàn 3D: mỗi khung hình, trình duyệt vẽ lại cả trang | `regressions` — *the board has a shadow but no outline* |
| Điện thoại: dòng thông tin ô đất che mất phần trên lá bài vừa bốc | `regressions` — *phone: the line about the tile stays under the drawn card* |
| Tiêu đề thẻ bị tách dấu ("Tê´t", "tiê´p") khi phông trên mạng chưa tải được: phông dự phòng Georgia không có chữ "ế" | `regressions` — *titles stay whole while the web font is missing* |
| Chơi đội: một lần trừ tiền hiện hai nhãn giống nhau, mỗi thành viên một nhãn | `feedback` — *a team has one wallet: one label for one payment…*, `effects` — *teams: one sum per wallet…* |
| Máy đi quá nhanh, chưa kịp nhìn ai mua gì, trả bao nhiêu thì xúc xắc sau đã rơi | `pace` (server) — *after a computer has bought land there is time to see it…* |
| Màn kết thúc trong khung itch: các hạng cuối bị cắt mất, không cuộn xuống được, số tiền xuống dòng | `regressions` — *results: what does not fit can be scrolled to* |
| Mỗi ô có chủ giữ lớp vẽ riêng suốt ván, cuối ván nặng máy | `effects` — *nothing that stays on the board holds the end of its animation* |
| Canvas hiệu ứng phủ kín bàn cả lúc rảnh, máy không có card đồ họa bị giật | `effects` — *covers only the part of the board where something plays, and is gone in between* |
| Máy yếu: bàn 3D cứ vẽ đủ nét dù khung hình chậm | `boardScene` — *a device that cannot keep up draws fewer pixels* |
| Người rút thẻ ⏳ đầu hàng lúc Nghiện Tarot đang chọn Giải hạn: hiệu ứng thẻ kéo dài mãi mãi | `audit` — *ENG-01: a ⏳ event whose drawer surrenders … still lasts one round*; *the same when he leaves his team* |
| Cò đất ăn hoa hồng khi đồng đội mua đất | `audit` — *ENG-02: Cò đất earns nothing when a teammate buys land* |
| Tăng giá phòng dùng được vào ô khách sạn, mất kỹ năng mà không được gì (máy cũng mắc) | `audit` — *ENG-03: Tăng giá phòng is not spent on a hotel* |
| Tài xế Grab trong Bãi giữ xe: tung trượt vẫn được mời ±1, dùng là phí | `audit` — *ENG-04: ±1 is not offered on a roll that leaves him in jail* |
| Giải hạn hiện ra với thẻ trả tiền cho đồng đội (không mất gì) | `audit` — *ENG-05: Giải hạn is not offered for a card that pays a teammate* |
| Thợ xây chơi đội: xây được nhiều nhà chui trên đất đồng đội | `audit` — *ENG-06: one nhà chui for the whole side* |
| Máy chơi đội không dùng Tự tay xây, Dời nhà trên đất đồng đội | `audit` — *ENG-07: a bot uses Tự tay xây and Dời nhà on teammates’ tiles* |
| Song nhân vật: Tự tay xây lên ô tiện ích vẫn mất tiền, Dời nhà sang đó thì mất nhà | `audit` — *ENG-13: … are for houses, not for works on a utility* |
| Thẻ kiểm tra nồng độ cồn bắt lại người đang ở Bãi giữ xe, tính lại từ đầu và nộp tiền Cảnh sát lần nữa | `audit` — *EV19: somebody already in jail does not roll* |
| Tăng ca: ô dừng giữa chừng vẫn mất phí thẻ EV18 | `audit` — *C23: the free stop of Tăng ca charges no EV18 fee* |
| Concert vẫn bán vé khi ô đã thế chấp hoặc sang tay người khác | `audit` — *C29: no tickets once the concert’s tile is mortgaged or somebody else’s* |
| Xuân Thu Thiền khi bị bắt: về ô cũ mà vẫn tính là đang ở Bãi giữ xe | `audit` — *C20-revive-jail* (2 test) |
| Xuân Thu Thiền giữa đường đi: vừa về ô đầu lượt lại phải trả tiền thuê, nộp thuế ở đó | `audit` — *C20-revive-midmove* (2 test) |
| Quay ngược sau khi qua ô xuất phát xóa luôn khoản nợ Tín dụng đen | `audit` — *C20-rewind-wipes-loan* (2 test) |
| Lượt bắt đầu trong Bãi giữ xe vẫn quay ngược được: lấy lại tiền phạt mà vẫn được ra | `audit` — *C20-rewind-jail-fine: not in a turn that began in jail* |
| Quay ngược sau khi nhận Quỹ ở Văn Miếu làm mất tiền trong Quỹ | `audit` — *C20-rewind-fund-lost: the Quỹ he collected goes back into it* |
| Quay ngược không trừ lại số lần qua ô xuất phát, lương tăng hai bậc | `audit` — *C20-rewind-fund-lost, C20-rewind-gopasses* |
| Bị Nâng đỡ kéo đi rồi quay ngược: MC danh hài mất kỹ năng mà không được đồng nào | `audit` — *C27-promote-lost-on-rewind: the Nâng đỡ that pulled him waits again* |
| Kỹ năng quay ngược hồi lại nhờ thẻ: nút báo sai lý do “chỉ dùng ở cuối lượt” | `audit` — *C20-rewind-ready-by-card* |
| Sự kiện thiếu thông tin cho giao diện: xe đưa đón của ai, viên xúc xắc thứ ba khi tung lại, mua bằng Flash sale | `audit` — *what the page needs to tell a move* (3 test) |
| Nghiện Tarot đang ở Bãi giữ xe vẫn được mời Giải hạn thẻ kiểm tra nồng độ cồn, dùng là phí | `audit` — *EV19: Giải hạn is not offered to somebody already in jail* |
| Xuân Thu Thiền xóa nợ Tín dụng đen, quay ngược ngay trong lượt đó thì nợ hiện lại | `audit` — *a loan that vanished is not owed again after a rewind in the same turn; one he paid is* |
| Ván lưu từ bản cũ: Xuân Thu Thiền ở Bãi giữ xe thì được ra không mất tiền | `audit` — *C20-revive-jail: in a game saved before `inJail` was kept, he does not walk out of jail* |
| Quân cờ đi lùi khi Dẫn tour, Du lịch, Ra khơi tới ô ngay phía sau, và nhảy cóc khi đường dài hơn 28 ô | `feedback` — *a trip to a tile just behind, or a very long one, walks all the way round on every board* |
| Bị đối thủ dùng kỹ năng mà bàn cờ không báo gì, chỉ có một dòng nhật ký | `feedback` — *says who did what to whom, and "bạn" to the one it is done to*, *every skill has words, or is shown in another way*, *one after the other, after the walk, and never together with another banner*, *lights up the tiles it is about*; `pace` (server) — *are read after the walk* |
| Xuân Thu Thiền và Bố ơi cứu con xảy ra mà không ai thấy | `feedback` — *the two last-second rescues are announced with the drum* |
| Nhật ký của Bóc phốt, Tung tin quy hoạch, Ăn vạ, Giải hạn không nói với ai, cái gì, bao nhiêu | `feedback` — *say whom, what and how much* |
| Tiền bay lên không ghi lý do (giải ngân, hoa hồng, mua đứt, học bổng, phá sản…) | `feedback` — *no cash moves without a reason, in whole games on every board*, *forced loans, Mua đứt, học bổng and turning time back name themselves* |
| Bàn 2D: CSGT thổi còi trước khi xúc xắc rơi và quân cờ đi | `feedback` — *2D: the CSGT banner comes when the piece is caught, not while the dice fall* |
| Mua đứt, Bắt đáy đổi chủ ô đất mà không có khung báo | `feedback` — *Mua đứt and Bắt đáy have the pop-up and the sound of a purchase, and say whose land it was* |
| Bóc phốt, Tung tin quy hoạch, Tăng giá phòng không để lại dấu trên ô | `feedback` — *on the tiles they change, and a line on the card*, *a card that exempts the owner, and mortgaged land, get no sign* |
| Hai người đứng chung một ô: nhãn tiền đè khít lên nhau | `feedback` — *two players on one tile: one label above the other, still in place when the first one goes*, *labels that do not fit above a tile go below it* |
| Đưa đón sân bay giật quân cờ đi mà không nói của ai | `feedback` — *Đưa đón sân bay: the piece waits while the board says whose shuttle takes it where*; `pace` (server) — *Đưa đón sân bay: the piece waits before it is flown* |
| Bay nhanh rồi Chạy cuốc đêm: dòng xúc xắc bỏ mất viên thứ ba | `feedback` — *two dice thrown again after Bay nhanh: the third one still counts* |
| Chuông lương kêu khi xúc xắc còn đang lăn | `feedback` — *the salary bell waits for the piece; the dice are heard at once* |
| Dâng nước: ô được tăng tiền thuê trông y như ô bị giảm; chơi đội mà chỉ nói đất của một người | `feedback` — *Dâng nước: land that earns more does not look like land that earns less; a team is named as a team* |
| Tự tay xây, Flash sale ghi hai dòng nhật ký cho một việc | `feedback` — *one line for Tự tay xây and for Flash sale* |
| Cổ tức 5,5% của F0 hiện thành 6% | `feedback` — *5.5% is not told as 6%* |
| Chơi đội: nhãn tiền của đồng đội không ghi lý do (ví chung) | `feedback` — *a team has one wallet: the reason shows for the teammate whose cash moves too* |
| Cảnh sát bắt giữ: khung báo đổi chữ, mất tên người bắt khi có cập nhật mới | `feedback` — *still says who made the arrest when the next update comes while it shows* |
| Bị lắp điện mặt trời trên đất mình mà khung báo không nói là đất của bạn | `feedback` — *a solar panel on my land is said to me* |
| Thắng PK trực tiếp mà nhãn tiền ghi Thua PK | `feedback` — *PK trực tiếp: the winner is not told he lost* |
| Vào từ itch lúc máy chủ ngủ: trang gọi dồn dập nên Render chặn (lỗi 429), không bao giờ vào được | `connection` — *Tạo phòng while it sleeps: no knocking until it is awake*, *turned away again and again*, *a call that hangs for long*; `lobby` — *a server that will not wake by itself* |
| Kỹ năng dùng lên ô phải chọn trong menu dài, không biết ô nào dùng được | `boardPick` — *exactly the tiles the rules accept*, *the first press only says what it means* |
| Đang chọn ô mà hết lượt: lượt sau bấm vào ô là dùng luôn kỹ năng | `boardPick` — *a choice left open ends with the turn* |
| Tài xế Grab trong Bãi giữ xe: nút ±1 hiện ra dù máy chủ từ chối | `newskills` — *Tài xế Grab in jail: no ±1 on a roll that keeps him there* |
| Đấu đội: Đại Ái Tiên Tôn trả tiền thuê ở ô có tấm pin của đồng đội rồi dùng Nghịch chuyển quang âm thì ví đội mất luôn phần tiền điện (bị trừ hai lần) | `secondskills` (engine) — *rent shared with a teammate’s solar panel: both teams get back exactly what they had* |
| Đấu đội: đồng đội mua bán thẻ ra tù trong lượt của Đại Ái Tiên Tôn mà vẫn dùng được Nghịch chuyển quang âm, ví đội về mức đầu lượt nên mất tiền hoặc được thẻ miễn phí | `secondskills` (engine) — *a teammate sells / buys a jail card during his turn: no rewind, as after his own trade* |
| Du lịch / Đi xích lô tới ô cạnh sân bay của Tiếp viên: bàn cờ ghi giá mua ô đó, nhưng thực tế bị đưa sang sân bay và phải trả tiền thuê | `boardPick`, `secondskills` (engine) — *next to her airport, the tile says the shuttle takes him there and what it costs*; *names the airport exactly when a ride that stops there is flown to it, and changes nothing* |
| Đang mất kết nối mà bấm lại ô đã chọn: lựa chọn biến mất, kỹ năng không được dùng và không báo gì | `boardPick` — *while the connection is being restored, the second press waits: the choice stays and works afterwards* |
| Đang chọn ô mà mở hộp thoại rồi bấm Escape: đóng hộp thoại nhưng mất luôn ô đang chọn | `boardPick` — *Escape closes the dialog on top first, and only then gives up the choice* |
| Dời nhà: đã chọn ô lấy nhà rồi bán hết nhà ở đó, cả bàn cờ xám mà vẫn hỏi dời sang ô nào | `boardPick` — *Dời nhà: a source that lost its houses is asked for again; with none left the skill says why* |
| Nút Đi xích lô bị mờ khi không đủ tiền xe nhưng không nói lý do | `boardPick` — *Đi xích lô without the fare for one tile: the button says why it is off* |
| Bắt đáy: bấm ô thế chấp chưa đủ tiền mua chỉ báo "không chọn được cho kỹ năng này", không nói giá hay thiếu tiền | `boardPick` — *Bắt đáy: a refused tile says why, with its price when only the money is missing* |
| Dâng nước / Tung tin: chọn cạnh hoặc nhóm màu bằng bàn phím trong bảng thì mất tiêu điểm, phải dò lại từ đầu để tới nút đồng ý | `boardPick` — *a side chosen from the panel moves the focus to the button that does it; chosen on the board, it does not* |
| Trang itch.io, máy chủ đang thức: bấm "Tạo phòng", bỏ chờ rồi bấm lại (hoặc phòng cũ đã mất, máy chủ bản cũ) thì đứng "đang kết nối" 3 phút mà không gửi gì | `connection` — *given up, then pressed again on an awake server: straight in*; *a new room after "the room is gone", or after an old server, is opened at once* |
| Tải lại trang khi còn ghế cũ mà máy chủ đang ngủ: vừa gọi dậy vừa xin lại ghế nên bị từ chối cả hai, máy chủ không bao giờ dậy | `connection` — *a reloaded page with a seat wakes the server first, then takes the seat back*; *given up while the seat waits for the server: nothing is sent when it wakes* |
| Để trang chủ ở tab nền lâu, máy chủ ngủ mất; quay lại bấm "Tạo phòng" ngay thì gõ cửa song song với lệnh gọi dậy, 3 phút sau báo lỗi kết nối | `connection` — *back on the page after a long while, "ready" is not trusted until the server answers again*; *a try that fails while the server is being called waits for that call before the next one* |
| Trang chủ gắn hai lần (React StrictMode khi phát triển) gọi máy chủ hai lần cùng lúc, cả hai bị từ chối | `connection` — *a home screen mounted twice shares one call* |
| Trang itch.io không gọi được máy chủ dậy, lại bảo người chơi mở trang Render | `stayAwake` (server) — *calls its own public address, never 15 minutes apart*; `connection` — *turned away again and again: it keeps calling, few times and far apart*; `lobby` — *a sleeping server never sends the player to another page* |
| Thuế đất bỏ hoang lọt khỏi Lên sóng của Streamer và cược của Con bạc | `characters6` — *it is a tax like any other: Lên sóng catches it, Con bạc may bet on it* |
| Quay ngược thời gian rồi mà Cán bộ thuế vẫn giữ tiền trích, Bà trà đá vẫn giữ tiền và mất một chỗ ngồi | `characters6` — *a turn that is turned back takes the stamp off again*; *a guest who turns time back was never there* |
| Phạt lập biên bản không tính là vía xui của Thánh Nhọ | `characters6` — *bad_luck: a fine another player collects is one too* |
| Giao dịch lúc đang chọn đất ở chợ làm một người đủ bộ mà vẫn phải bán | `characters6` — *no trade frees or fills a group while the tiles are being picked* |
| Cả bàn đi chợ lâu, xong thì chủ chợ hết giờ lượt | `controller` (server) — *the turn’s own clock stands still while the others are at the market* |
| Tung một viên rồi Bay nhanh ra cùng số, màn hình báo “Đôi! Được tung tiếp” dù không được | `newcharacters6` (client) — *one die and the one Bay nhanh adds are no double* |
| Đang đấu giá ô cưỡng chế, chủ ô giao dịch cho đủ bộ rồi mất luôn ô đó | `characters6` — *nor may a trade complete its group meanwhile…* |
| Giao dịch vẫn cho bấm Chấp nhận, Gửi với ô đang bán ở chợ hay đấu giá, rồi báo lỗi tiếng Anh | `newcharacters6` (client) — *a tile being sold cannot be traded, and the panel says so* |
| Về số vẫn dùng được khi Tắc đường (xe nào cũng một viên), mất kỹ năng vô ích | `characters6` — *gear_down is not spent while a card has everybody roll one die*; `newcharacters6` (client) |
| Mẹo đấu giá, mẹo Sốt đất nói sai luật khi có Cán bộ thuế | `newcharacters6` (client) — *the auction of a seized tile and Sốt đất tell the rules…* |
| Kỹ thuật viên: Tăng ca hồi quá nhanh, bàn 2 người cứ cách một lượt lại đi đôi | `characters5` — *overtime: rests for several of his own turns at every table* |
| Trưởng đoàn đi bão gần như vô dụng ở bàn 2 người: một xúc xắc hiếm khi gặp được đối thủ duy nhất | `characters6` — *two players: two dice…*, *the bot weighs two dice…* |
| Quán trà đá trên bàn cờ chỉ là emoji 🍵 nhỏ, khó nhìn | `newcharacters6` (client) — *quán trà đá on the board: a drawn stall…* |

## Chưa có test tự động

Bố cục thật trên điện thoại (các phần chồng lên nhau, quân cờ 3D đứng trên tên ô) cần trình duyệt thật để đo. Các test trên chỉ giữ được quy tắc CSS gây ra lỗi, không đo được vị trí trên màn hình. Trước khi đẩy bản có sửa giao diện, xem tay ở 375×812 và 360×640 (dọc, cỡ sau là phần còn lại khi có thanh địa chỉ), 812×375 (ngang) và 1366×768.
