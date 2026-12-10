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
| Bot F0 đứng hình khi chơi đội (Bắt đáy theo luật cũ) | `characters3` — *no Bắt đáy on a tile whose owner's teammate has houses*; `regressions` — cả 20 nhân vật ở 7 kiểu bàn |
| Đấu giá bàn 2 người, đối thủ hết tiền: mua đất giá 10 | `core` — *a broke table cannot take land for a token sum* |
| Không bán nhà, thế chấp được khi đang phải trả tiền thuê | `characters3` — *raising cash for rent* |
| Chơi đội vẫn giao dịch được với đồng đội | `teams` — *a player cannot trade with a teammate* |
| Cả đội đủ nhóm màu mà không ai xây được | `teams` — *any teammate builds on any tile of the team* |
| Mở cổng: người bị đổi chỗ không phải trả tiền thuê | `characters3` — *the opponent lands on his old tile for real and pays him rent* |
| Mở cổng không dùng được sau khi tung xúc xắc | `characters3` — *portal works after rolling too* |
| Spam đề nghị giao dịch | `trades` — *chống spam đề nghị* |
| Bố ơi cứu con cứu nhiều lần một ván | `characters3` — *it saves once* |

## Phòng chơi và kết nối (`packages/server/test`)

| Lỗi | Test |
|---|---|
| Tải lại trang giữa ván thì bị văng khỏi phòng | `controller` — *the same secret takes the seat back on a new connection*; `integration` — *reload with the seat secret…* |
| Vào lại phòng nhưng bot vẫn chơi hộ | `controller` — *a player replaced by a bot after disconnecting gets control back* |
| Nhập lại mã phòng ở tab mới chỉ được xem | `controller` — *re-entering the room code (reclaim)…* |
| Hết ván không về lại phòng chờ | `controller` — *the room goes straight back to its lobby* |
| Mở sòng bắt đặt lần lượt từng người | `controller` — *everyone bets at once on one clock* |
| Mở Tài sản, Giao dịch vẫn bị trừ giờ | `controller` — *thinking time* |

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
| Vòng chân quân cờ 3D đè lên dòng đầu của tên ô | `regressions` — *the ring around the feet stops above the tile name* |
| Chữ "Keangnam" tràn mép ô ở màn hình 1366×768 | `regressions` — *a name with one long word is set smaller* |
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

## Chưa có test tự động

Bố cục thật trên điện thoại (các phần chồng lên nhau, quân cờ 3D đứng trên tên ô) cần trình duyệt thật để đo. Các test trên chỉ giữ được quy tắc CSS gây ra lỗi, không đo được vị trí trên màn hình. Trước khi đẩy bản có sửa giao diện, xem tay ở 375×812 (dọc), 812×375 (ngang) và 1366×768.
