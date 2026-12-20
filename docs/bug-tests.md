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
| Máy yếu: bàn 3D cứ vẽ đủ nét dù khung hình chậm | `boardScene` — *a device that cannot keep up draws fewer pixels* |

## Chưa có test tự động

Bố cục thật trên điện thoại (các phần chồng lên nhau, quân cờ 3D đứng trên tên ô) cần trình duyệt thật để đo. Các test trên chỉ giữ được quy tắc CSS gây ra lỗi, không đo được vị trí trên màn hình. Trước khi đẩy bản có sửa giao diện, xem tay ở 375×812 và 360×640 (dọc, cỡ sau là phần còn lại khi có thanh địa chỉ), 812×375 (ngang) và 1366×768.
