# Quyết định làm rõ GDD

Chốt ngày 2026-11-09 (dùng toàn bộ phương án mặc định). Engine cài đặt đúng theo bảng này; GDD vẫn là nguồn cho ý đồ, JSON là nguồn cho con số.

## A. Lượt và xúc xắc
1. Nộp 50 ra Bãi giữ xe rồi tung đôi → được tung tiếp như lượt thường. Ra bằng tung đôi → không tung thêm.
2. Vào Bãi giữ xe giữa lượt (thẻ, ô 30) → lượt kết thúc, mất quyền tung đôi.
3. EV05: người đã ra Bãi giữ xe bằng nộp phạt/CH11/kỹ năng tung 1 viên; chỉ lần tung thử ra đôi dùng 2 viên.
4. Thuê tiện ích = hệ số × tổng xúc xắc thật (trước ±1 của Grab); dưới EV05 là 1 viên. CH08 luôn tung mới 2 viên.

## B. Tiền thuê
5. Hệ số ⏳ theo nhóm áp lên mọi mức thuê (đất trống, nhà, khách sạn).
6. Ăn vạ: hỏi mỗi lần trả thuê (cả giao thông, tiện ích); không áp cho khoản "trả chủ ô" từ thẻ.
7. Thưởng Idol chỉ trên tiền thuê dừng chân (kể cả do CH06/CH08); thuê = 0 thì không có tối thiểu 10.
8. Bóc phốt chỉ chặn tiền thuê, không chặn khoản thẻ EV07/11/20.

## C. Thẻ và Quỹ
9. Ô liên quan chưa có chủ (EV07/11/20) → tiền vào Quỹ (nếu bật).
10. Idol ×1,5 mọi khoản thẻ trực tiếp bắt trả (kể cả EV18, EV10 thành 15% rồi làm tròn xuống chục); không áp cho tiền thuê do thẻ đưa tới. Làm tròn lên.
11. EV14 và EV29 cùng hiệu lực → thẻ rút sau cùng thắng.
12. Đất thế chấp vẫn tính ở các thẻ "ngân hàng trả chủ" và "chủ trả".
13. Người kích hoạt ⏳ phá sản → hiệu ứng hết hạn ngay.
14. CH17 từ ô 22 vòng qua ô 0 → nhận lương rồi nhận Quỹ.
15. Nhiều người cùng thiếu tiền → xử lý lần lượt theo thứ tự lượt, bắt đầu từ người đang đi.

## D. Nhân vật
16. Bố ơi cứu con: tự động, sau khi đã thanh lý hết; chỉ dùng nếu khoản thiếu ≤ 400, không thì phá sản như thường.
17. Grab: vòng tính từ đầu ván, làm mới khi qua/dừng ô 0 (kể cả do thẻ); ±1 và tung lại dùng được trong Bãi giữ xe; đôi tính theo kết quả mới; ±1 không tạo/mất đôi.
18. Nghiện Tarot (tên theo JSON): ô cấm không mua, không đấu giá, không nhận qua giao dịch; nhận qua phá sản → về ngân hàng đấu giá.
19. Giải hạn: hỏi khi lật thẻ EV có thể gây hại cho Tarot; hủy toàn bộ phần liên quan Tarot (không trả, không nhận; ⏳ miễn hạn chế, hệ số thuê không áp khi Tarot trả hoặc là chủ). *Bổ sung khi code:* không hỏi với thẻ chỉ có lợi (EV01, EV04, EV14, EV22, EV31 dự phòng, EV07 khi Tarot là chủ…).
20. Tốt nghiệp: lần nhận lương thứ 5 đã là 250; mọi lần nhận lương đều tính.
21. Cò đất: không hoa hồng khi chia đất đầu ván chế độ Nhanh; có khi đấu giá đất người phá sản.
22. Ninja: phí 30 trả cả khi là chủ, cộng dồn EV18; Ăn vạ không giảm phí.

## E. Xây, thế chấp, giao dịch, chế độ Nhanh
23. Không giao dịch ô nào trong nhóm đang có nhà.
24. Lãi khi nhận đất thế chấp (giao dịch/phá sản) chịu EV14/EV29.
25. Nhanh: khách sạn = 3 nhà + 1 lần giá xây (trả 3 nhà về kho), tính tài sản = 4 × giá xây; Cò đất tối đa 3 nhà.
26. Nhanh: chia đất trả đúng giá in, không giảm giá nhân vật.
27. Tung tin quy hoạch nhân dồn với ×2 đủ nhóm và EV08.

## Quyết định kỹ thuật
- Engine không giữ đồng hồ: server gửi `timeout` (áp mặc định của quyết định đang chờ), `closeAuction`, `cancelTrade`, `endGame`.
- Thứ tự lượt và chọn nhân vật thuộc lobby; engine nhận người chơi theo thứ tự lượt (có helper `rollTurnOrder`).
- Tự thanh lý khi hết giờ: bán nhà rồi thế chấp, nhóm rẻ nhất trước, dừng khi đủ tiền.
- Bán khách sạn khi kho thiếu nhà: hạ xuống số nhà còn trong kho (có thể về 0), hoàn 50% cho mỗi cấp bị bỏ.

## Cân bằng nhân vật (mô phỏng, 2026-11-09)

Mỗi phương án chạy 10.000 ván × 3 cấu hình (Truyền thống 4 người, Nhanh 4 người, Truyền thống 2–6 người), số là điểm % lệch so với tỉ lệ thắng công bằng.

| Phương án | Grab (TT4 / N4 / 2–6) | SVBK (TT4 / N4 / 2–6) |
| --- | --- | --- |
| Bản nháp | +24,6 / +10,5 / +25,9 | −6,5 / −8,8 / −4,8 |
| Grab lương 100 + bắt đầu 1.400 | −0,2 / −13,2 / +1,3 | — |
| Grab chỉ được +1 | +11,1 / +0,9 / +9,5 | — |
| Grab trả phí 20–40 mỗi lần chỉnh | +21 → +24 (mạnh hơn: bot để dành để né thuê) | — |
| Grab tối đa 2 lần/ván + SVBK 1.400 | −0,1 / −3,7 → −4,5 / −1,7 | +1,6 / +0,4 / +3,3 |
| **Chọn: Grab tối đa 3 lần/ván + SVBK 1.400** | **+2,1 / −0,7 / +1,7** (seed 2: +3,2 / −2,5 / +0,3) | **+1,3 / −0,5 / +2,5** (seed 2: −0,4 / −0,3 / +1,6) |

- Bản nháp đo bằng bot đã có ngưỡng "chỉ chỉnh ±1 khi lợi ít nhất 25"; bot cũ chỉnh cả khi lợi rất nhỏ nên Grab chỉ +11.
- Lương thấp làm Grab yếu hẳn ở chế độ Nhanh mà vẫn mạnh ở Truyền thống, vì lợi thế né thuê tích lũy theo độ dài ván. Giới hạn số lần mỗi ván chặn đúng chỗ đó.
- `adjust_roll` có thêm các trường tùy chọn `maxUses`, `directions`, `cost` (engine đọc từ JSON).
- Còn lại: Grab ở Truyền thống 4 người dao động +2,1 đến +3,2 giữa hai seed (sai số ±1,3), sát mép ngưỡng.

## Server (Bước 3)

- Colyseus dòng 0.16 (`@colyseus/core` 0.16.26, client `colyseus.js` 0.16.22 — bản client mới nhất hiện vẫn là 0.16). Không dùng Schema: server gửi state công khai (`publicView`) qua message `game`; thứ tự bộ bài, RNG và seed không bao giờ gửi cho client (seed lộ ra khi hết ván để phát lại).
- Mã phòng 6 ký tự, bỏ I, O, 0, 1. Phòng private: chỉ vào bằng mã / link mời.
- Đồng hồ không ghi trong GDD: Grab ±1 / tung lại, Tarot chọn thẻ, Ăn vạ, Giải hạn, nhận đất thế chấp → dùng chung 20 giây như quyết định mua (`buyDecisionSec`).
- Đấu giá: 10 giây khi chưa ai trả; mỗi giá mới đặt lại đồng hồ còn 5 giây.
- Treo máy: một lượt bị tính "hết giờ" khi đồng hồ của chính người đó chạy hết trong lượt của họ; 3 lượt liên tiếp → bot đến hết ván, người chơi không lấy lại được.
- Mất kết nối: giữ chỗ vô thời hạn; sau 60 giây bot chơi thay; vào lại thì lấy lại quyền. Bấm rời phòng giữa ván → bot thay ngay, không quay lại được.
- Phòng chờ: mất kết nối giữ chỗ 20 giây. Người vào khi ván đã bắt đầu → làm khán giả (nếu cho phép).
- *Bổ sung:* ván đang chạy mà không còn ai kết nối (kể cả khán giả) trong 10 phút → kết thúc, xếp hạng theo tài sản. Không có điều này, ván toàn bot ở chế độ Truyền thống có thể chạy mãi.
- Lỗi gửi client là mã (`NOT_HOST`, `RULE`…); chữ tiếng Việt do client hiển thị. Chat tối đa 200 ký tự, 1 tin / 0,5 giây.
- Nhật ký ván (seed + mọi action) ghi ra `LOG_DIR` nếu đặt biến môi trường; `replay(log)` dựng lại state cuối.

## Client (Bước 4)

- Bàn cờ (đổi theo góp ý người chơi, thay cho "ngược chiều kim đồng hồ" ở GDD §2): ô xuất phát ở góc dưới phải, đi sang trái dọc cạnh dưới, lên cạnh trái, sang phải cạnh trên, xuống cạnh phải — bố cục quen thuộc của cờ tỷ phú. Thứ tự ô và luật không đổi.
- Mô tả thẻ và nhân vật sinh tự động từ `effect.type` + số trong JSON, nên chỉnh số liệu không phải sửa chữ.
- Giao diện là bản chức năng dùng bảng màu §8.2; tranh Đông Hồ, font tiêu đề, âm thanh để Bước 5.
- Mobile: bàn cờ rộng hết màn hình, các panel xếp dưới (chưa có ngăn kéo kéo lên / zoom bàn cờ — để Bước 5).
- *Bổ sung server:* nút "Chơi lại" (chủ phòng) đưa phòng về phòng chờ với những người còn kết nối; `gameOver` kèm thống kê tiền thuê (đã trả, đã thu, theo ô) cho S9.
- Token nối lại lưu theo tab (`sessionStorage`): tải lại trang thì vào lại ván; mở tab mới là người khác.

## Đồ họa & âm thanh (Bước 5)

- Minh họa Đông Hồ vẽ bằng SVG ngay trong code (`packages/client/src/art/`): nét mực dày, màu đất phẳng, nét gạch kiểu khắc gỗ. 28 hình cho 40 ô (một số BĐS dùng chung hình theo loại: ven đô, quận, tòa tháp, khu đô thị…; Hồ Gươm, Hồ Tây, Phố cổ, Long Biên, Mỹ Đình, Ba Đình, Đống Đa, Văn Miếu, ô xuất phát có hình riêng), 8 chân dung nhân vật làm quân cờ, nhà ống mái ngói, khách sạn cao tầng, mặt sau 3 bộ thẻ (Cơ hội đỏ son, Cộng đồng vàng nghệ, Event xanh chàm họa tiết trống đồng). Họa sĩ có thể thay từng hình theo tên khóa (`TILE_ART`, `AVATARS`) mà không đụng code game.
- Font tiêu đề tạm chọn **Playfair Display** (có chân, tương phản nét kiểu bút lông, đủ dấu tiếng Việt). Đổi ở biến `--font-title` trong `styles.css`. Mục "Chọn font tiêu đề" trong GDD vẫn để bạn quyết.
- Âm thanh tổng hợp bằng Web Audio (không cần file): xúc xắc trong bát, còi CSGT, chuông xe đạp, "ting ting", trống hội, pháo hoa; thêm tiếng lật thẻ và tiếng gõ mõ khi đến lượt mình. Nút tắt tiếng nhớ lựa chọn. Trình duyệt chỉ phát sau lần bấm đầu tiên.
- Mobile: bàn cờ phóng to / thu nhỏ (1×–2,5×, cuộn được), panel người chơi / nhật ký / chat thành ngăn kéo bên dưới.
- Tôn trọng `prefers-reduced-motion` (tắt hoạt ảnh).

## 2D + 3D (góp ý sau khi chơi thử)

- Bàn cờ, thẻ, bảng điều khiển vẫn là 2D. Một lớp WebGL (three.js 0.170) trong suốt phủ lên bàn cờ, vẽ **nhân vật 3D** và **nhà / khách sạn 3D** đứng đúng trên ô (vị trí lấy từ ô 2D, chiếu xuống mặt phẳng nhìn nghiêng 55°).
- Nhân vật 3D low-poly kiểu Đông Hồ (tô màu phẳng + viền mực), mỗi người một phụ kiện: vương miện (Vin), mũ bảo hiểm đỏ + khẩu trang (Ninja), mũ xanh (Grab), điện thoại (Idol), cờ (Cò đất), mũ chóp tím (Tarot), mũ tốt nghiệp (SVBK), cặp táp (Nô lệ tư bản). Đế quân mang màu người chơi.
- Dễ nhận ra quân của mình: quân của bạn to hơn, có mũi tên + nhãn "BẠN" lơ lửng; người đang đến lượt có vòng vàng nhấp nháy; quân nhảy từng ô theo đường đi (vào tù / thẻ đi xa thì nhảy thẳng).
- Mua đất / xây nhà / lên khách sạn: bảng nổi giữa bàn với mô hình 3D xoay (mảnh đất có nhà + cờ màu người mua, nhà ống, tòa cao tầng) trong khoảng 2,4 giây; nhà trên bàn mọc lên có hiệu ứng nảy.
- Màn hình chọn nhân vật có xem trước nhân vật 3D.
- Máy không có WebGL: tự dùng lại quân cờ và nhà 2D như trước.

## Góp ý chơi thử lần 2

- **Ô xuất phát** đổi tên thành **Hoàng thành Thăng Long** (thay Cửa Ô Quan Chưởng). Không dùng "Khải Hoàn Môn" vì đang là chuyện thời sự gây tranh cãi. Để không trùng, thẻ CH17 đổi tên thành "Dâng hương Văn Miếu trước kỳ thi" (hiệu ứng giữ nguyên: đi đến Văn Miếu); CH02, CD15 đổi "Cửa Ô" → "Hoàng thành".
- **Chọn nhân vật**: tối đa 10 phút mỗi người (`characters.json` → `pickTimerSec: 600`). Người mất kết nối / bot vẫn chọn ngay.
- **Rút thẻ có bước lật** (thay đổi so với GDD 4.5 "thực hiện ngay"): thẻ rút ra úp giữa bàn, người rút bấm để lật, hết 8 giây thì tự lật (`config.json` → `revealCardSec`). Hiệu ứng thẻ chỉ áp dụng sau khi lật; lá bài úp không gửi cho client nào. Nghiện Tarot vẫn rút 2 chọn 1 (đó là bước tương tác của Tarot).
- **Trả tiền thuê bằng nút** (thay đổi so với GDD 4.4 "thu tự động"): dừng ở đất người khác thì hiện nút "Trả tiền"; hết 15 giây tự trả (`payRentSec`). Ăn vạ của Ninja Lead nằm ngay trong bước này.
- **Hoạt cảnh**: xúc xắc 3D rơi giữa bàn (~1,1 giây) rồi quân mới đi; quân đi đủ đường (kể cả khi thẻ đưa đi); vào ô CSGT thổi còi thì đi tới ô 30, dừng với đèn còi xanh đỏ + bảng "CSGT thổi còi!" + tiếng còi, rồi mới bị đưa sang Bãi giữ xe. Nút quyết định, thẻ, bảng mua nhà chỉ hiện khi quân đã tới nơi.
- **Tiền thay đổi**: số "−… tỷ" (đỏ) / "+… tỷ" (xanh) kèm tên người và lý do bay lên trên quân cờ, và hiện cạnh tiền trong danh sách người chơi (dòng người bị trừ rung nhẹ).
- **Xây nhà**: cửa sổ Tài sản có mục "Khi nào được xây nhà?" và ghi lý do từng ô chưa xây được (engine `whyCantBuild`).

## Góp ý chơi thử lần 3

- **Xúc xắc bị lệch**: lỗi ghép phép quay — xoay ngang và xoay lật mặt nằm chung một Euler làm mặt 2 và 5 bị nghiêng, nhìn thấy số khác. Giờ tách hai lớp (ngoài chỉ xoay ngang, trong chỉ lật mặt), có test cho mọi mặt × mọi góc. Thêm dòng chữ lớn "X tung 3 + 4 = 7" (và "Đôi! Được tung tiếp"); xúc xắc tự biến mất sau ~3 giây để không lẫn với lượt sau.
- **Thời gian suy nghĩ**: mở **Tài sản** → đồng hồ của người đang phải quyết định được cộng thêm 2 phút (`assetsExtraSec`, một lần mỗi quyết định). Mở **Giao dịch** → đồng hồ đó tạm dừng cho đến khi đóng cửa sổ; đề nghị giao dịch gửi tới người đang mở Giao dịch cũng không tự hủy.
- **Tải lại trang bị văng ra**: trên Render, proxy chưa báo socket cũ đã đóng nên server từ chối nối lại bằng token. Mỗi tab giờ có một mã bí mật (chỉ server biết); tải lại trang thì vào lại phòng bằng mã đó, server trả lại đúng chỗ ngồi (kể cả khi bot đang chơi thay vì mất kết nối) và đóng kết nối cũ. Mở tab mới vẫn là người chơi mới.
- **Vào lại được nhưng bot vẫn chơi** (thay đổi so với GDD 7.2 "treo máy → bot đến hết ván"): nếu kết nối cũ bị kẹt hoặc trang văng ra, server vẫn tưởng người chơi đang ngồi, lượt của họ hết giờ liên tiếp nên bị tính là treo máy và bot nhận chỗ vĩnh viễn. Giờ chính người đó quay lại (vào lại bằng mã bí mật, bấm bất kỳ nút nào, hoặc nút "Tôi chơi tiếp" ở bảng quyết định) thì lấy lại quyền điều khiển, dù bot thay vì mất kết nối, treo máy hay đã bấm Rời phòng. Khi vắng mặt, bot vẫn chơi thay như cũ.
- **Nhà / khách sạn mang màu chủ đất**: mái nhà ống và thân tòa cao tầng (3D lẫn 2D dự phòng) theo màu người chơi, giống dấu chủ đất trên ô.

## Bàn cờ mở rộng 48 ô (cho 5–6 người)

- **Vì sao**: đo 400 ván bot/số người trên bàn 40 ô — 6 người chỉ có 4,7 ô sở hữu/người, bàn bán hết sau ~20 vòng, chỉ 53% ván có ai gom đủ nhóm. Bàn 48 ô có 35 ô sở hữu (5,8/người ở 6 người).
- **Dữ liệu**: `data/board-extended.json` (bàn 40 ô `board.json` giữ nguyên). Góc ở 0 / 12 / 24 / 36. Thêm 2 nhóm màu: **Xanh ngọc** (P23 Linh Đàm, P24 Văn Quán, P25 Nghĩa Đô — sau Nâu/Xanh nhạt) và **Tím** (P26 Khu đô thị Ciputra, P27 Tây Hồ Tây, P28 Làng đào Nhật Tân — sau CSGT, trước Xanh đậm); giao thông thứ 5 **T05 Metro Nhổn – Ga Hà Nội**; thêm 1 ô Cộng đồng (ô 39). Bản đầu thêm ô Hanoi Event thứ 3, nhưng mô phỏng cho thấy nhiều sự kiện làm Nghiện Tarot quá mạnh (+3,4 đ%) và Thiếu gia Vin quá yếu (dính EV10 nhiều hơn).
- **Kinh tế riêng của bàn** (khối `economy` trong file bàn, ghi đè `economy.json`): thuê giao thông 5 mức `25/50/90/150/220`; kho nhà 40 nhà / 15 khách sạn; **lương +40** (`goSalaryBonus`) cộng *thêm* vào mọi mức lương, kể cả lương riêng của nhân vật — nếu đặt thẳng lương 240 thì "lương 250" của Thiếu gia Vin gần như mất tác dụng (mô phỏng: −4,4 đ%).
- **Thẻ di chuyển** giờ ghi ô đích bằng mã (`"tile": "P22"`) thay vì số thứ tự, nên một bộ thẻ dùng được cho cả hai bàn.
- **Chọn bàn trong phòng chờ**: Tự động (mặc định — 48 ô khi có từ `extendedBoardFromPlayers` = 5 người lúc bắt đầu) / Tiêu chuẩn 40 ô / Mở rộng 48 ô. Bàn được ghi vào `config.board` của ván (log phát lại dùng đúng bàn).
- **Mô phỏng** (`--board extended`, 6.000 ván, 6 người): mọi nhân vật trong ±3 đ% trừ Thiếu gia Vin −3,1; ván kết thúc bằng phá sản 43% (bàn 40 ô: 34%). Người đi đầu thắng 27,5% (bàn 40 ô: 24%).

## Kỹ năng hồi lại (thay đổi so với GDD: "mỗi kỹ năng 1 lần/ván")

- **Luật**: dùng kỹ năng xong, kỹ năng hồi lại sau **3 lượt của chính người đó** (`characters.json` → `rules.skillCooldownRounds: 3`; đặt 0 là quay về 1 lần/ván). Kỹ năng có thể đặt thời gian hồi riêng (`skill.cooldownRounds`) hoặc không hồi (`skill.recharge: false`). Đếm lùi ở đầu mỗi lượt của người đó (lượt trong Bãi giữ xe cũng tính); hồi xong có dòng nhật ký "… hồi kỹ năng …". Bảng quyết định hiện "hồi lại sau N lượt nữa".
- **Mô phỏng** (`--patch {"rules":{"skillCooldownRounds":N}}`, 6.000 ván/ô, 4 người 40 ô và 6 người 48 ô): cho hồi đồng loạt sau 3 lượt mà không chỉnh gì thì Tài xế Grab +8,5 đ% (tung lại quá thường xuyên), Idol TikTok +4,7, còn Nghiện Tarot −5,3, Nô lệ tư bản −4,7 và hai nhân vật có kỹ năng không "dùng" được (Thiếu gia Vin, SVBK) tụt lại. Ván cũng dài hơn ~15%.
- **Cân bằng lại** (đã đưa vào `characters.json`):

| Nhân vật | Thay đổi |
|---|---|
| C01 Thiếu gia Vin | lương 250 → **260**; giảm giá Vinhomes/Vincom 20% → **30%**; Bố ơi cứu con tối đa 400 → **500**, hồi sau **4** lượt |
| C02 Ninja Lead | Ăn vạ hồi sau **4** lượt |
| C03 Tài xế Grab | ±1 bước tối đa 3 → **2** lần/ván; Chạy cuốc đêm hồi sau **6** lượt |
| C04 Idol TikTok | Bóc phốt hồi sau **5** lượt |
| C05 Cò đất | Tung tin quy hoạch hồi sau 3 lượt (mặc định) |
| C06 Nghiện Tarot | Giải hạn hồi sau **2** lượt; đất cấm bỏ Hồ Tây (P20), còn P08, P14 |
| C07 SVBK | Tốt nghiệp sau **4** lần qua Hoàng thành (từ 5), lương lên **260**; không hồi (tự kích hoạt) |
| C08 Nô lệ tư bản | tiền khởi đầu 1.600 → **1.750**; Xin nghỉ phép hồi sau 3 lượt |

- **Kết quả** (10.000 ván mỗi cấu hình, lệch tỉ lệ thắng, đ%): 4 người 40 ô — Vin +0,2, Ninja +2,0, Grab +1,9, TikTok +1,4, Cò đất +0,8, Tarot −2,9, SVBK −2,1, Nô lệ −1,5. 6 người 48 ô — tất cả trong ±2,5 **trừ Thiếu gia Vin −4,4**. Vin yếu riêng trên bàn 48 ô vì dựa vào lương mà vòng bàn dài hơn; bỏ thuế 300 của Vin trên bàn này kéo lên ~+1,3 đ% — cần anh/chị quyết định có cho nhân vật luật riêng theo bàn hay không.

## 4 nhân vật mới, bàn 56 ô cho 8 người, cân bằng lại toàn bộ

### Nhân vật mới (C09–C12)

- **C09 Con bạc** — tài xỉu dùng **3 xúc xắc riêng** (không đụng xúc xắc đi quân): 11–17 Tài, 4–10 Xỉu, ba mặt giống nhau = **bão**.
  - Nội tại *Liều ăn nhiều* (`gamble_payment`): khi mua đất của ngân hàng, nộp thuế, phạt Bãi giữ xe hoặc tiền thẻ (từ 50 tỷ) được chọn chơi: thắng trả bớt 30%, thua trả thêm 40% (phạt cao hơn thưởng như ý tưởng gốc), ra bão khỏi trả. Xác suất thắng 48,6% → trung bình đắt hơn ~2%, chủ yếu là may rủi. Mua đất chỉ được cược khi đủ tiền nếu thua. Không áp dụng cho tiền thuê.
  - Kỹ năng *Mở sòng* (`host_sicbo`): mọi đối thủ đặt Tài/Xỉu **cùng lúc** (chung một đồng hồ; hết giờ ai chưa đặt thì chọn ngẫu nhiên — trước đây đặt lần lượt từng người, bàn đông phải chờ lâu), Con bạc làm nhà cái; người thắng nhận 80% tiền cược, bão nhà cái ăn hết. Tổng tiền cược cố định **240 tỷ chia đều** (làm tròn lên hàng chục) — nếu mỗi người cược cố định thì bàn 8 người mạnh gấp đôi bàn 4 người (+10 đ%).
  - Điểm yếu: bắt đầu 1.400 tỷ.
- **C10 Thợ xây** — xây rẻ hơn 25%; *Tự tay xây* (`free_build`): xây 1 nhà miễn phí, được xây **"nhà chui"** (1 nhà) lên ô chưa đủ nhóm màu, tối đa 1 căn cùng lúc; bắt đầu 1.450 tỷ. Không giới hạn số nhà chui thì quá mạnh (+20 đ% ở bàn 6–8 người, vì cuối ván ô nào cũng có nhà).
  - Vì nhà chui, một nhóm màu có thể chia nhiều chủ mà có nhà: luật *"bán hết nhà trong nhóm trước khi thế chấp / giao dịch"* giờ chỉ xét **nhà của chính người đó** trong nhóm.
- **C11 F0 chứng khoán** — *cổ tức* 2% giá đất đang giữ (trừ đất thế chấp) mỗi lần qua Hoàng thành; *Bắt đáy* (`buy_mortgaged`): mua ngay 1 ô đối thủ đang thế chấp, trả họ giá thế chấp +10%, ô vẫn thế chấp (bản này đã thay: xem "Xây nhà dễ hơn, mua đất thế chấp"); điểm yếu: tiền thẻ ×1,3.
- **C12 Tổ trưởng dân phố** — miễn Phí gửi xe Phố cổ; *Họp tổ dân phố* (`collect_contribution`): các đối thủ góp tổng 20 tỷ cho tổ trưởng và 20 tỷ vào Quỹ (chia đều); điểm yếu: mỗi lần qua Hoàng thành góp 20 tỷ vào Quỹ.

### Bàn đại 56 ô (7–8 người)

- Thử bàn lục giác 60 ô trước, nhưng ô quá nhỏ và người chơi quen bàn vuông nên đổi sang **bàn vuông 56 ô** (`data/board-large.json`, mỗi cạnh 13 ô, góc ở 0 / 14 / 28 / 42).
- 41 ô sở hữu: thêm nhóm **Bạc** (P29 Phố Tràng Tiền, P30 Nhà hát Lớn, P31 Phố Phan Đình Phùng), nhóm **Mận** (P32 Phố Hàng Ngang, P33 Phố Hàng Đào), giao thông **T06 Bến xe Giáp Bát**; 3 Cơ hội, 3 Cộng đồng, 3 Event, 2 ô thuế. Thêm nhiều ô thẻ hơn làm Nghiện Tarot quá mạnh (+6 đ% ở bản thử 4+4 thẻ).
- Kinh tế riêng: lương ×1,2 (×1,35 cho kết quả cân bằng như nhau nhưng ván dài hơn), thuê giao thông 6 mức, kho 48 nhà / 17 khách sạn. Bàn 48 ô đổi từ "lương +40" sang **lương ×1,2**: lương riêng của nhân vật (Thiếu gia Vin, SVBK, Tài xế Grab) giờ co giãn theo độ dài vòng.
- Mỗi bàn có `maxPlayers` (40 và 48 ô: 6; 56 ô: 8); phòng tối đa 8 người. Chọn bàn Tự động: 2–4 người bàn 40 ô, 5–6 người 48 ô, 7–8 người 56 ô (`config.json` → `room.autoBoardFrom`).

### Thẻ chia theo số người

CH16 (khao cả xóm) và CD10 (sinh nhật) đổi từ "mỗi người 50 / 10" sang **tổng 150 / 30 chia đều** (làm tròn lên hàng chục): bàn 4 người giữ đúng con số cũ, bàn 8 người không còn mất/nhận gấp 2–3 lần.

### Chỉ số theo số người chơi (`byTableSize`)

Bàn 2–3 người chơi khác hẳn (2 người: 99% ván kết thúc bằng phá sản sau ~65 vòng). Ngay cả 8 nhân vật cũ đã lệch ±9 đ% ở bàn 2 người. Mỗi nhân vật có thể có chỉ số riêng cho vài cỡ bàn (`characters.json` → `byTableSize`), màn chọn nhân vật ghi "Chỉ số riêng cho bàn N người". Đang dùng cho bàn 2 và 3 người: Thợ xây (không nhà chui, giảm giá xây ít hơn), Tổ trưởng (góp ít hơn), Tài xế Grab (bỏ/giảm phạt lương), Nghiện Tarot (rút 2 chọn 1 cả Cộng đồng, thêm tiền), F0 (cổ tức 4%), Nô lệ tư bản, Cò đất, Idol TikTok, SVBK, Ninja Lead.

### Cân bằng lại 8 nhân vật cũ

Thiếu gia Vin lương 280, giảm 25% cho cả Vincom Bà Triệu; Nghiện Tarot rút 2 chọn 1 chỉ với Cơ hội, bỏ đất cấm, điểm yếu tiền thẻ ×1,2, Giải hạn hồi sau 3 lượt; Nô lệ tư bản khởi đầu 1.800.

### Kết quả kiểm chứng (seed mới 2026, chưa dùng khi chỉnh)

Lệch tỉ lệ thắng so với mức công bằng, điểm %:

| | 2 người | 3 | 4 | 5 (48 ô) | 6 (48 ô) | 7 (56 ô) | 8 (56 ô) |
|---|---|---|---|---|---|---|---|
| C01 Thiếu gia Vin | +1,9 | +2,2 | +1,0 | −0,4 | −0,7 | −1,3 | −1,9 |
| C02 Ninja Lead | +0,3 | +1,2 | +2,4 | +0,8 | −0,4 | −0,7 | −0,5 |
| C03 Tài xế Grab | +0,8 | −0,6 | +1,5 | +1,1 | +1,0 | −1,2 | −0,8 |
| C04 Idol TikTok | −3,3 | −0,1 | +1,2 | −0,7 | +0,2 | −0,2 | −0,1 |
| C05 Cò đất | +0,6 | −0,5 | +0,8 | +1,2 | −1,2 | +1,6 | +0,4 |
| C06 Nghiện Tarot | −1,7 | −0,7 | −2,5 | −1,5 | +0,5 | +2,0 | +2,1 |
| C07 SVBK | −0,3 | −0,5 | −1,2 | −1,1 | +1,4 | +0,3 | −1,0 |
| C08 Nô lệ tư bản | −2,1 | +0,4 | −0,5 | +0,8 | +0,0 | +0,8 | +1,2 |
| C09 Con bạc | +2,5 | −1,2 | −0,3 | −0,3 | +0,9 | +0,2 | +0,8 |
| C10 Thợ xây | −1,4 | +1,3 | −0,9 | −2,2 | −1,9 | −1,0 | −0,4 |
| C11 F0 chứng khoán | +0,1 | −0,9 | −2,9 | +0,2 | −0,7 | −0,5 | −0,5 |
| C12 Tổ trưởng dân phố | +2,7 | −0,6 | +1,5 | +2,0 | +0,6 | +0,1 | +0,7 |

20.000 ván ở 2–4 người, 15.000 ở 5–6, 12.000 ở 7–8 (bot theo GDD 7.4, nhân vật chia ngẫu nhiên). Tất cả trong ±3,3 đ%. (Cột 7–8 người chạy lại sau khi đổi sang bàn vuông 56 ô.)

### Chưa xử lý (đề xuất)

- **Lợi thế đi trước** lớn và tăng theo số người: người đi đầu thắng 34% ở bàn 4 người (công bằng 25%), 26% ở bàn 8 người (công bằng 12,5%). Có thể bù cho người đi sau (thêm tiền khởi đầu theo thứ tự) — cần anh/chị quyết.
- Ván 8 người kiểu Truyền thống dài (~160 vòng, ~1.280 lượt); nên gợi ý chơi chế độ Nhanh khi đông người.

## Thẻ mới, tiền khởi đầu bàn lớn, bảng nhân vật trong ván

### 16 thẻ mới (65 → 81)

- **Cơ hội**: CH18 theo hội nhóm "lùa gà" chứng khoán (trả 80), CH19 không đội mũ bảo hiểm — Nghị định 168 (trả 60), CH20 chốt lời đúng đỉnh (nhận 100), CH21 săn được vé concert ở Mỹ Đình (đi đến Mỹ Đình).
- **Cộng đồng**: CD17 mua máy lọc không khí (trả 40), CD18 chơi pickleball (trả 30), CD19 clip review quán phở lên xu hướng (nhận 60), CD20 trúng Vietlott giải nhỏ (nhận 50).
- **Hanoi Event gắn với nhân vật**: EV33 công an phường triệt phá sòng tài xỉu (Con bạc nộp 150 vào Quỹ — được chơi tài xỉu với khoản phạt này), EV34 VN-Index lập đỉnh (F0 nhận 150), EV35 F0 bị gọi ký quỹ (F0 trả 120), EV36 mùa sửa nhà cuối năm (chủ nhà trả 15/nhà, 50/khách sạn cho Thợ xây), EV37 tổ dân phố vận động quỹ (mọi người góp 10 cho Tổ trưởng), EV38 KOL bị phạt vì quảng cáo sai sự thật (Idol TikTok trả 100), EV39 AQI vượt 300 (mọi người góp 20 vào Quỹ), EV40 công ty tăng lương cuối năm (Nô lệ tư bản nhận 100). Nhân vật không có trong ván thì thẻ dùng hiệu ứng thay thế (`fallback`).
- Hai loại hiệu ứng mới: `character_pays`, `character_gain`; `repairs_all` có thêm `toCharacter`.

### Tiền khởi đầu theo bàn

Lượng đất mỗi người ở bàn lớn không ít hơn (40 ô/4 người: 1.422 tỷ, 48 ô/6 người: 1.198, 56 ô/8 người: 1.137), nhưng đất bàn lớn đắt hơn và lương về chậm hơn tính theo lượt nên đầu ván mua được ít. `startingCashMultiplier` (làm tròn lên hàng chục, nhân cả tiền khởi đầu riêng của nhân vật): **×1,15 bàn 48 ô, ×1,3 bàn 56 ô** (1.500 → 1.950). Cân bằng nhân vật gần như không đổi, nhưng **lợi thế đi trước giảm rõ**: 8 người 26,5% → 18% (công bằng 12,5%), 6 người 27,8% → 23,6% (16,7%). Ván dài hơn ~6%. Bàn 40 ô giữ nguyên (×1,1 chỉ giảm 33,7% → 32,3%).

### Bảng nhân vật trong ván

Nút **Nhân vật** cạnh Tài sản / Giao dịch: nội tại, điểm yếu, kỹ năng của mọi người trong ván và trạng thái kỹ năng (sẵn sàng / hồi lại sau N lượt), các nhân vật còn lại xếp bên dưới. Con số đúng theo bàn (lương, tiền khởi đầu "trên bàn này") và số người (ghi "Chỉ số riêng cho bàn N người"). Màn chọn nhân vật cũng hiện số theo bàn sẽ chơi.

### Chỉnh thêm sau khi có thẻ mới

Bàn 2 người: Tổ trưởng góp tổng 10 + 10, SVBK tốt nghiệp sau 3 lần lương 280, Idol TikTok thưởng 30% (thẻ ×1,2). Bàn 5 người: Tài xế Grab ±1 bước tối đa 1 lần/ván.

### Kiểm chứng (seed 77)

| | 2 người | 3 | 4 | 5 (48 ô)* | 6 (48 ô) | 7 (56 ô) | 8 (56 ô) |
|---|---|---|---|---|---|---|---|
| C01 Thiếu gia Vin | +1,1 | +2,4 | +1,5 | +0,5 | −0,3 | −1,3 | −1,6 |
| C02 Ninja Lead | +0,9 | +1,8 | +2,4 | +2,2 | +0,7 | −0,5 | +0,0 |
| C03 Tài xế Grab | +1,5 | +0,7 | +0,6 | +0,1 | +2,1 | +1,3 | +1,4 |
| C04 Idol TikTok | −2,5 | −2,1 | +0,4 | −0,3 | −1,0 | −0,1 | −0,7 |
| C05 Cò đất | +0,5 | −2,1 | +1,6 | +1,0 | +0,1 | +0,4 | +0,1 |
| C06 Nghiện Tarot | −1,6 | −0,9 | −3,1 | −2,5 | −0,2 | +1,3 | +1,4 |
| C07 SVBK | +1,8 | −0,4 | −2,2 | +0,2 | +1,1 | −0,4 | −0,0 |
| C08 Nô lệ tư bản | −1,0 | +1,1 | −0,2 | −0,3 | −0,7 | −0,5 | −0,6 |
| C09 Con bạc | +1,3 | −0,8 | −1,6 | +0,2 | −0,0 | −0,4 | +0,9 |
| C10 Thợ xây | +0,1 | +1,8 | +0,6 | −1,8 | −1,0 | −0,8 | −0,8 |
| C11 F0 chứng khoán | −0,5 | −1,9 | −2,1 | −0,4 | −1,6 | +0,1 | −0,9 |
| C12 Tổ trưởng dân phố | −1,6 | +0,4 | +2,2 | +1,1 | +0,8 | +0,9 | +0,7 |

20.000 ván ở 2–4 người, 15.000 ở 6, 12.000 ở 7–8; *cột 5 người chạy lại 25.000 ván sau khi chỉnh Tài xế Grab. Người đi đầu thắng: 40% / 32,5% / 33,5% / 28,1% / 23,6% / 21,5% / 18,1% (công bằng 50 / 33 / 25 / 20 / 16,7 / 14,3 / 12,5%).

## Giá và tiền thuê theo tần suất dừng chân, chế độ đội, bốc thăm nhân vật, cờ cắm đất

### Tính lại giá và tiền thuê từng ô

Đo bằng bot: với mỗi nhóm, **tổng tiền thuê thu được / tổng tiền bỏ ra (mua đất + xây nhà)** qua cả ván. Con số này gộp sẵn tần suất dừng chân (ô sau Bãi giữ xe, ô bị thẻ dịch chuyển tới…), độ khó gom đủ nhóm và thời gian kịp xây. Trước khi chỉnh, nhóm lệch xa nhất so với trung vị là:

| Bàn | Trước | Sau (seed kiểm chứng 7700, chưa dùng khi chỉnh) |
| --- | --- | --- |
| 40 ô, 4 người | Xanh lá −40%, Vàng −25%, Đỏ −22% | Xanh lá −19%, các nhóm khác trong ±10% |
| 48 ô, 6 người | Giao thông +38%, Xanh đậm +34%, Xanh lá −34% | Xanh lá −15%, các nhóm khác trong ±13% |
| 56 ô, 8 người | Giao thông +67%, Tiện ích +59%, Bạc −28% | Tiện ích +12%, các nhóm khác trong ±8% |

Cách chỉnh (lặp mô phỏng, mỗi bàn 8 vòng × 1.500–3.000 ván, rồi kiểm chứng bằng seed khác):
- **Tiền thuê** mỗi nhóm nhân cùng một hệ số cho mọi mức (đất trống → khách sạn), giới hạn −10% đến +30% để bậc giá không bị đảo.
- Nhóm vẫn lời ít khi tiền thuê đã +30% (Đỏ, Vàng, Xanh lá, Tím, Bạc): **giảm giá xây nhà** thay vì giảm giá đất, nên giá đất vẫn tăng dần theo vòng bàn.
- Nhóm 2 ô cuối bàn (Xanh đậm; thêm Mận ở bàn 56 ô) gom đủ bộ quá dễ nên lời nhiều nhất. Không hạ tiền thuê, mà giữ chúng là **đất vàng thu thuê cao nhất bàn** và tăng giá đất / giá xây nhà (bàn 56 ô: 340–360 tỷ một căn).
- **Giao thông và tiện ích** ở bàn lớn (5–6 bến) hạ tiền thuê 15–30%. Riêng bàn 56 ô tăng thêm giá mua (bến 250, tiện ích 180).

Bàn 2 người không dùng để chỉnh: ván ngắn, ít nhóm được xây, trung vị lợi nhuận chỉ 0,38 nên tỉ lệ lệch không có nghĩa.

Cân bằng nhân vật sau khi đổi giá (seed 77; 12.000 / 10.000 / 8.000 / 6.000 / 6.000 / 5.000 / 5.000 ván; sai số 95% ±2,2 → ±1,0 điểm):

| | 2 người | 3 | 4 | 5 (48 ô) | 6 (48 ô) | 7 (56 ô) | 8 (56 ô) |
|---|---|---|---|---|---|---|---|
| C01 Thiếu gia Vin | +1,9 | +3,2 | +1,4 | +1,6 | +0,2 | −0,6 | −2,1 |
| C02 Ninja Lead | +1,4 | +0,9 | +2,5 | +1,2 | +0,4 | −0,5 | −1,0 |
| C03 Tài xế Grab | +1,3 | +0,1 | −0,4 | −0,4 | +1,7 | +0,9 | +0,3 |
| C04 Idol TikTok | −2,0 | −2,6 | +0,4 | +0,6 | −0,9 | −1,1 | −0,8 |
| C05 Cò đất | +1,5 | −0,3 | +1,6 | +0,9 | −0,9 | −0,4 | +0,3 |
| C06 Nghiện Tarot | −0,6 | −1,0 | −2,1 | −3,5 | −0,3 | +0,2 | +2,3 |
| C07 SVBK | +1,2 | −0,8 | −1,4 | +0,8 | +0,9 | −0,2 | −0,0 |
| C08 Nô lệ tư bản | +0,9 | +1,3 | −0,4 | −1,4 | −0,3 | +0,6 | +0,5 |
| C09 Con bạc | −1,3 | −0,3 | −1,4 | +0,2 | +0,2 | −0,0 | +0,1 |
| C10 Thợ xây | −1,8 | +0,4 | −0,1 | −0,1 | −0,5 | +0,7 | +0,5 |
| C11 F0 chứng khoán | −0,1 | −2,2 | −2,5 | −0,5 | −1,2 | −1,7 | −1,6 |
| C12 Tổ trưởng dân phố | −2,4 | +1,2 | +2,6 | +0,5 | +0,6 | +2,1 | +1,6 |

Người đi đầu thắng: 39,6% / 32,7% / 33,6% / 29,6% / 25,3% / 24,0% / 20,3%, gần như cũ. Nghiện Tarot ở bàn 5 người (−3,5) là điểm yếu nhất, theo dõi thêm.

### Chế độ đội

Chủ phòng chọn 2, 3 hoặc 4 đội (Rồng, Phượng, Lân, Quy). Người chơi tự bấm "Vào đội", chủ phòng có nút xáo đều. Ván chỉ bắt đầu khi đội nào cũng có người và các đội lệch nhau tối đa 1 người. Luật:
- Ví tiền và đất của ai người nấy giữ. **Tiền không bao giờ chuyển giữa đồng đội**: vào đất đồng đội thì miễn thuê. Thẻ "trả mỗi người" / "thu của mỗi người" chỉ tính đối thủ, và tổng tiền chia cho số đối thủ. Kỹ năng Họp tổ, Mở sòng chỉ áp vào đội khác. Bóc phốt không nhắm được đồng đội. Thẻ thu tiền về cho một nhân vật thì đồng đội của người đó được miễn, riêng tiền sửa nhà thì đồng đội nộp cho ngân hàng.
- Giao dịch **giữa các đội** (xem mục Giao dịch đội bên dưới); đồng đội không giao dịch với nhau.
- Thứ tự lượt: tung xúc xắc như cũ, rồi **xếp xen kẽ các đội**. Đội có người tung cao nhất đi trước; trong đội giữ thứ tự tung.
- Thắng: **đội cuối cùng còn người chưa phá sản**. Hết giờ (chế độ Nhanh) thì cộng tài sản những người còn trụ của mỗi đội. Bảng xếp hạng xếp theo đội, trong đội theo tài sản.

### Bốc thăm nhân vật

Cấu hình phòng "Chọn nhân vật: Bốc thăm ngẫu nhiên": thứ tự lượt do xúc xắc quyết định như cũ, còn nhân vật thì máy bốc lần lượt cho từng người, mỗi lần cách nhau 1,2 giây (`timers.drawRevealSec`), không ai được chọn. Ở chế độ chọn bình thường, người đang đến lượt chọn có thêm nút **Chọn ngẫu nhiên**.

### Cờ cắm đất

Chấm màu nhỏ ở góc ô được thay bằng **lá cờ cán tre** mang màu người chủ, kèm viền và nền ô ngả màu chủ đất. Đất đang thế chấp thì cờ rủ, có gạch chéo. Cờ to theo kích cỡ ô (10–22px).


### Sửa lỗi bot gửi đi gửi lại một đề nghị giao dịch

Server hỏi bot theo thứ tự ghế, nên bot đề nghị đổi đất cho một người ngồi sau nó sẽ được hỏi lại trước khi người kia kịp trả lời. Kết quả là nó gửi lại đúng đề nghị đó liên tục cho đến hết đồng hồ lượt (test với số liệu giá mới làm lộ ra lỗi này). Giờ bot chờ khi còn đề nghị đang mở, và mỗi lượt chỉ đề nghị mỗi người một lần (`turn.offeredTo`).

## Kỹ năng Mở sòng, Họp tổ nặng tay hơn; Bố ơi cứu con theo bàn

Ở bàn đông, Mở sòng và Họp tổ chia một tổng nhỏ cho nhiều đối thủ, nên mỗi lần dùng chỉ được vài chục tỷ: bàn 8 người, Họp tổ được ~21 tỷ, Mở sòng lời trung bình ~35 tỷ. Bấm vào mà gần như không thấy gì. Hướng sửa: tăng tổng tiền cho kỹ năng có cảm giác, rồi bù bằng thời gian hồi, hoa hồng hoặc điểm yếu.

| | Trước | Sau |
| --- | --- | --- |
| **Mở sòng** (Con bạc) | tổng cược 240, người thắng nhận 80%, hồi 3 lượt | **tổng cược 560**, người thắng nhận 90%, hồi 4 lượt. Bàn 2 người: 240 / 80% / 3 lượt; bàn 3 người: 320 / 80% / 3 lượt; bàn 4 người: người thắng nhận 85% |
| **Họp tổ dân phố** (Tổ trưởng) | 20 cho mình + 20 vào Quỹ, hồi 3 lượt | **45 cho mình + 20 vào Quỹ**, hồi 5 lượt. Bàn 2–3 người: 35 + 10/15; bàn 4 người: 40 + 20 |
| Điểm yếu Tổ trưởng | góp 20 vào Quỹ mỗi lần qua ô Xuất phát | **góp 40** |
| **Bố ơi cứu con** (Thiếu gia Vin) | tối đa 500 ở mọi bàn | tăng như tiền khởi đầu (`scaleWithBoard`): **500 / 580 / 650** ở bàn 40 / 48 / 56 ô |

Mỗi lần dùng ở bàn 8 người: Mở sòng mỗi đối thủ cược 80 tỷ (cả bàn 560), Họp tổ mỗi đối thủ góp 7 + 3 tỷ (được 49 tỷ). Mô tả kỹ năng trong game ghi luôn con số này theo số người ở bàn. Bố ơi cứu con ghi rõ chỉ cứu khi đã bán hết nhà, thế chấp hết đất mà vẫn thiếu.

Thử 4 bộ số trên seed 901 trước khi chọn. Riêng việc tăng tổng cược mà giữ hoa hồng 20% làm Con bạc +5 điểm % ở bàn 5–6 người, nên hạ hoa hồng. Cược lớn ở bàn 2–3 người thì Con bạc thua (−7), nên bàn nhỏ giữ mức cũ. Kiểm chứng (seed 77; 12.000 / 10.000 / 8.000 / 6.000 / 6.000 / 5.000 / 5.000 ván):

| | 2 người | 3 | 4 | 5 (48 ô) | 6 (48 ô) | 7 (56 ô) | 8 (56 ô) |
|---|---|---|---|---|---|---|---|
| C01 Thiếu gia Vin | +1,9 | +2,8 | +2,2 | +1,1 | −0,5 | −0,7 | −1,3 |
| C02 Ninja Lead | +1,2 | +0,8 | +1,4 | +0,2 | −0,2 | −0,1 | −0,3 |
| C03 Tài xế Grab | +0,5 | +1,0 | −0,5 | −0,6 | +0,8 | +1,1 | +0,1 |
| C04 Idol TikTok | −2,2 | −2,1 | +0,6 | −0,2 | −0,7 | −1,1 | −0,5 |
| C05 Cò đất | +1,0 | −1,1 | +1,1 | −0,1 | +0,2 | −0,4 | −0,4 |
| C06 Nghiện Tarot | −0,9 | −1,0 | −2,8 | −1,2 | −0,9 | +0,8 | +2,0 |
| C07 SVBK | +1,2 | +0,3 | −1,3 | +1,0 | +1,3 | +1,0 | −0,9 |
| C08 Nô lệ tư bản | +0,3 | +1,7 | −0,2 | +0,4 | −0,2 | +0,3 | +0,3 |
| C09 Con bạc | −1,6 | +0,1 | +0,0 | −0,2 | +1,0 | −1,0 | +0,5 |
| C10 Thợ xây | −2,4 | +0,4 | +0,2 | −0,6 | −0,8 | +0,7 | +0,3 |
| C11 F0 chứng khoán | −0,9 | −2,1 | −2,0 | −0,6 | −1,1 | −0,8 | −0,4 |
| C12 Tổ trưởng dân phố | +1,7 | −0,5 | +1,3 | +0,7 | +1,2 | +0,1 | +0,7 |

Mọi nhân vật ở mọi cỡ bàn đều trong ±2,8 điểm % (trước đó ±3,5). Người đi đầu thắng: 39,6% / 32,7% / 33,9% / 28,5% / 25,5% / 24,2% / 20,1%.

## Mở sòng đặt cùng lúc, mã phòng trong ván, thanh nút cố định

- **Mở sòng**: `sicboBet` không còn `player` (người đang đặt) mà có `waiting` — danh sách người chưa đặt. Mọi đối thủ đặt cùng lúc theo thứ tự bất kỳ; người cuối cùng đặt xong thì tung ngay. Một đồng hồ chung (`timers.sicboBetSec`); hết giờ, ai chưa đặt được chọn ngẫu nhiên (nhật ký ghi "hết giờ, chọn ngẫu nhiên"). `actorOf` trả `null` như lúc đấu giá, bot của từng ghế tự đặt phần mình.
- **Mã phòng trong ván**: góc trên thanh bên hiện mã phòng; bấm vào để chép link mời. Trước đây khóa giữ ghế chỉ sống trong một tab, nên đóng tab rồi nhập lại mã chỉ được vào xem. Nay trình duyệt nhớ khóa ghế theo mã phòng (`hanoi-monopoly:seats`, 10 phòng gần nhất, chỉ ghi khi thật sự có ghế). Nhập lại mã thì client thử `reclaim` trước; server chỉ trả ghế khi ghế đó đang mất kết nối hoặc đã giao cho bot, nên không bao giờ giật ghế của một tab khác còn mở. Vào từ máy hoặc trình duyệt khác thì vẫn chỉ xem được.
- **Thanh nút**: Tài sản · Giao dịch · Nhân vật nằm riêng một hàng lưới 3 cột, không chung hàng với đồng hồ nên không bao giờ bị đẩy xuống dòng. Đồng hồ khi chật thì cắt bớt chữ, luôn giữ số giây. Người đã phá sản / khán giả thấy hai nút đầu bị mờ thay vì biến mất.

## Hướng dẫn người mới, hình mua đất

- **Hướng dẫn người mới** (`client/src/lib/tutorial.ts`, chữ ở `i18n/vi.ts` → `tutorial.tips`): 28 mẹo, mỗi mẹo có điều kiện theo trạng thái ván và thứ tự ưu tiên. Việc phải trả lời ngay (mua đất, trả thuê, đấu giá, rút thẻ, tài xỉu, thiếu nợ, đề nghị giao dịch) xếp trước; sau đó là chào mừng, tung xúc xắc, rồi lời khuyên theo tiến độ (đủ nhóm thì chỉ Tài sản để xây, thiếu 1 ô thì gợi ý Giao dịch, ít tiền thì giải thích thế chấp, dư tiền thì chuộc…). Bảng Tài sản và Giao dịch có mẹo riêng khi mở lần đầu.
  - Mỗi lần chỉ hiện một mẹo, ở thanh bên ngay trên khung quyết định. Nút được nhắc tới nhấp nháy (thuộc tính `data-coach`). Mẹo mất hẳn khi bấm "Đã hiểu", hoặc khi người chơi đã làm điều nó hướng dẫn (đã hiện ít nhất 1,5 giây rồi tình huống qua đi) — nên người mới chơi theo là tự tiến.
  - Bật/tắt ở trang chủ, phòng chờ và nút 🎓 trong ván; lưu trong trình duyệt. **Mặc định bật** với trình duyệt chưa chọn lần nào — người mở link mời lần đầu là người mới. "Xem lại hướng dẫn từ đầu" xóa các mẹo đã xem.
  - Server biết ai bật (`learner`): cả bàn thấy dấu 🎓 cạnh tên, và người đó được thêm `timers.learnerExtraSec` (10 giây) cho mỗi quyết định — vừa đọc mẹo vừa bấm. Đồng hồ lượt 90 giây không đổi.
- **Hình mua đất**: mô hình 3D lúc mua trước đây có một căn nhà, dễ hiểu nhầm là được tặng nhà. Nay là mảnh đất trống có hàng rào, cột mốc và lá cờ màu người mua (giống cờ cắm trên ô), chữ ghi "mua đất … (đất trống)". Giao thông / tiện ích vẫn ghi "mua …".

## Đội tính chung nhóm màu, Du lịch, Con bạc nhẹ tay hơn, rà soát chế độ Nhanh / Đội

- **Chế độ đội — nhóm màu chung**: `ownsFullGroup` tính cả đất của đồng đội. Cả đội giữ đủ nhóm thì tiền thuê đất trống ×2, và mỗi người xây trên ô của mình. Xây đều tính trên cả nhóm (kể cả ô đồng đội), và một ô đang thế chấp trong nhóm chặn xây cả nhóm. Mỗi người chỉ thế chấp, chuộc, bán nhà trên ô của mình; thế chấp chỉ cần ô của mình trong nhóm không có nhà, để không ai bị kẹt vì nhà của đồng đội. Không được đem bán hay đổi ra ngoài một ô của nhóm đang có nhà (của bất kỳ ai trong đội).
  - Cờ và nhà trên bàn (2D và 3D) mang **màu đội**; bấm vào ô để xem chủ là ai. Tài sản hiện thêm ô của đồng đội trong cùng nhóm (chỉ xem) và số ô "x/y" tính cả đội.
  - Bot: bỏ "tặng ô cho đồng đội" (không cần nữa). Đề nghị của đồng đội được nhận trừ khi đòi tiền quá tay; đề nghị của đối thủ chỉ nhận khi giúp *đội* đủ nhóm.
- **Nô lệ tư bản — Du lịch** (`travel`, hồi 10 lượt): thay cho tung xúc xắc, chọn một ô bất kỳ trên bàn (bấm vào ô). Quân đi tới đó (qua Hoàng thành vẫn nhận lương), ô được xử lý như sau một lần tung. Không dùng ở Bãi giữ xe, không dùng sau khi đã tung. Dừng ở Tiện ích khi lượt này không có xúc xắc thì tung 2 xúc xắc mới để tính tiền. Bot đi Du lịch khi có ô chưa chủ giúp nó gần đủ hoặc đủ nhóm mà vẫn giữ được vốn.
  - Du lịch rất mạnh: với vốn cũ (1.800) C08 thắng hơn mức công bằng 10–14 điểm %, và càng đông người càng mạnh. Vốn khởi đầu vì thế giảm theo cỡ bàn: 1.700 / 1.550 / 1.350 / 1.300 / 1.200 / 1.150 / 1.100 cho 2–8 người — hợp với tên "Nô lệ tư bản". Kỹ năng cũ Xin nghỉ phép (`free_jail_exit`) vẫn còn trong engine, không nhân vật nào dùng.
- **Con bạc nhẹ tay hơn**: trong mô phỏng Con bạc không mạnh (bot ít khi liều), nhưng khi người chơi thật thì cảm giác quá lời — nhất là trúng bão được khỏi trả tiền mua đất, và mở sòng ở bàn ít người. Thay đổi: Liều ăn nhiều thắng chỉ bớt **25%** (trước 30%), ra bão chỉ bớt **một nửa** (trước khỏi trả); Mở sòng tổng cược **480** (trước 560), bàn 2 người 200 (trước 240), 3 người 280 (trước 320); vốn 1.450 (trước 1.400) để không quá yếu.
- **Thợ xây**: ở bàn 2–3 người "nhà chui" bị tắt (`anyTile: false`), nên mua đất chưa đủ nhóm rồi bấm Tự tay xây chỉ thấy "Chưa có ô phù hợp" — người chơi tưởng lỗi. Nay mọi cỡ bàn đều được xây 1 nhà chui (bàn nhỏ vẫn hồi lâu hơn). Khi không có ô nào, giao diện nói lý do (ví dụ "cần sở hữu đủ cả nhóm màu", "có ô trong nhóm đang thế chấp"). Danh sách ô lấy thẳng từ engine (`whyCantFreeBuild`) thay vì tự tính lại ở client.
- **Cân bằng sau thay đổi** (seed 78, 5.000–12.000 ván mỗi cỡ bàn): mọi nhân vật trong khoảng ±2,9 điểm % ở mọi cỡ bàn 2–8 người; C08 −0,7…+0,9; C09 −1,9…+0,2.

| | 2p | 3p | 4p | 5p | 6p | 7p | 8p |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C08 trước (vốn 1.800) | +11,6 | +13,6 | +11,2 | +10,1 | +9,5 | +12,9 | +11,8 |
| C08 sau | +0,2 | +0,9 | −0,2 | −0,5 | +0,5 | −0,7 | +0,4 |
| C09 sau | +0,2 | −0,7 | −0,2 | −1,9 | −0,3 | −1,6 | −0,4 |

- **Rà soát chế độ Nhanh / Đội / Nhanh + Đội**:
  - Ván Nhanh trước đây không cho biết khi nào hết giờ. Nay server gửi `quickEndsAt`; giữa bàn có "⏳ Ván Nhanh còn mm:ss" và điều kiện kết thúc (hết giờ, hoặc khi N người phá sản — chế độ đội ghi "đội có tổng tài sản cao nhất").
  - Bảng người chơi ở chế độ Nhanh / Đội có thêm tổng tài sản của từng người (cách tính điểm khi hết giờ). Chế độ Nhanh còn có thứ hạng #1, #2…; chế độ Đội có dòng tổng tài sản từng đội, đội còn trụ xếp trước.
  - Màn kết thúc ván ở chế độ đội có bảng tổng của từng đội.
  - Mô tả kỹ năng "mỗi đối thủ …" tính đúng số đối thủ (người đội khác) thay vì cả bàn.
  - Màn chọn nhân vật ghi rõ thứ tự lượt xen kẽ theo đội (số tung không xếp giảm dần nữa).
  - Điện thoại: dòng giải thích dưới đồng hồ Nhanh bị ẩn, để không đè lên lá bài giữa bàn.

## 5 nhân vật mới (C13–C17)

- **C13 Thánh săn sale** — *Săn sale* (`auction_discount`): thắng đấu giá chỉ trả 80% giá đã đặt. *Flash sale* (`flash_sale`, hồi 6 lượt): trong lượt mình, mua ngay một ô chưa có chủ ở bất kỳ đâu trên bàn với giá giảm 20% (bấm vào ô trên bàn cờ), không cần đi tới; vẫn tính là mua của ngân hàng (Cò đất ăn hoa hồng). Điểm yếu: vốn 1.400.
  - Sức mạnh thật của Flash sale không nằm ở giá giảm mà ở chỗ **mua từ xa đúng ô cuối cùng cho đủ nhóm**. Ở bàn 6–8 người ô đó bị tranh nhau, nên dù giảm giá 0% và chỉ dùng được 1 lần, C13 vẫn +3…+6 điểm %. Vì vậy ở bàn **5–8 người Flash sale không được mua ô làm mình đủ nhóm** (`completesGroup: false`; bàn 7–8 người còn giảm 15%, hồi 7 lượt). Bàn 2–4 người thì được (bàn 2 người giảm 30%, hồi 3 lượt, vốn 1.500; bàn 3 người giảm 25%, hồi 4 lượt) — nếu cấm cả ở bàn ít người thì C13 còn −5…−13 điểm %.
- **C14 Chủ trọ** — *Phòng trọ giá rẻ* (`rent_bonus_groups`): tiền thuê ở nhóm Nâu và Xanh nhạt cao hơn 50%. *Tăng giá phòng* (`raise_rent`): chọn một ô đất của mình, tiền thuê ô đó tăng thêm 25% mãi mãi (khi còn giữ ô), mỗi ô tối đa 2 lần. Hệ số tính sau bước ×2 đủ nhóm, trước thẻ ⏳ (GDD 4.4). Điểm yếu: nộp thuế cao hơn (250 / 150), trừ bàn 2 người (ở đó Chủ trọ đã −4 điểm %).
- **C15 Thầy phong thủy** — miễn các thẻ sửa nhà (CH15, CD14, EV03, EV25, EV36), vốn 1.650. *Dời nhà* (`move_house`, hồi 2 lượt): dời 1 nhà từ ô này sang ô khác của mình, miễn phí. Nhà rời đi như bán (bớt đều trên ô của mình, chỉ nhà, không khách sạn), đến nơi như xây (đủ nhóm, xây đều, không thành khách sạn). Kỹ năng chỉ có ích khi đã có nhà, nên với vốn thường Thầy phong thủy −4…−7 điểm %; bù bằng vốn và hồi nhanh.
  - Trước đây `immune_events` chỉ có tác dụng với vài loại thẻ (một xúc xắc, phạt nguội). Nay áp dụng chung: thẻ chỉ tác động người rút (trả tiền, sửa nhà, đi tới…) thì không có tác dụng với người miễn ("được miễn thẻ …" trong nhật ký); thẻ tác động cả bàn thì người miễn được bỏ qua như Giải hạn.
- **C16 Tín dụng đen** — cơ chế **vay** mới, khoản nợ nằm trên người vay (`debts`), bảng người chơi hiện "💸 nợ … ".
  - *Vay nóng* (`loan_shark`, nội tại): ai thiếu tiền trả một khoản (thuê, thuế, thẻ…) thấy nút "Vay nóng" cạnh thế chấp / phá sản: vay đúng phần thiếu (tối đa 300 tỷ, Tín dụng đen phải đủ tiền), trả 130%. Tín dụng đen không phải bấm gì. Không cho vay để trả chính Tín dụng đen (sẽ thành đảo nợ mãi).
  - *Giải ngân* (`forced_loan`, kỹ năng): ép một **đối thủ ngẫu nhiên** (không chọn được — người chơi góp ý: tránh cảm giác bị nhắm vào) nhận khoản vay 150 tỷ, phải trả lại 140% (210 tỷ); hồi 4 lượt. Trả 150% thì C16 +3…+6 điểm %, trả 130% thì −4…−5. Lúc đầu người dùng muốn chủ nợ chủ động chào vay, nhưng chờ ai đó thiếu tiền thì kỹ năng hiếm khi dùng được, nên kỹ năng là ép vay.
  - Trả nợ **tự động khi người vay qua Hoàng thành lần tới**, sau khi nhận lương và trước khi xử lý ô dừng. Không đủ tiền thì đó là một khoản nợ thường với Tín dụng đen (bán, thế chấp, hoặc phá sản — tài sản về tay Tín dụng đen). Người vay phá sản với người khác, hoặc Tín dụng đen phá sản, thì khoản vay mất. Tổng tài sản (chế độ Nhanh / Đội) tính khoản cho vay vào người cho vay và trừ vào người vay. Đồng đội không vay của nhau.
- **C17 Bác sĩ lạ** — miễn thẻ Khám bệnh định kỳ, máy lọc không khí, AQI 300 (CD11, CD17, EV39); vốn 1.650 (bàn 2 người 1.950, bàn 3 người 1.550); không có điểm yếu (bản đầu phải góp 20 tỷ mỗi vòng thì quá yếu). *Mở cổng* (`portal`, hồi 4 lượt): thay cho tung xúc xắc, đổi chỗ với một **đối thủ ngẫu nhiên** (không phải đồng đội, không ai đang ở Bãi giữ xe, không ai đứng cùng ô), rồi xử lý ô mới như vừa dừng ở đó. Không nhận lương; người bị đổi chỗ chỉ dời quân, không xử lý ô. Nút nằm cạnh "Tung xúc xắc" và mờ đi khi không có ai để đổi. *(Đã đổi: xem "Ví chung cho đội, Mở cổng chọn người" bên dưới.)*
  - Bot chỉ mở cổng khi giá trị trung bình các ô có thể tới hơn hẳn giá trị trung bình một lần tung (một lần tung còn đưa quân đi quanh bàn để nhận lương) — dùng bừa thì Bác sĩ lạ thua −18 điểm % ở bàn 2 người.
- Thẻ mới: **EV41** Công an triệt phá đường dây tín dụng đen (Tín dụng đen nộp 150 vào Quỹ; không có thì người rút nhận 30), **EV42** Mùa nhập học, phòng trọ cháy hàng (Chủ trọ nhận 120; không có thì mỗi người nhận 20).
- **Cân bằng 17 nhân vật** (seed 79, 7.500–16.000 ván mỗi cỡ bàn, khoảng tin cậy ±1,1…±2,3): mọi nhân vật trong ±3,2 điểm %; 5 nhân vật mới trong ±2,4.

| | 2p | 3p | 4p | 5p | 6p | 7p | 8p |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C13 Thánh săn sale | −1,6 | −1,3 | +0,7 | −2,2 | +1,2 | +0,5 | +1,2 |
| C14 Chủ trọ | −2,1 | −1,1 | −0,1 | +0,8 | +1,5 | +1,2 | +0,6 |
| C15 Thầy phong thủy | +0,2 | +0,4 | −1,5 | +0,3 | −0,9 | −0,6 | −1,9 |
| C16 Tín dụng đen | −2,4 | −1,2 | −0,6 | +0,6 | +1,8 | +0,4 | +1,3 |
| C17 Bác sĩ lạ | +1,7 | −1,7 | −0,2 | +0,6 | −1,2 | −0,1 | +0,5 |
| xa nhất trong C01–C12 | C05 +3,1 | C12 −2,9 | C06 −3,2 / C02 +3,1 | C12 +1,6 | C11 −2,5 | C09 −1,8 | C06 +1,4 |

## Kỹ năng chủ động cho mọi nhân vật, cân bằng riêng cho chế độ Nhanh / Đội, thêm 14 thẻ

- **Nhân vật không có kỹ năng chủ động**: Thiếu gia Vin (Bố ơi cứu con tự bật khi sắp phá sản) và SVBK (Tốt nghiệp tự bật) — người chơi không bao giờ phải quyết gì. Ninja Lead, Tài xế Grab, Nghiện Tarot có kỹ năng "phản ứng" (bật khi trả thuê / sau khi tung / khi rút Event) — vẫn là một quyết định của người chơi nên giữ nguyên.
  - **C01 Thiếu gia Vin — Mua đứt** (`buyout`): trong lượt mình, mua một ô **lẻ** của đối thủ (họ không giữ ô nào khác cùng nhóm, nhóm chưa có nhà, ô không thế chấp), trả chủ 150% giá đất; **không được mua ô làm mình đủ nhóm** (`completesGroup: false`). Bố ơi cứu con thành nội tại, mỗi ván cứu 1 lần (`bailoutUsed`).
    - Bản đầu cho mua cả ô làm đủ nhóm: +17…+31 điểm % ở bàn 4–8 người và chế độ Nhanh (chia đất đầu ván để lại rất nhiều ô lẻ). Chủ ô luôn được trả hậu, và chỉ ô lẻ mới bị mua, để không ai thấy mình bị "nhắm" mất nhóm đang gom.
  - **C07 SVBK — Săn học bổng** (`scholarship`): rút tối đa 60 tỷ từ Quỹ khuyến học; Quỹ trống hoặc tắt (chế độ Nhanh) thì ngân hàng cấp 30 (Nhanh 40). Bỏ nội tại Tốt nghiệp: giữ cả hai thì SVBK +3…+4; bản đầu (100 tỷ, hồi 4 lượt) +8…+20 vì Quỹ ở chế độ Truyền thống hầu như lúc nào cũng đầy.
- **Mô phỏng chế độ đội** (`sim --teams N`): ghế xen kẽ theo đội, thắng cùng đội, mức công bằng là 1/N. Lần chạy đầu làm lộ một lỗi: bot F0 dùng Bắt đáy theo luật cũ (chỉ xét nhà của chủ ô), engine theo luật đội (cả nhà của đồng đội) nên từ chối — bot đứng hình. Đã sửa bot theo đúng luật đội.
- **Số riêng theo chế độ** (`characters.json` → `byMode`): giống `byTableSize`, mỗi mục có `mode` (`quick` / `classic`), `teams` (true / false), `players` (tùy chọn); mọi mục khớp được áp lần lượt sau `byTableSize`. Màn chọn nhân vật và nút Nhân vật ghi "Chỉ số riêng cho chế độ Nhanh / Đội". Đo trước khi chỉnh (8.000 ván mỗi cấu hình):
  - Thợ xây +6…+11 ở chế độ Nhanh (đất chia sẵn ⇒ giảm giá xây và nhà chui rất lời) và +7…+10 ở đội 4 người (nhóm màu chung đầy đủ sớm).
  - Tài xế Grab, Cò đất, Ninja Lead +3…+6 ở đội 6–8 người; Tín dụng đen, Nghiện Tarot, F0, Con bạc −3…−7 ở chế độ Đội; F0 −4…−6 ở chế độ Nhanh.
  - Chỉnh: Thợ xây (Nhanh: giảm giá 5–15%, không nhà chui ở bàn 2–4; Đội 4 người: không giảm giá, hồi 8 lượt; Đội 6 người: giảm 10%), Thiếu gia Vin (Nhanh: lương 250, mua đứt 250%, hồi 8; Đội Truyền thống: hồi 4, bàn 6–8 lương 300 và hồi 3), SVBK (Đội: tối đa 100, hồi 4; Đội + Nhanh: ngân hàng cấp 60), F0 (cổ tức 5% ở Nhanh, 7% ở Đội), Nghiện Tarot (Nhanh / Đội: bỏ điểm yếu, rút 2 chọn 1 cả Cộng đồng; Đội còn vốn 1.700), Con bạc (vốn 1.550 Nhanh, 1.650 Đội), Tài xế Grab (Đội 6–8: chỉnh bước 1 lần/ván, hồi 9; Nhanh 4 người: lương 175), Cò đất (Đội 6–8: hoa hồng 5), Ninja Lead (Nhanh: hồi 3; Nhanh 8 người: bỏ phí phát thải, hồi 2), Nô lệ tư bản (Đội 4 người: hồi 13; bàn 3 người vốn 1.450), Thánh săn sale (bàn 3 người giảm 30%, hồi 3; Nhanh 5–8: giảm 15%; Đội 5–6: được mua ô đủ nhóm nhưng giảm 10%, hồi 20), Chủ trọ (bàn 2–3 người và Nhanh, Đội 4 người: không thuế cao; Nhanh và Đội 4 người hồi 3), Tín dụng đen (Đội: vốn 1.500, bàn 6–8 giải ngân 200 trả 150%; Nhanh 2–4: vốn 1.500).
- **Không có vay nóng giữa đồng đội**: đã thử cho đồng đội của Tín dụng đen vay không lãi, nhưng bỏ — người cùng đội vẫn chuyển tiền cho nhau bằng Giao dịch, luật này thừa.
- **Chủ trọ — khách sạn**: tiền Tăng giá phòng không tính khi ô đã lên khách sạn. Bot chỉ xây tối đa 3 nhà nên mô phỏng không thấy, nhưng người chơi thật dồn +50% vào khách sạn Hồ Gươm thì một lần dừng là 3.300 tỷ.
- **14 thẻ mới** (97 lá): Cơ hội CH22–CH26 (pháo hoa Hồ Tây, Metro mới, chợ đêm Long Biên, lỡ xe buýt lùi 2 ô, voucher ngày sale đôi), Cộng đồng CD21–CD24 (thưởng Tết dương lịch, phí quản lý chung cư, nhổ răng khôn — Bác sĩ lạ được miễn, định danh điện tử), Event EV43–EV47 (ngày hội 12.12 — Thánh săn sale nhận 120; mùa cúm — cả bàn trả Bác sĩ lạ 20; xem ngày động thổ — Thầy phong thủy nhận 100; Vành đai 4 thông xe — thuê nhóm Cam, Đỏ ×1,5 trong 1 vòng ⏳; treo cờ mừng đại lễ — mỗi người nhận 30).
- **Bot và Mua đứt**: bot chỉ mua đứt khi ô đó gần đủ bộ (ví dụ giao thông thứ 4). Một bản bot mua mọi ô lẻ với giá 150–250% làm Thiếu gia Vin tụt −6…−13 điểm % ở Nhanh / Đội — mua đắt chỉ đáng khi gần đủ nhóm.
- **Kết quả cuối** (seed 81 cho Truyền thống, 7.500–16.000 ván mỗi cỡ bàn; seed 505 cho các chế độ, 6.000–8.000 ván mỗi cấu hình; khoảng tin cậy ±1,2…±2,3): Truyền thống mọi nhân vật trong ±3,5 trừ Thiếu gia Vin bàn 3 người +4,2; Nhanh / Đội / Đội + Nhanh trong ±3,7 trừ Thiếu gia Vin Đội + Nhanh 6 người −4,4.

| | Q4 | Q6 | Q8 | Đội 4 (2×2) | Đội 6 (2×3) | Đội 6 (3×2) | Đội 8 (4×2) | Đội+Nhanh 4 | Đội+Nhanh 6 | Đội+Nhanh 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| lệch xa nhất | C07 +3,5 | C10 −3,6 | C13 +3,5 | C10 +2,8 | C13 +3,5 | C05 +2,5 | C01 −2,3 | C01 −2,9 | C01 −4,4 | C05 +3,6 |
| Thợ xây trước → sau | +10,7 → +0,3 | +9,9 → −3,6 | +11,3 → −3,2 | +8,8 → +2,8 | +5,9 → +2,5 | +1,8 → +0,3 | +0,5 → +1,1 | +11,2 → −0,1 | +4,7 → +0,2 | +3,3 → +1,8 |
| Tín dụng đen trước → sau | +0,0 → +1,3 | +1,2 → +0,6 | −1,5 → −0,2 | −1,9 → −0,4 | −4,1 → +2,9 | −6,5 → +0,9 | −5,1 → −1,1 | −3,1 → +0,2 | −5,5 → −0,3 | −5,6 → −1,5 |

## Ví chung cho đội, Mở cổng chọn người, bấm người chơi để xem vị trí

- **Ví chung** (luôn bật ở chế độ Đội): mỗi đội một ví, khởi đầu bằng tổng tiền khởi đầu của các thành viên. Mỗi thành viên vẫn có `cash` nhưng luôn bằng cả ví; engine cộng thay đổi của mọi thành viên vào ví sau mỗi bước (`syncTeamCash`, ví lưu ở `state.teamCash`), nên luật nào cũng chỉ cần trừ / cộng tiền của một người như cũ.
  - Ai trong đội cũng xây, bán nhà, thế chấp, chuộc mọi ô của đội (chủ ô vẫn giữ nguyên, cờ màu đội). Xây đều và bán đều tính trên cả nhóm của đội.
  - Thiếu tiền: bán / thế chấp được cả ô của đồng đội. Không xoay nổi thì **cả đội phá sản cùng lúc**: tiền, đất, thẻ ra tù của cả đội về chủ nợ (hoặc ngân hàng).
  - Xếp hạng khi hết giờ: ví tính một lần cho cả đội, cộng đất và khoản nợ của từng người.
- **Mở cổng** (Bác sĩ lạ): người dùng **chọn** đối thủ để đổi chỗ (không phải đồng đội, không ở Bãi giữ xe, không cùng ô); dùng được trước khi tung (thay cho lượt tung) hoặc sau khi tung (thêm một lần dừng). Bác sĩ lạ xử lý ô mới trước, rồi đối thủ **xử lý ô cũ của Bác sĩ lạ như vừa dừng ở đó**: trả tiền thuê (ví dụ đổi đối thủ về đúng nhà của mình), nộp thuế, rút thẻ, vào tù, ô trống thì được hỏi mua / đấu giá ngay trong lượt của Bác sĩ lạ. Không ai nhận lương. Bot chọn đối thủ có lợi nhất (ô mình tới + tiền thuê đối thủ trả cho mình).
- **Bấm vào người chơi** trong bảng người chơi: ô người đó đang đứng sáng lên 3 giây kèm tên, và bàn cờ cuộn tới ô đó nếu đang phóng to.
- **Đầu hàng** (`surrender`): rời ván bất cứ lúc nào, kể cả ngoài lượt mình, sau một bước hỏi lại. Không được khi đang có quyết định của chính mình chờ (mua đất, trả thuê, rút thẻ, đặt cược…), để không bỏ dở một bước giữa chừng; đang thiếu tiền (bảng xoay tiền) thì được — mọi thứ về tay chủ nợ ngay, không bán nhà trước. Không nợ ai: tiền về ngân hàng, đất trả về và đem đấu giá như phá sản với ngân hàng. Chơi đội mà đồng đội còn trụ: đất và thẻ ra tù chuyển cho một đồng đội, ví chung giữ nguyên. Đang đấu giá thì người đầu hàng ra khỏi danh sách trả giá (giá cao nhất của họ bị hủy).
- **Cân bằng lại sau khi đổi luật** (seed 505, 5.000–8.000 ván mỗi cấu hình, khoảng tin cậy ±1,2…±3,2):
  - *Bác sĩ lạ*: Mở cổng mới (chọn người, đối thủ xử lý ô, dùng sau khi tung) đẩy lên +20 điểm % ở bàn 2 người, +10 ở bàn 3 người, +6…+13 ở chế độ Đội. Chỉnh: vốn 1.500 mọi cỡ bàn (bỏ 1.950 / 1.550), hồi 8 lượt (bàn 3 người 10, chế độ Đội 14). Sau chỉnh: −2,7…+3,5.
  - *Ví chung* làm lệch chế độ Đội: điểm yếu "ít vốn" gần như mất tác dụng khi cả đội chung ví (Nô lệ tư bản +5…+8), Thánh săn sale +6 ở đội 6 người, Thiếu gia Vin −4…−6, Tín dụng đen −5. Chỉnh (chỉ chế độ Đội): Nô lệ tư bản vốn 1.100 (bàn 5–8: 1.000); Thánh săn sale đội 5–6 người giảm 30%, hồi 4, không mua ô làm đủ nhóm, Đội + Nhanh 4 người và 7–8 người giảm đấu giá còn 10% và vốn 1.250 / 1.200; Cò đất đội 6–8 bỏ hoa hồng, kỹ năng hồi 5; Thiếu gia Vin đội 6–8 lương 340, Đội + Nhanh lương 300, mua đứt 150% hồi 5; Tín dụng đen vốn 1.600, Đội + Nhanh giải ngân 200 trả 150%; F0 cổ tức 9%; SVBK Đội + Nhanh ngân hàng cấp 90; Idol TikTok đội 6–8 Bóc phốt hồi 7; Con bạc đội 4 người vốn 1.500.
  - Lưu ý khi chỉnh Thánh săn sale: ở bàn 4 người `byTableSize` cho Flash sale mua cả ô làm đủ nhóm; một mục `byMode` ghi `completesGroup: false` sẽ tắt quyền đó và kéo nhân vật xuống −10.
  - Kết quả cuối: mọi nhân vật trong ±3,7 ở mọi cấu hình, trừ Thiếu gia Vin bàn 3 người Truyền thống +4,3 (có từ trước, không đổi).

| | C2 | C3 | C4 | C6 | C8 | Q4 | Q6 | Q8 | Đội 4 | Đội 6 (2×3) | Đội 6 (3×2) | Đội 8 | Đội+Nhanh 4 | Đội+Nhanh 6 | Đội+Nhanh 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Bác sĩ lạ | −0,2 | +0,2 | −1,4 | −0,4 | +1,0 | −2,0 | −2,5 | −2,7 | +3,5 | +2,2 | +0,5 | −0,2 | +1,6 | +0,7 | −0,3 |
| Nô lệ tư bản | +0,1 | −1,1 | −1,9 | −0,2 | +0,7 | +0,5 | −1,2 | −0,1 | −1,2 | +1,9 | −0,4 | +1,3 | −0,4 | +0,4 | +1,3 |
| Thánh săn sale | −1,3 | −3,6 | +0,8 | +0,4 | +1,2 | +0,2 | +2,9 | +3,7 | +3,4 | −3,5 | −1,5 | +1,1 | +1,8 | +0,4 | −0,6 |
| lệch xa nhất | C11 −3,1 | C01 +4,3 | C06 −3,2 | C15 −2,4 | C04 −1,5 | C07 +3,5 | C10 −3,5 | C13 +3,7 | C13 +3,4 | C13 −3,5 | C03 +2,6 | C02 +2,5 | C10 −3,4 | C09 +3,1 | C07 +2,0 |

### Giao dịch đội, header, tên ô, hiệu năng bàn cờ

- **Giao dịch đội**: đồng đội đã chung ví, chung đất nên không giao dịch với nhau nữa (engine từ chối). Bảng Giao dịch ở chế độ đội liệt kê **các đội khác** ("Đội Phượng (tên các thành viên)") thay vì từng người. Mỗi bên đưa / đòi được đất và giấy tờ CH11 của **bất kỳ thành viên nào** trong đội; tiền đi từ ví chung.
  - Đề nghị gửi tới một thành viên của đội kia (ưu tiên người thật đang kết nối, không phải bot), nhưng **cả đội đều thấy** (kể cả số trên nút Giao dịch) và **ai trong đội cũng chấp nhận / từ chối được**. Người bấm chấp nhận đứng tên phần đất nhận về. Bên gửi: đồng đội của người gửi cũng hủy được đề nghị.
  - Đề nghị không tự hủy khi bất kỳ ai trong đội nhận đang mở bảng Giao dịch.
  - Một người đầu hàng mà đồng đội còn trụ: đề nghị đang mở của họ chuyển sang đồng đội nhận phần đất, không bị xóa.
  - Bot: gom đủ nhóm bằng cách đổi với cả đội đối phương (đất có thể nằm rải ở nhiều thành viên), đưa được cả đất của đồng đội.
- **Header bên phải** (mã phòng, đồng hồ, 🎓, 🔊, 🏳, Rời phòng) là một lưới cố định một dòng: đồng hồ đổi từ "1:23" sang "9s" hay biến mất giữa các lượt không còn đẩy các nút qua lại, "Rời phòng" không xuống dòng. Bảng hẹp thì ẩn chữ "Phòng" và nhãn đồng hồ ("Tung", "Quyết định"), giữ số giây.
- **Tên ô không bị quân che**: khi bật lớp 3D, tên ô được vẽ trên canvas, nền giấy hơi trong suốt; quân vẫn đứng nguyên chỗ cũ.
- **Hiệu năng / màn trắng**:
  - Lớp 3D chỉ vẽ khi có thứ đang chuyển động (xúc xắc, quân đi, nhà mọc lên); đứng yên thì dừng hẳn (trước đây vẽ 60 hình/giây liên tục). Bỏ hiệu ứng lắc lư / nhún nhảy lúc đứng yên.
  - Độ phân giải canvas tối đa 1,5× và tổng tối đa 3 triệu điểm ảnh (phóng to bàn cờ thì giảm tỉ lệ thay vì làm canvas to quá sức GPU). Khử răng cưa chỉ bật ở màn hình mật độ thấp; xin GPU chế độ tiết kiệm điện.
  - GPU mất context (nguyên nhân thường gặp của bàn cờ trắng xóa): hiện ngay quân 2D, sau 1,5 giây tạo lại canvas 3D (tối đa 3 lần).
  - Cờ cắm trên ô chỉ phấp phới 2 lần khi vừa cắm rồi đứng yên; trước đây mọi lá cờ (có bóng mờ) vẽ lại mỗi khung hình.
- **Cân bằng lại chế độ Đội sau khi đổi giao dịch** (seed 505): bot giờ đổi đất với cả đội đối phương nên gom đủ nhóm nhanh hơn, Thánh săn sale tụt ở đội 5–6 người (−8,8 / −5,4 / −4,5). Chỉnh: đội 5–6 người vốn 1.850 (Đội + Nhanh 5–6 người: 1.600). Sau chỉnh: −3,4 / +0,7 / +0,6. Các nhân vật khác ở chế độ Đội nằm trong khoảng ±4: lệch xa nhất là Thánh săn sale ở Đội + Nhanh 8 người (−3,8) và Thợ xây ở Đội + Nhanh 4 người (−4,0), sát khoảng tin cậy ±2,3, nên chưa chỉnh.

### Kho nhà lớn hơn, cả đội đầu hàng, hết ván về phòng chờ

- **Kho nhà / khách sạn của ngân hàng** (khi bật "Giới hạn số nhà"): cũ 32 / 12 (40 ô), 40 / 15 (48 ô), 48 / 17 (56 ô) — khoảng 1,5 nhà mỗi ô đất, bàn đông người hay hết nhà giữa ván. Mới: khoảng 2,2 nhà và 0,7 khách sạn mỗi ô đất:

  | Bàn | Ô đất | Nhà | Khách sạn |
  | --- | --- | --- | --- |
  | Tiêu chuẩn 40 ô | 22 | 48 | 16 |
  | Mở rộng 48 ô | 28 | 60 | 20 |
  | Đại 56 ô | 33 | 72 | 24 |

  Đủ để khoảng một nửa số ô đất cùng lúc có 4 nhà; vẫn còn giới hạn nên gom nhà để chặn đối thủ vẫn là một cách chơi.
- **Cả đội đầu hàng** (chế độ Đội): nút 🏳 có thêm "Đề nghị cả đội đầu hàng". Đồng đội thấy khung "X muốn cả đội đầu hàng (1/3 đồng ý)" với nút Đồng ý / Không. **Chỉ khi mọi đồng đội còn trụ đều đồng ý** thì cả đội rời ván: tiền và đất về ngân hàng (đất đem đấu giá), hoặc về chủ nợ nếu một thành viên đang thiếu tiền. Một người bấm Không (hoặc người đề nghị rút lại) là hủy đề nghị. Đồng ý xong mà một thành viên còn quyết định đang chờ (mua đất, rút thẻ…) thì đội đầu hàng ngay khi quyết định đó xong. Bot đứng thay một đồng đội thì đồng ý theo. Đầu hàng một mình vẫn như cũ.
- **Hết ván về phòng chờ**: ván kết thúc là cả phòng tự về phòng chờ cũ (giữ mã phòng, đội, người còn kết nối, kể cả người đang treo máy; chủ phòng rời thì người khác làm chủ). Bảng kết quả hiện đè lên phòng chờ, bấm "Về phòng chờ" để đóng. Bỏ nút "Chơi lại" của chủ phòng.
- Cân bằng sau khi tăng kho nhà (seed 505, đủ 15 cấu hình): gần như mọi nhân vật trong ±3,7. Vượt nhẹ: Bác sĩ lạ đội 6 người (2 đội ×3) +4,4, Thợ xây Đội + Nhanh 4 người −4,2, Tài xế Grab đội 6 người (3 đội ×2) +4,0, Thánh săn sale Đội + Nhanh 8 người −3,9 — đều sát khoảng tin cậy (±1,6…±2,3) nên chưa chỉnh. Thiếu gia Vin bàn 3 người từ +4,3 xuống +3,1.

### Kho nhà minh bạch, bot lên khách sạn, sửa chữ Mua đứt và hướng dẫn

- **"Không xây được dù trên bàn toàn khách sạn"**: không phải lỗi engine. Quét 200 ván bot (5 kiểu bàn, ~384.000 lần kiểm tra xây) không có lần từ chối nào sai luật. Nguyên nhân: bot chỉ xây tới 3 nhà và không bao giờ lên khách sạn, nên giữ hết kho nhà (khoảng 29% lần muốn xây gặp "Ngân hàng hết nhà"). Khách sạn không tốn nhà và lên khách sạn còn trả nhà về kho, nên nhìn bàn toàn khách sạn mà kho nhà vẫn cạn.
  - **Bot**: vẫn xây tới 3 nhà khi còn ≥ 200 sau khi xây; còn ≥ 1.000 sau khi xây thì xây tiếp lên khách sạn (`richReserve`). Thử 600 trước: lệch cân bằng nhiều hơn (Nô lệ tư bản +4, Thánh săn sale đội 4 người +5,7).
  - **Tài sản** hiện dòng 🏦 "Ngân hàng còn X/48 nhà · Y/16 khách sạn"; hết nhà thì ghi nhà đang nằm trên đất của ai. Nhân vật không được lên khách sạn (Cò đất) có dòng giải thích thay vì nút bị khóa im lặng.
- **Mua đứt (Thiếu gia Vin)**: mô tả kỹ năng và dòng "chưa có ô nào mua đứt được" thêm luật đã có trong engine: không được mua ô làm mình đủ nhóm màu.
- **Hướng dẫn người mới**: cập nhật cho chế độ Đội — chào mừng nói đội thắng / đội bị loại; mẹo Chơi theo đội nói giao dịch giữa các đội và đầu hàng cả đội; mẹo Giao dịch hướng dẫn chọn đội và cột "Đội bạn đưa / nhận"; đề nghị đến thì "muốn giao dịch với đội bạn". Các mẹo về đất (đủ nhóm, đã xây, thiếu tiền, chuộc đất, xem ô) tính cả đất đồng đội. Mẹo Tài sản giải thích kho nhà / khách sạn riêng; mẹo Có nhà nói lên khách sạn thì nhà trả về ngân hàng.
- **Cân bằng lại sau khi bot lên khách sạn** (seed 505): bot giàu hơn về cuối ván làm lệch một số nhân vật. Chỉnh:
  - Nô lệ tư bản: vốn bàn 6 / 7 / 8 người 1.150 / 1.100 / 1.050 (từ 1.200 / 1.150 / 1.100).
  - Thánh săn sale: đội 4 người Flash sale hồi 10 lượt, vốn 1.250; đội 5–6 người vốn 1.800; Đội + Nhanh 7–8 người vốn 1.300.
  - Tài xế Grab: đội 6–8 người kỹ năng hồi 11 (từ 9).
  - F0 chứng khoán: chế độ Đội cổ tức 10% (từ 9%).
  - Bác sĩ lạ: chế độ Đội Mở cổng hồi 16 (từ 14).
  - Ninja Lead: chế độ Đội Ăn vạ hồi 5.
  - Chủ trọ: chế độ Đội Tăng giá phòng +30% (từ 25%).
  - Thợ xây: đội 4 người giảm giá xây 10% (từ 0).
  - Kết quả: Truyền thống / Nhanh trong ±3,6; chế độ Đội lệch xa nhất Tài xế Grab đội 8 người +3,9, Chủ trọ đội 6 người (2×3) −3,8, Ninja Lead và Bác sĩ lạ đội 4–6 người +3,4…+3,5.

### Bàn cờ 2D / 3D do người chơi chọn, sửa lỗi tự rơi về 2D, bố cục điện thoại

- **Lỗi tự chuyển sang 2D giữa ván**: mỗi lần hiện pop-up mua đất / xây nhà (mô hình 3D xoay) và mỗi lần kiểm tra WebGL, game mở thêm một GPU context mà không trả lại; trình duyệt chỉ giữ khoảng 16 context, vượt quá thì cắt cái cũ nhất — chính là bàn cờ. Sau 3 lần dựng lại không được, bàn rơi về 2D. Sửa:
  - Kiểm tra WebGL một lần duy nhất và trả context thử ngay.
  - Gỡ một mô hình 3D (bàn cờ, pop-up) là trả GPU context ngay (`forceContextLoss`); mỗi lần dựng tạo canvas mới (canvas đã trả context không dùng lại được — chế độ StrictMode của React dựng hai lần).
  - Bàn mất context (driver GPU khởi động lại…) thì tự dựng lại 3D sau 0,6 giây, **không chuyển sang 2D**; chỉ khi GPU hỏng liên tục 8 lần (hoặc máy không có WebGL) mới dùng 2D.
  - Thử tự chơi 2 người đến lượt 17 (14 lần mua đất có pop-up 3D): bàn giữ 3D, không mất context lần nào.
- **Nút 2D / 3D** ở góc trong của ô giữa bàn cờ (cạnh nút phóng to / thu nhỏ trên điện thoại): người chơi tự chọn, lưu cho các ván sau (`localStorage`). 2D nhẹ hơn cho máy yếu.
- **Chế độ 2D**: quân là chân dung nhân vật to bằng khoảng 60% bề ngang ô (nhỏ lại khi nhiều người chung ô), đứng trên phần hình của ô (tên ô ở dưới vẫn đọc được), **đi từng ô** như quân 3D (cùng kế hoạch đường đi từ sự kiện server; vào tù, Mở cổng, thẻ dịch chuyển thì nhảy thẳng). Người đang tới lượt có vòng vàng nhấp nháy, quân của mình có nhãn "BẠN". Nhà / khách sạn 2D to theo cỡ ô, xếp ngang đầu ô.
- **Khách sạn 3D**: mái vàng thay mái đen (nhìn từ góc bàn cờ trông như một ô vuông đen).
- **Điện thoại nằm ngang** (cao ≤ 600px): bàn cờ bên trái cao bằng màn hình, bảng điều khiển bên phải cuộn riêng; người chơi, nhật ký, chat luôn mở. Trước đây bàn cờ rộng bằng màn hình nên chỉ thấy được một phần ba bàn. **Điện thoại dọc** giữ bàn cờ trên, bảng dưới. Nút công cụ nằm trong ô giữa nên không che ô đất nào ở cỡ thường.
- **Cỡ quân và tên ô** (sau góp ý): mọi quân cùng một cỡ (2D: theo cạnh ngắn của ô thường, ô góc không làm quân to ra; 3D: quân của mình không to hơn, nhận ra bằng nhãn BẠN). Bỏ kiểu tên ô có nền giấy nổi lên trên quân. Thay vào đó đo vị trí thật của tên từng ô và đặt chân quân ngay trên tên: quân đứng trên phần hình của ô, tên ô ở dưới luôn lộ ra (ô hai bên mép quá thấp thì quân có thể chạm nhẹ dòng tên).

### Ba nhân vật mới: Streamer Tộc trưởng (C18), Cán bộ thuế (C19), Đại Ái Tiên Tôn (C20)

- **Streamer Tộc trưởng** — lấy cảm hứng từ một streamer nổi tiếng nhưng là kiểu nhân vật chung (như "Thiếu gia Vin"), không dùng tên hay hình người thật vì game phát hành công khai.
  - Nội tại *Donate* (`opponent_go_donation`): mỗi lần đối thủ qua Hoàng thành, họ donate cho anh một khoản nhỏ (lấy từ tiền lương vừa nhận).
  - Điểm yếu: lương thấp hơn (stream đến khuya).
  - Kỹ năng *Lên sóng gây quỹ* (`stream_fundraiser`, ⏳ đến lượt kế của anh): mọi khoản đối thủ phải nộp cho ngân hàng hoặc Quỹ — thuế, phí, tiền phạt (kể cả phạt ra Bãi giữ xe), tiền thẻ — chuyển thẳng vào túi anh. Tiền thuê giữa người chơi, tiền mua đất, xây nhà không bị ảnh hưởng. Chế độ đội: không hứng tiền của đồng đội.
- **Cán bộ thuế**
  - Nội tại *Trích thuế* (`tax_share`): đối thủ nộp ô thuế (Thuế thu nhập cá nhân, Phí gửi xe Phố cổ) thì ngân hàng trích cho anh một phần số đó (làm tròn lên; 15% cơ bản, xem bảng dưới); thuế vẫn vào Quỹ đủ.
  - Điểm yếu *Cán bộ gương mẫu* (`tax_multiplier`): tự nộp ô thuế gấp rưỡi.
  - Kỹ năng *Truy thu* (`tax_audit`): chọn một đối thủ, họ nộp cho anh 10% tiền mặt đang có, làm tròn **xuống** hàng chục (như thẻ Thanh tra thuế), có trần (`maxAmount`, 100 cơ bản).
- **Đại Ái Tiên Tôn** — cảm hứng từ truyện *Cổ Chân Nhân* (theo ý tác giả game). Lưu ý: tên lấy từ một tác phẩm có bản quyền; nếu phát hành thương mại nên cân nhắc đổi tên.
  - Kỹ năng *Nghịch chuyển quang âm* (`rewind`): ở cuối lượt của mình (đã tung, đã xử lý ô), hoặc ngay khi dừng ở ô phải trả tiền thuê, trước khi trả (người chơi xin 2026-12-14: khỏi phải trả rồi mới quay lại; thiếu tiền cũng được chọn thay vì vào bảng gom tiền), quay ngược cả lượt: về lại ô đầu lượt; tiền đã trao tay trong lượt với người chơi khác trả lại (người nhận trả trong phạm vi tiền họ còn), tiền đã nộp vào Quỹ rút lại, tiền của anh về đúng số đầu lượt (lương nhận được trong lượt cũng mất); rồi tung lại như lượt mới. Không dùng được nếu trong lượt đã mua đất, xây / bán nhà, thế chấp / chuộc, rút thẻ, nhận giao dịch, hoặc đang ở Bãi giữ xe — những thay đổi đó không hoàn tác được. Engine ghi lại khi lượt bắt đầu (`turn.rewind`: chủ, cấp nhà, thế chấp của mọi ô; sổ tiền trao tay của anh).
  - Nội tại *Xuân Thu Thiền* (`revive`, một lần mỗi ván): khi nợ mà bán hết nhà, thế chấp hết đất vẫn không đủ, thời gian quay ngược thay vì phá sản — món nợ biến mất (chủ nợ không nhận được gì), anh về lại ô và số tiền lúc bắt đầu lượt gần nhất của mình; nhà đất không bị bán.
  - Điểm yếu: trả tiền thẻ gấp 1,2 lần (bản đầu là vốn 1.300 và lương 180 — quá nặng, xem phần cân bằng).
- Bot: bật Lên sóng gây quỹ ngay khi sẵn; Truy thu người giàu nhất khi được từ 40 tỷ; quay ngược lượt khi lượt đó làm mất từ 100 tỷ trở lên.
- Chân dung 2D và mô hình 3D: tai nghe có mic và đèn LIVE; mũ kê-pi và tờ thông báo đóng dấu đỏ; Đại Ái Tiên Tôn: con bướm xanh lá Định Tiên Du (chân dung nền chàm đêm; mô hình 3D có bướm xanh lá bay cạnh đầu, áo xanh rêu, mũ miện vàng nhỏ).
- Tên người chơi dài (tối đa 20 ký tự, có thể không có dấu cách): ở phòng chờ và bảng người chơi hiện một dòng, quá dài thì "…" (rê chuột xem đủ); mọi câu chữ khác có tên tự ngắt dòng thay vì tràn ra ngoài (`overflow-wrap: break-word` cho cả trang).
- **Cân bằng** (seed 505, 15 cấu hình): bản đầu lệch nặng — Cán bộ thuế tới +51 điểm % ở bàn 8 người (Truy thu 10% tiền mặt người giàu nhất mang về ~2.200 tỷ mỗi ván), Đại Ái Tiên Tôn −16 ở bàn 2 người, Streamer −12 ở bàn 2 người / +6 ở bàn 8 người (tiền donate nhân theo số đối thủ). Sau 5 lượt chỉnh:

  | | Cơ bản | Theo bàn / chế độ |
  | --- | --- | --- |
  | Streamer Tộc trưởng | donate 10, lương 180, Lên sóng hồi 6 | donate 30 (2 người), 20 (3), 6 (5–6, hồi 8), 3 (7–8, hồi 9); Đội hồi 5; Nhanh 4 người hồi 8 |
  | Cán bộ thuế | trích 15%, thuế ×1,5, Truy thu 10% tối đa 100, hồi 8 | 2 người: trích 30%, tối đa 200, hồi 6, không có điểm yếu; 4 người: 10%, tối đa 60; 5–8: 12%, tối đa 80; Nhanh 5–8: 10%, tối đa 50 |
  | Đại Ái Tiên Tôn | tiền thẻ ×1,2, quay ngược hồi 6 | vốn 1.800 (2 người), 1.600 (3); Đội 4 người hồi 4 |

  Kết quả ba nhân vật mới: trong ±3,4 điểm % ở mọi cấu hình (Đại Ái Tiên Tôn đội 4 người −3,4, Streamer đội 6 người −3,2). 17 nhân vật cũ lệch xa nhất ±4,4 (SVBK Nhanh 4 người, Bác sĩ lạ đội 6 người) khi có thêm 3 nhân vật — chưa chỉnh lại.

### Giao dịch: trả giá, xem trước, hỏi mua, gợi ý đổi đất

- **Trả giá** (GDD S7): đề nghị gửi đến có nút *Trả giá* — form soạn đề nghị được điền sẵn theo chiều ngược lại (họ đưa → mình nhận, họ đòi → mình đưa), sửa rồi *Gửi trả giá*. Engine: `proposeTrade` có `replaces`; đề nghị cũ phải đang gửi tới bên mình (mình hoặc đồng đội), đề nghị mới phải gửi ngược về bên người gửi, và chỉ khi đề nghị mới hợp lệ thì đề nghị cũ mới bị gỡ (sự kiện `tradeCountered`). Bot không trả giá.
- **Xem trước**: dưới form và trong mỗi đề nghị đến: "Bạn đưa ~X · nhận ~Y (theo giá niêm yết)" (đất thế chấp tính nửa giá, thẻ CH11 tính bằng tiền phạt ra Bãi giữ xe) và nhóm màu bạn / bên kia đủ hoặc mất đủ sau giao dịch (đất cả đội tính chung). Chỉ để tham khảo, engine không dùng.
- **Hỏi mua ô này**: chi tiết một ô của đối thủ (không phải đồng đội) có nút mở Giao dịch với đúng chủ ô và ô đó ở cột Bạn nhận.
- **💡 Gợi ý**: `tradeSuggestions` (engine) — trước hết các vụ đổi đất giúp *cả hai bên* cùng đủ một nhóm (đúng thuật toán bot vẫn dùng, nay tách thành `swapCandidates`; bot vẫn lấy ứng viên đầu tiên nên hành vi và cân bằng không đổi), sau đó gợi ý mua bằng tiền những ô cuối còn thiếu của một nhóm với giá 1,5 lần giá niêm yết (làm tròn lên hàng chục, chỉ khi đủ tiền). Không gợi ý đất thế chấp hay nhóm đã có nhà. Tối đa 5 gợi ý; bấm vào là điền sẵn form. Mẹo hướng dẫn "Chỉ thiếu 1 ô" nhắc nút Gợi ý và Hỏi mua.
- **Chống spam đề nghị** (`config.json` → `tradeLimits`): mỗi bên (cả đội tính là một bên) chỉ có **1 đề nghị đang chờ** với cùng một đối tác — muốn gửi tiếp phải đợi trả lời hoặc tự hủy; và tối đa **2 đề nghị** gửi cùng một đối tác trong một lượt (kể cả đề nghị đã bị từ chối / hủy / hết hạn), sang lượt sau đếm lại. Trả giá không tính vào số lượt nhưng vẫn theo luật 1 đề nghị đang chờ. Nút Gửi bị tắt kèm lý do; engine cũng từ chối (`proposeBlock`, `state.tradeCounts`). Bot đã chỉ đề nghị 1 lần mỗi đối tác mỗi lượt; nay còn kiểm luật này để đồng đội bot không gửi trùng.

### Rà lại giao diện điện thoại

- Giữa bàn cờ nhỏ (bàn < 600px): chữ co theo cỡ bàn, ẩn "Đang hiệu lực" và số thẻ còn lại, thẻ vừa rút chỉ hiện tên; không còn thanh cuộn và không đè lên nút 2D/3D. Dòng "Lượt của …" một dòng, tên dài thành "…" (trước đây bị ngắt từng chữ).
- Pop-up trên bàn nhỏ (mua đất có mô hình 3D, rút thẻ, CSGT, tài xỉu, tiền +/−) thu nhỏ; dòng kết quả xúc xắc lên đầu bàn để không nằm dưới pop-up mua đất; nhãn tiền chỉ còn số tiền.
- Hàng nút trên cùng của khung bên phải không còn rộng hơn khung (trước tràn 4px, sinh thanh cuộn ngang); khung rất hẹp (< 300px, máy nhỏ nằm ngang) thì hàng nút xuống dòng và ba nút Tài sản / Giao dịch / Nhân vật chữ nhỏ lại.
- Màn hình dọc rộng (máy tính bảng, khung trình duyệt hẹp): bàn cờ tối đa 62% chiều cao màn hình để thấy trọn bàn, không phải cuộn.
- Đã đo ở 375×812, 809×871, 740×360, 568×320: không có phần nào tràn ngang, giữa bàn không cuộn.

### Làm game nhẹ hơn

- **Tải lười three.js**: trước đây trang chủ đã tải three.js (512 kB, 131 kB nén) dù người chơi chưa vào ván hoặc dùng bàn 2D. Giờ lớp 3D của bàn cờ (`Board3D`) và mô hình xem trước (`Model3D`, màn chọn nhân vật và pop-up mua đất) chỉ tải three.js khi sắp vẽ. Người chơi bàn 3D được tải sẵn trong lúc chờ ở phòng chờ; người chơi 2D (hoặc máy không có WebGL) không bao giờ tải. Bàn 2D thì pop-up dùng hình 2D. Gói tải đầu: 286 kB → 155 kB (nén).
- **Máy yếu mặc định 2D**: lần đầu vào game trên máy bật tiết kiệm dữ liệu, RAM ≤ 2 GB hoặc ≤ 2 nhân CPU thì bàn cờ mặc định 2D. Chỉ là mặc định; người chơi đã chọn thì giữ nguyên lựa chọn, không bao giờ tự đổi giữa ván.
- **3D trên điện thoại / máy tính bảng** (màn hình cảm ứng): độ nét tối đa 1,25× và 1,5 triệu điểm ảnh (máy tính: 1,5× và 3 triệu) — đủ nét trên màn hình nhỏ, đỡ tốn pin và bộ nhớ GPU.
- **Bớt vẽ lại**: mỗi lần ván cập nhật, nhật ký từng định dạng lại 300 dòng và 40 ô cờ vẽ lại hình minh họa SVG; giờ mỗi dòng nhật ký định dạng một lần, hình minh họa ô và chân dung chỉ vẽ lại khi đổi.

### Cân bằng lại cả 20 nhân vật

Mô phỏng seed 505, 15 cấu hình, nhiều ván hơn ở bàn ít người (16.000 ván bàn 2 người, 14.000 bàn 3 người, 10.000–12.000 bàn 4 người; khoảng tin cậy ±1,3…±2,5). Trước khi chỉnh: lệch xa nhất 4,4 điểm %, 21 ô vượt ±3. Sau 4 lượt chỉnh: lệch xa nhất 3,0, chỉ 2 ô chạm đúng ±3,0.

Các chỉnh (chỉ ở cấu hình bị lệch, giữ nguyên số cơ bản):
- Thiếu gia Vin: bàn 4 người Mua đứt hồi 8.
- Ninja Lead: chế độ Đội Ăn vạ hồi 6 (đội 5–6 người: 7).
- Tài xế Grab: bàn 2 người lương 180, bàn 4 người lương 140; đội 6–8 người kỹ năng hồi 13; Đội + Nhanh 7–8 người hồi 15, lương 120.
- Cò đất: Đội + Nhanh 6–8 người hoa hồng 5, kỹ năng hồi 4.
- SVBK: Nhanh 4 người (không đội) học bổng dự phòng 25.
- Thợ xây: bàn 3 người vốn 1.350; Nhanh 5–8 người giảm giá xây 20%, vốn 1.550.
- F0 chứng khoán: bàn 4 người cổ tức 3%; Đội + Nhanh 7–8 người cổ tức 15%.
- Tổ trưởng dân phố: bàn 2 người họp tổ thu 30; đội 5–8 người thu 55, hồi 4.
- Thánh săn sale: bàn 4 người Flash sale giảm 10% (vẫn được mua ô đủ nhóm); Nhanh 7–8 người (không đội) giảm 12%, hồi 8; đội 5–6 người vốn 1.750.
- Bác sĩ lạ: chế độ Đội Mở cổng hồi 18; đội 5–6 người Truyền thống vốn 1.250 (hồi lâu hơn không đổi được tỉ lệ thắng ở đây — chỉ bớt vốn mới có tác dụng).
- Streamer Tộc trưởng: bàn 7–8 người donate 2, hồi 10; chế độ Đội hồi 4, đội 5–6 người donate 10.
- Cán bộ thuế: đội 4 người trích thuế 15%, Truy thu tối đa 90.
- Đại Ái Tiên Tôn: Nhanh không có điểm yếu tiền thẻ; đội 4 người Truyền thống vốn 1.700, quay ngược hồi 3.

Kết quả (điểm % lệch so với tỉ lệ thắng trung bình; C = Truyền thống, Q = Nhanh, T = Đội, TQ = Đội + Nhanh, số là số người, ×N là số đội):

| Nhân vật | C2 | C3 | C4 | C6 | C8 | Q4 | Q6 | Q8 | T4 | T6x2 | T6x3 | T8x4 | TQ4 | TQ6 | TQ8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | +0,3 | +2,7 | +2,8 | -0,4 | -0,9 | -1,7 | +0,1 | +0,4 | -1,4 | -1,5 | +0,3 | -0,7 | +1,4 | -1,0 | -1,2 |
| Ninja Lead | -0,3 | -1,3 | +1,0 | +0,8 | -0,8 | -0,6 | -1,4 | -1,4 | +1,3 | +2,3 | +2,2 | +0,9 | +1,6 | +0,7 | +0,8 |
| Tài xế Grab | -1,5 | +0,8 | +1,9 | +2,6 | +1,2 | +0,5 | -1,1 | +0,2 | +1,0 | +1,9 | +1,3 | +2,6 | +1,8 | +2,0 | +2,7 |
| Idol TikTok | -1,1 | -1,5 | -1,2 | -0,2 | -1,0 | -0,3 | -0,1 | +1,2 | +2,2 | -0,4 | +0,6 | +2,2 | -2,8 | +1,0 | -0,0 |
| Cò đất | +1,8 | -2,1 | -0,5 | -1,5 | -0,7 | -1,9 | -1,7 | -1,1 | +1,8 | -1,0 | -2,1 | -1,8 | +0,3 | -0,9 | -1,5 |
| Nghiện Tarot | +0,3 | +0,1 | -3,0 | -0,8 | -1,0 | -2,2 | +0,4 | +1,0 | -1,5 | +1,6 | +1,3 | -0,2 | +1,1 | +2,1 | +2,2 |
| SVBK | +2,3 | +2,0 | +0,8 | +2,3 | +0,8 | +0,3 | +2,6 | +1,4 | +0,4 | +0,3 | +0,4 | -2,2 | +0,4 | -0,3 | -1,4 |
| Nô lệ tư bản | +1,7 | -1,4 | +0,3 | +1,3 | +2,4 | -0,8 | -1,3 | -1,1 | +1,4 | +1,4 | -2,0 | +1,2 | +2,0 | -1,9 | +1,3 |
| Con bạc | +1,9 | +0,3 | +0,3 | -1,9 | -2,1 | -0,0 | +0,7 | +1,4 | +0,3 | +0,6 | +1,6 | +1,1 | -0,1 | +0,3 | +1,4 |
| Thợ xây | +1,5 | +0,1 | +2,2 | -1,5 | +1,5 | +0,8 | -1,7 | -0,9 | -0,7 | +1,5 | -1,3 | +0,6 | -1,3 | +2,8 | +1,6 |
| F0 chứng khoán | +1,7 | -1,2 | -2,6 | -1,5 | -2,0 | +1,8 | +1,6 | +1,2 | -0,7 | -2,0 | -1,0 | -1,8 | -1,9 | -1,3 | -2,3 |
| Tổ trưởng dân phố | +1,7 | +1,4 | +0,4 | -0,5 | -0,0 | +0,0 | +1,0 | +0,3 | -0,6 | -0,2 | +1,1 | -1,3 | +1,0 | +1,2 | +0,9 |
| Thánh săn sale | -1,4 | -1,8 | +2,9 | +1,7 | +2,1 | +2,5 | +1,0 | +2,7 | -0,4 | +0,5 | +1,8 | +0,3 | +0,8 | +0,4 | -1,7 |
| Chủ trọ | -3,1 | +0,8 | -1,7 | -0,4 | +0,2 | +0,9 | +0,1 | -0,3 | -2,0 | -0,6 | -1,2 | -0,2 | -0,0 | -0,8 | -1,3 |
| Thầy phong thủy | -0,9 | -0,3 | -1,5 | -1,4 | -1,5 | +0,6 | +0,3 | -1,3 | -1,1 | -1,2 | -0,3 | -0,1 | -0,6 | -1,1 | +0,7 |
| Tín dụng đen | -2,4 | -1,6 | -1,0 | +0,8 | -0,7 | +2,4 | +0,5 | -0,1 | -2,0 | -0,6 | -1,7 | +0,8 | +0,3 | -0,2 | -2,7 |
| Bác sĩ lạ | +0,4 | +1,2 | -0,3 | -0,8 | +0,1 | -1,2 | -2,7 | -2,4 | +1,6 | +0,2 | -2,1 | -0,5 | +2,8 | +0,6 | +1,3 |
| Streamer Tộc trưởng | +1,3 | +2,9 | -0,0 | +0,1 | +1,9 | +1,5 | +0,6 | -0,2 | -0,4 | -2,6 | +0,8 | -0,2 | -2,3 | -1,6 | +0,3 |
| Cán bộ thuế | -1,1 | +1,3 | +0,8 | +2,6 | +2,0 | -1,1 | +2,5 | +1,3 | -0,9 | +0,7 | -0,2 | +0,1 | -2,5 | -0,6 | -1,0 |
| Đại Ái Tiên Tôn | -2,8 | -2,4 | -1,2 | -0,9 | -1,3 | -1,4 | -1,3 | -2,2 | +1,6 | -0,8 | +0,6 | -0,8 | -2,0 | -1,2 | +0,1 |

### Đấu giá có giá sàn

- Trước đây đấu giá bắt đầu từ 10 tỷ bất kể ô nào: ở bàn 2 người, khi đối thủ hết tiền, người dừng ở ô chỉ cần từ chối mua rồi trả 10 tỷ là lấy được đất (kể cả ô 400 tỷ).
- Giờ giá khởi điểm = **nửa giá in** của ô, làm tròn lên hàng chục (`economy.auction.floorRate` = 0,5; vẫn không thấp hơn `startBid`); bước giá 10 như cũ. Không ai trả nổi giá khởi điểm thì ô vẫn của ngân hàng. Người từ chối vẫn được đấu (GDD), nhưng cùng lắm chỉ mua rẻ được một nửa.
- Áp dụng cho mọi cuộc đấu giá (từ chối mua, phá sản về ngân hàng, ô bị cấm của Nghiện Tarot…). Thánh săn sale vẫn được giảm khi thắng đấu giá, tính trên giá đã đặt.
- Bảng đấu giá ghi "giá khởi điểm X (nửa giá đất)", nhật ký ghi giá khởi điểm; mẹo hướng dẫn người mới đã sửa theo.
- Cân bằng sau giá sàn (đủ 15 cấu hình): chỉ bàn ít người đổi rõ (đấu giá rẻ chủ yếu xảy ra khi bàn có người hết tiền). Chỉnh thêm: Con bạc bàn 2 người vốn 1.350; Thợ xây bàn 3 người vốn 1.300; Bác sĩ lạ Đội + Nhanh 4 người Mở cổng hồi 20. Kết quả: lệch xa nhất 3.1 điểm % (Chủ trọ bàn 2 người −3,1, trong khoảng tin cậy ±2,5). Bảng ở mục "Cân bằng lại cả 20 nhân vật" đã cập nhật theo số mới.

## Xây nhà dễ hơn, mua đất thế chấp, F0 "Bắt đáy" nâng cấp

Người chơi thấy xây nhà quá khó. Đo bằng bot: bàn 4 người 6% số ván không ai xây được căn nhà nào, bàn 6 người 36%, bàn 8 người 46%.

- **Xây sớm** (`economy.earlyBuild`): nhóm 3 ô, bên mình giữ 2 ô thì xây được 1 nhà trên mỗi ô đang giữ, trả giá thường. Nhà thứ 2 và nhóm 2 ô vẫn cần đủ nhóm. Chơi đội tính đất cả đội. Ô mình đang giữ trong nhóm mà thế chấp thì không xây được. Nhà xây sớm không chiếm suất "nhà chui" của Thợ xây.
- **Mua đất thế chấp của đối thủ** (`economy.mortgageSale`, action `buyMortgaged`): chủ có trọn 1 lượt kế tiếp để chuộc (`OwnableState.redeem`); quá hạn thì ô treo biển "Bán". Người mua trả đúng giá in, tối đa 1 ô mỗi lượt, trong lượt của mình khi không có quyết định đang chờ. Ngân hàng thu tiền chuộc, phần còn lại về chủ cũ (ô 200: 110 / 90), người mua nhận đất đã chuộc. Ô đổi chủ khi còn thế chấp thì hạn tính lại từ đầu. Mua được cả ô làm mình đủ nhóm. Không mua của đồng đội.
- Chỉ cho mua đất thế chấp thì không làm việc xây nhà dễ hơn (đã thử riêng: tỉ lệ ván không có nhà giữ nguyên). Xây sớm mới là phần có tác dụng; mua đất thế chấp làm đất đổi chủ nhiều hơn và làm việc thế chấp có rủi ro thật.
- **F0 chứng khoán — Bắt đáy**: giờ trả 75% giá in (`priceRate`), không phải chờ hạn chuộc, không tính vào giới hạn 1 ô mỗi lượt, đất nhận về đã chuộc. Trước đây trả giá thế chấp +10% và ô vẫn thế chấp.
- **Bot**: xây sớm khi được; chuộc ô sắp hết hạn trước; mua đất thế chấp cùng nhóm đang giữ khi còn ≥ 300. Khi đổi đất, bot chỉ xét nhà của bên đưa đất (đúng luật); trước đó bot từ chối mọi nhóm đã có nhà, nên ván thử bị kéo dài.

Kết quả (C = Truyền thống, Q = Nhanh, T = Đội, ×N là số đội). Mốc cũ đo nhanh (15% số ván), cột mới đo đủ:

| Bàn | Ván không có nhà: cũ → mới | Căn nhà đầu (vòng, trung vị): cũ → mới | Số vòng trung bình: cũ → mới |
| --- | --- | --- | --- |
| C2 | 0% → 0% | 14 → 7 | 59 → 60 |
| C4 | 6% → 1% | 12 → 6 | 66 → 64 |
| C6 | 36% → 2% | 13 → 6 | 123 → 118 |
| C8 | 46% → 4% | 11 → 5 | 133 → 130 |
| Q4 | 6% → 0% | 9 → 2 | 35 → 35 |
| Q6 | 31% → 1% | 9 → 1 | 35 → 35 |
| Q8 | 39% → 2% | 8 → 1 | 36 → 36 |
| T4 | 0% → 0% | 6 → 3 | 22 → 23 |
| T6x3 | 0% → 0% | 6 → 2 | 25 → 25 |

### Cân bằng lại nhân vật theo luật mới

Mô phỏng seed 505, 15 cấu hình, 5.000–16.000 ván mỗi cấu hình. Ngay sau khi đổi luật, lệch xa nhất là Thánh săn sale +18,3 (Nhanh 8 người): Flash sale chọn đúng ô thứ 2 của nhóm rồi xây ngay. Thợ xây +10,4 ở bàn 4 người. Sau 2 lượt chỉnh, với seed 505 không ô nào vượt ±3. Chạy lại bằng seed chưa dùng để chỉnh (9091): 14/300 ô vượt ±3, xa nhất Thánh săn sale +4,8 (Đội 6 người, 3 đội); trung bình hai seed xa nhất 3,4. Sai số mỗi ô khoảng ±1,3–2,5, nên mức cân bằng thật là khoảng ±3,5. Bảng dưới là seed 505.

Các chỉnh chính (đầy đủ ở `data/characters.json`):
- Thánh săn sale: từ 5 người trở lên Flash sale giảm ít hơn và hồi lâu hơn (bàn 6: 10%, hồi 12; bàn 8: 5%, hồi 16; Nhanh 5–8: 5%, hồi 16–20), vốn thấp hơn; bàn 2–3 người vốn cao hơn một chút.
- Thợ xây: giảm giá xây còn 20% (bàn 4: 5%, bàn 2–3 và đội 6 người: không giảm), vốn 1.050–1.350 ở bàn 2–4 và 7–8 người.
- Nô lệ tư bản: vốn cao hơn ở bàn 4 và chế độ Nhanh. Tín dụng đen: vốn cao hơn ở mọi bàn. F0 chứng khoán: cổ tức 5% từ bàn 4 người.
- Thiếu gia Vin, Ninja Lead, Tài xế Grab, Cò đất, Nghiện Tarot, Chủ trọ, Thầy phong thủy, Bác sĩ lạ, Streamer Tộc trưởng, Đại Ái Tiên Tôn: chỉnh nhỏ ở cấu hình bị lệch.

| Nhân vật | C2 | C3 | C4 | C6 | C8 | Q4 | Q6 | Q8 | T4 | T6x2 | T6x3 | T8x4 | TQ4 | TQ6 | TQ8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | +0,8 | +2,3 | +0,9 | +0,5 | -2,0 | -0,8 | -0,0 | -0,4 | -2,2 | -1,6 | -1,7 | -0,9 | -1,3 | -1,2 | -2,3 |
| Ninja Lead | +0,2 | -1,0 | +1,1 | +0,3 | -1,1 | +1,1 | -1,1 | -0,4 | -1,3 | +1,2 | +2,7 | +1,2 | +1,7 | +0,6 | +0,7 |
| Tài xế Grab | +3,0 | +1,2 | +2,0 | +1,5 | +0,1 | +0,0 | -1,3 | -0,2 | +0,5 | +1,7 | +1,3 | +2,2 | +1,4 | +1,2 | +0,9 |
| Idol TikTok | -0,6 | -1,2 | +0,2 | -0,2 | -0,3 | -0,3 | -1,6 | -0,6 | -0,2 | -0,2 | +0,3 | +0,1 | -1,6 | -0,5 | +0,5 |
| Cò đất | +0,9 | +1,3 | -1,2 | -1,0 | -1,1 | +2,7 | +0,5 | +1,6 | +2,0 | +2,0 | -0,5 | +0,3 | +0,3 | +1,4 | -0,0 |
| Nghiện Tarot | +1,6 | -1,9 | -0,2 | -1,5 | -1,1 | +0,4 | +0,1 | +0,6 | +1,2 | +0,9 | +1,5 | -0,0 | +1,4 | +0,8 | +2,1 |
| SVBK | +0,6 | +1,5 | -0,0 | +0,3 | +0,5 | -0,3 | -1,9 | -0,4 | -0,1 | -1,7 | -0,4 | -1,0 | +0,1 | -1,5 | -1,2 |
| Nô lệ tư bản | -1,1 | -1,8 | +1,2 | -0,9 | +0,5 | -0,9 | +0,7 | +1,0 | -0,8 | +1,3 | -0,5 | +0,9 | -0,7 | +1,0 | +0,4 |
| Con bạc | -1,7 | -0,5 | +0,4 | -2,2 | -2,5 | +0,6 | -0,6 | +0,1 | -0,4 | +2,1 | +0,4 | +0,1 | -1,7 | -0,2 | -0,1 |
| Thợ xây | +1,0 | +0,9 | -1,6 | +1,0 | +2,0 | +0,7 | +0,8 | -0,4 | -1,5 | +0,6 | +2,1 | +0,2 | -1,5 | -0,3 | -0,4 |
| F0 chứng khoán | +1,5 | -2,0 | +1,2 | +1,0 | -2,1 | -2,0 | +0,4 | -1,5 | -1,0 | -1,8 | -1,6 | -2,1 | +0,0 | -1,7 | -1,2 |
| Tổ trưởng dân phố | -0,1 | -0,8 | -1,4 | -1,2 | +0,2 | +1,7 | +0,3 | -0,2 | -0,6 | +0,5 | +1,8 | -1,1 | +1,9 | -1,0 | -0,5 |
| Thánh săn sale | -2,4 | +0,3 | -1,2 | +0,4 | +1,7 | -0,7 | +2,5 | +1,9 | +1,3 | -2,0 | +1,9 | +0,2 | +0,3 | +1,3 | +2,2 |
| Chủ trọ | -2,8 | +1,3 | -0,3 | +1,6 | +2,6 | -0,4 | -0,7 | -0,2 | -0,1 | -1,6 | -1,9 | -0,2 | -0,1 | -0,7 | -0,7 |
| Thầy phong thủy | -1,9 | -0,5 | -0,5 | -0,7 | -1,0 | -0,4 | +1,6 | +0,0 | +0,5 | -1,2 | -0,4 | +0,5 | -0,3 | +0,6 | +0,7 |
| Tín dụng đen | +0,4 | -0,1 | +0,3 | -0,0 | -0,5 | -0,1 | +2,5 | +1,7 | +2,1 | +0,8 | -0,6 | +0,7 | -0,0 | +1,3 | +1,1 |
| Bác sĩ lạ | +0,5 | +0,7 | +1,7 | -2,1 | +0,8 | -2,0 | -0,4 | -0,6 | +2,1 | +2,0 | -1,2 | -0,5 | +1,3 | -0,5 | -1,3 |
| Streamer Tộc trưởng | -0,5 | +1,3 | -0,5 | +1,1 | +0,7 | +0,3 | -0,1 | -0,7 | -1,2 | -1,9 | -1,8 | -0,5 | +0,4 | +0,0 | +0,8 |
| Cán bộ thuế | +1,2 | -0,2 | -1,8 | +2,1 | +2,1 | -0,5 | -1,0 | -0,7 | +0,1 | -1,4 | -0,2 | +0,1 | -1,0 | -1,2 | -1,4 |
| Đại Ái Tiên Tôn | -0,7 | -0,8 | -0,4 | +0,2 | +0,4 | +1,1 | -0,6 | -0,5 | -0,4 | +0,3 | -0,9 | -0,0 | -0,2 | +0,5 | -0,1 |

### Lỗi cũ thành test

- `docs/bug-tests.md` liệt kê từng lỗi đã gặp và test giữ nó không quay lại. Lỗi mới cũng ghi vào đó.
- Test mới: `engine/test/regressions.test.ts`, `client/test/regressions.test.tsx`, `client/test/board3d.test.tsx`, `client/test/itchBuild.test.ts`. Đã thử gài lại lỗi cũ vào mã nguồn để chắc test bắt được.
- Cửa sổ (Tài sản, Giao dịch, chi tiết ô…) trước đây nền trong 8%, chữ bàn cờ lộ qua; giờ nền đặc. Trên điện thoại, bảng Tài sản xếp tên ô một dòng, nút một dòng.

## Sốt đất, Song nhân vật, chơi với máy, link mời itch.io

Yêu cầu: sửa 10 lỗi tìm được khi rà lại cả game, thêm máy ở phòng chờ, đổi link mời sang itch.io, và làm hết các đề xuất cải thiện. Danh sách lỗi và test: `docs/bug-tests.md`.

### Sốt đất: ván đông người phải kết thúc được

Đo bằng bot trước khi có luật: bàn 6 người 45% số ván, bàn 8 người 52% số ván vẫn chưa xong sau 200 vòng. Đã thử 6 cách (300 ván mỗi cách, dừng ở vòng 150):

| Cách | Chưa xong: 4 / 6 / 8 người |
| --- | --- |
| Không có luật | 9% / 42% / 56% |
| Thuê +25% mỗi 5 vòng từ vòng 20, tối đa x3 | 3% / 21% / 24% |
| Thuê +50% mỗi 5 vòng từ vòng 20, tối đa x4 | 1% / 10% / 11% |
| Thuê +50% mỗi 5 vòng từ vòng 30, tối đa x4 | 1% / 15% / 12% |
| **Thuê +100% mỗi 10 vòng từ vòng 25, không trần** | **0% / 2% / 1%** |
| Lương giảm 25% mỗi 5 vòng từ vòng 20 | 1% / 11% / 22% |

Chọn dòng in đậm: dễ nhớ nhất (x2, x3, x4…), ván ngắn kết thúc trước vòng 25 không bị ảnh hưởng, và có trần thì vẫn còn ván không dứt.

- **Một vòng** = mỗi người còn trong ván đi một lượt (`state.turn.round`), không phải số lượt chia cho số người lúc đầu: người phá sản không làm vòng trôi chậm đi.
- **Thứ tự tính thuê**: sau "x2 đủ nhóm", trước thẻ ⏳ và kỹ năng giảm, làm tròn một lần ở cuối.
- **Mặc định** bật ở Truyền thống, tắt ở Nhanh (đã có giờ kết thúc). Chủ phòng đổi được.
- Số vòng trung vị trước → sau: 2 người 59 → 43, 3 người 47 → 37, 4 người 45 → 36, 6 người 79 → 44, 8 người 201 → 51. Không còn ván nào chạm mốc 200 vòng.

### Song nhân vật: bàn 2–3 người bớt lặp lại

Bàn 2 người: 60% số lượt không ai động tới ai. Bot dùng kỹ năng 5,3 lần mỗi người mỗi ván; có hai nhân vật là 9,4 lần.

- Giới hạn 3 người (`room.dualMaxPlayers`): bàn đông hơn thì màn hình và thời gian chọn quá dài, mà bàn đông vốn đã nhiều tương tác. Vượt quá thì ván đó mỗi người một nhân vật, phòng chờ có ghi.
- Chọn vòng 1 ngược thứ tự đi, vòng 2 theo thứ tự đi, để người đi đầu không bị chọn cuối cả hai lần.
- Hai nhân vật cùng đổi một con số (tiền đầu ván, lương, thuế): cộng phần chênh của cả hai so với mức thường. Lấy số tốt hơn hoặc xấu hơn thì một nửa nhân vật mất tác dụng.
- Mỗi loại kỹ năng chỉ có ở một nhân vật nên `useSkill` chỉ cần ghi loại kỹ năng (`skill`). Không ghi thì hiểu là kỹ năng của nhân vật thứ nhất, để bản itch.io cũ vẫn chơi được với server mới.
- **Lỗ hổng tìm thấy khi ghép**: Tín dụng đen ép vay rồi Đại Ái Tiên Tôn quay ngược lượt thì người cho vay lấy lại tiền mà con nợ vẫn nợ. Giờ đã dùng kỹ năng khác trong lượt thì không quay ngược được.

### Chơi với máy và phòng chờ

- **Chơi với máy** mở phòng có sẵn 3 máy (`room.soloBots`), bấm một lần là bắt đầu. Chủ phòng thêm, bỏ từng máy ở phòng chờ.
- Máy không giữ chỗ của người: bạn vào phòng đã đầy thì lấy ghế của một máy. Máy không bao giờ làm chủ phòng. Mọi người thật thua rồi thì ván dừng.
- Chơi một mình với máy thì không tính giờ (trừ đấu giá), và rớt mạng thì ván chờ, không có bot nào chơi hộ.
- Phòng chờ giữ ghế 10 phút khi rớt mạng (trước: 20 giây). Lý do: chuyển sang Zalo gửi link là điện thoại ngắt kết nối.
- Treo máy: 2 lượt liên tiếp (trước: 3), và sau khi để hết giờ lần đầu thì phần cuối lượt chỉ chờ 5 giây. Trước đây một người bỏ đi làm cả bàn chờ tới 90 giây mỗi lượt.
- **Máy chờ màn hình diễn xong mới đi.** Thời lượng xúc xắc, bước đi, đọc thẻ nằm ở `config.animation`, client và server dùng chung. Trước đây máy đi cách nhau 0,8 giây, nhanh hơn bàn cờ. Đo 12 ván giả lập (1 người, 3 máy, 25 vòng):

  | | Trước | Sau |
  | --- | --- | --- |
  | Nước đi gửi khi màn hình còn diễn nước trước | 533/1.556 | 2/1.570 |
  | Lần tung không kịp hiện kết quả trên bàn 3D | 1.030/1.387 | 0/1.414 |
  | Chờ tới lượt mình, trung bình | 12,7 giây | 16,2 giây |
  | Chờ tới lượt mình, lâu nhất | 50 giây | 39,8 giây |

- **Đấu giá không bắt cả bàn chờ vô ích**: ngoài người đang dẫn không còn ai trả giá thì chốt sau 1,5 giây, và có nút **Không trả giá**. Máy nâng giá mỗi lần khoảng 10% giá ô; trước đây nâng từng 10 tỷ nên một ô đắt phải qua cả chục lần trả giá.
- Máy trả lời đề nghị giao dịch trước khi ai chơi tiếp. Nếu không, người gửi có thể xây nhà trên chính ô vừa đề nghị, rồi giao dịch bị từ chối và cả bàn đứng chờ hết giờ.

### Nút bấm luôn trong tầm nhìn trên điện thoại

Thanh địa chỉ của trình duyệt chỉ để lại khoảng 635–660 px chiều cao. Khung quyết định bắt đầu ở khoảng 520 px, nên nút Mua và nút trả giá nằm dưới mép, trong khi đấu giá chỉ có 5–10 giây.

- Trang tự cuộn vừa đủ để thấy cuối khung khi khung có nút để bấm, bấm xong thì cuộn về chỗ cũ (`lib/inSight.ts`). Người chơi tự kéo màn hình thì không bị giành lại.
- Không ghim khung vào đáy màn hình: khung sẽ che đồng hồ và các nút Tài sản, Giao dịch.
- Mỗi màn hình mới mở ra ở đầu trang. Trước đây kéo phòng chờ xuống để bấm Bắt đầu thì vào ván bị mất phần trên của bàn cờ.

### Link mời là trang itch.io

- itch.io chạy game trong khung nhúng và không chuyển `?room=` vào trong. Game đọc mã phòng từ địa chỉ trang bao ngoài (`document.referrer`): Chrome, Edge, Android đưa đủ địa chỉ; Firefox chỉ đưa tên miền, Safari và iPhone nhiều khả năng cũng vậy (chưa thử trên máy thật). Vì vậy lời mời luôn kèm mã phòng để nhập tay.
- Cả bản itch.io lẫn bản trên Render đều gửi link itch.io. Chạy game trên máy mình thì link là địa chỉ của chính máy đó, vì phòng nằm ở đó.

### Cân bằng lại theo Sốt đất và Song nhân vật

Mô phỏng seed 505, 21 kiểu bàn (C = Truyền thống, Q = Nhanh, T = Đội, S = Song nhân vật, ×N là số đội). Lệch xa nhất ±3,4 điểm phần trăm. Bàn Nhanh 2–3 người trước đây chưa từng chỉnh, nay đã chỉnh. Mục trong `byMode` của `characters.json` có thêm điều kiện `players` (số người) và `dual` (Song nhân vật).

| Nhân vật | C2 | C3 | C4 | C6 | C8 | Q2 | Q3 | Q4 | Q6 | Q8 | T4 | T6x2 | T6x3 | T8x4 | TQ4 | TQ6 | TQ8 | S2 | S3 | SQ2 | SQ3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | -1,6 | +0,7 | +0,9 | +0,3 | -1,4 | -1,3 | +1,0 | -0,8 | -0,0 | -0,4 | -2,4 | -1,4 | -1,4 | -0,7 | -1,3 | -1,2 | -2,3 | +0,3 | +0,6 | -1,7 | -0,1 |
| Ninja Lead | +2,4 | -0,5 | -0,5 | +1,5 | +0,9 | -1,1 | +2,2 | +1,1 | -1,1 | -0,4 | -1,6 | +1,1 | +2,3 | +0,5 | +1,7 | +0,6 | +0,7 | +1,3 | +0,3 | -1,8 | +2,7 |
| Tài xế Grab | -0,2 | +0,5 | +1,8 | -1,1 | +0,7 | -3,2 | -2,8 | +0,0 | -1,3 | -0,2 | +0,6 | +1,8 | +2,0 | +1,6 | +1,4 | +1,2 | +0,9 | +1,1 | +0,4 | -1,2 | +1,0 |
| Idol TikTok | -2,3 | -1,5 | +2,7 | +1,9 | +1,2 | +1,1 | +0,5 | -0,3 | -1,6 | -0,6 | -0,7 | -0,4 | +0,1 | +0,5 | -1,6 | -0,5 | +0,5 | -0,4 | +0,3 | +0,5 | +2,4 |
| Cò đất | +1,2 | +0,6 | -1,0 | -0,4 | -1,7 | -0,3 | -0,3 | +2,7 | +0,5 | +1,6 | +1,8 | +2,0 | -0,8 | +0,4 | +0,3 | +1,4 | -0,0 | -0,2 | -0,0 | -2,0 | +0,0 |
| Nghiện Tarot | -1,3 | -2,3 | -2,1 | -1,4 | -0,5 | -0,5 | +1,0 | +0,4 | +0,1 | +0,6 | +0,9 | +0,9 | +1,8 | +0,2 | +1,4 | +0,8 | +2,1 | +0,3 | -1,8 | -1,3 | +1,0 |
| SVBK | -0,1 | +1,2 | +0,7 | -0,7 | -0,7 | +0,1 | -0,8 | -0,3 | -1,9 | -0,4 | -0,1 | -1,5 | -0,8 | -0,3 | +0,1 | -1,5 | -1,2 | -1,0 | +1,0 | +1,5 | -1,3 |
| Nô lệ tư bản | +0,2 | +1,6 | +1,8 | -0,1 | -0,1 | -1,2 | +0,6 | -0,9 | +0,7 | +1,0 | -0,7 | +1,4 | -0,5 | +1,1 | -0,7 | +1,0 | +0,4 | -0,5 | -1,6 | -0,3 | +0,1 |
| Con bạc | +0,2 | -1,9 | +1,2 | -0,3 | -2,0 | +2,0 | +1,7 | +0,6 | -0,6 | +0,1 | -0,1 | +2,0 | -0,1 | +0,6 | -1,7 | -0,2 | -0,1 | +1,0 | -0,5 | +1,6 | +1,5 |
| Thợ xây | +0,2 | +1,1 | -0,1 | +1,8 | +1,6 | +0,4 | -0,3 | +0,7 | +0,8 | -0,4 | -1,8 | +0,4 | +1,6 | +0,6 | -1,5 | -0,3 | -0,4 | -0,4 | -0,2 | -0,3 | -1,9 |
| F0 chứng khoán | +0,1 | -1,0 | +0,4 | +1,2 | +2,3 | +2,0 | +0,3 | -2,0 | +0,4 | -1,5 | -0,9 | -1,8 | -1,2 | -1,9 | +0,0 | -1,7 | -1,2 | -1,2 | -0,7 | -0,8 | -1,3 |
| Tổ trưởng dân phố | +0,7 | -1,1 | -0,5 | -1,9 | -1,2 | -0,9 | +1,6 | +1,7 | +0,3 | -0,2 | -0,3 | +0,6 | +1,4 | -2,0 | +1,9 | -1,0 | -0,5 | -1,4 | -1,6 | +0,9 | +0,9 |
| Thánh săn sale | -1,7 | +0,9 | -1,5 | -0,1 | +0,4 | +1,3 | +2,2 | -0,7 | +2,5 | +1,9 | +1,8 | -2,1 | +1,8 | +0,0 | +0,3 | +1,3 | +2,2 | -0,4 | -0,9 | -0,4 | +1,3 |
| Chủ trọ | -1,7 | +0,3 | -0,7 | +3,1 | +1,5 | +0,3 | -2,0 | -0,4 | -0,7 | -0,2 | +0,1 | -1,6 | -1,9 | -0,1 | -0,1 | -0,7 | -0,7 | -0,5 | +0,2 | +0,1 | -1,8 |
| Thầy phong thủy | +1,2 | +0,7 | +0,3 | +0,2 | -0,8 | +1,0 | +0,4 | -0,4 | +1,6 | +0,0 | +0,5 | -1,3 | +0,4 | -0,1 | -0,3 | +0,6 | +0,7 | +0,6 | +1,2 | +0,5 | -0,5 |
| Tín dụng đen | +1,2 | -1,3 | -2,2 | -1,8 | -1,7 | +0,0 | -2,8 | -0,1 | +2,5 | +1,7 | +1,7 | +0,6 | -0,9 | +0,3 | -0,0 | +1,3 | +1,1 | +0,2 | -0,3 | +0,5 | -1,7 |
| Bác sĩ lạ | -0,5 | -0,1 | +1,4 | -0,2 | +1,3 | -3,0 | -0,5 | -2,0 | -0,4 | -0,6 | +2,2 | +2,0 | -1,0 | -0,3 | +1,3 | -0,5 | -1,3 | +0,9 | +1,6 | +1,4 | +1,6 |
| Streamer Tộc trưởng | -0,2 | +0,6 | +0,5 | -1,9 | -1,0 | +0,9 | +2,0 | +0,3 | -0,1 | -0,7 | -1,1 | -1,8 | -1,5 | -0,0 | +0,4 | +0,0 | +0,8 | -2,3 | +0,8 | +0,1 | -2,6 |
| Cán bộ thuế | +3,4 | +0,1 | -1,8 | -0,6 | +0,5 | +2,4 | -2,7 | -0,5 | -1,0 | -0,7 | -0,1 | -1,3 | -0,5 | -0,1 | -1,0 | -1,2 | -1,4 | +3,4 | -0,1 | +3,0 | -0,7 |
| Đại Ái Tiên Tôn | -1,0 | +1,4 | -1,3 | +0,5 | +0,6 | -0,3 | -1,0 | +1,1 | -0,6 | -0,5 | -0,1 | +0,4 | -0,6 | -0,1 | -0,2 | +0,5 | -0,1 | -0,9 | +1,2 | -0,2 | -0,8 |
| *Sai số (±)* | 2,5 | 2,0 | 1,9 | 1,7 | 1,4 | 2,5 | 2,0 | 1,7 | 1,6 | 1,3 | 2,0 | 2,1 | 2,0 | 1,7 | 2,0 | 2,0 | 1,7 | 1,7 | 1,4 | 1,7 | 1,4 |

## Tiền nhiều hơn trên mọi bàn

Yêu cầu: người chơi hết tiền mua đất quá sớm, thấy hụt hẫng hơn hẳn Business Tour. Xem lại, nêu ưu nhược điểm. Hỏi thêm: đủ 2/3 ô mà chỉ xây sớm được 1 nhà thì có ít quá không.

### Đo trước khi đổi

"Thiếu tiền" là tỉ lệ lần dừng ở đất chưa có chủ mà tiền mặt không đủ trả giá in. Máy đấu máy, có nhân vật, chế độ Truyền thống. Bàn 2–4 người chạy 400 ván, bàn 6 người 300 ván, bàn 8 người 200 ván. Mỗi ô ghi tiền cũ → tiền mới.

| Bàn | Thiếu tiền vòng 6–10 | Vòng 11–15 | Vòng 16–20 | Tiền mặt ở vòng 10 |
| --- | --- | --- | --- | --- |
| 2 người, 40 ô | 12% → 3% | 38% → 17% | 49% → 31% | 323 → 868 |
| 3 người, 40 ô | 8% → 2% | 23% → 7% | 33% → 16% | 442 → 1.028 |
| 4 người, 40 ô | 5% → 1% | 11% → 3% | 13% → 6% | 630 → 1.216 |
| 6 người, 48 ô | 3% → 1% | 4% → 1% | 7% → 4% | 997 → 1.644 |
| 8 người, 56 ô | 3% → 0% | 6% → 2% | 6% → 3% | 1.144 → 1.858 |

**Nguyên nhân.**

- Bàn 40 ô có 5.750 tỷ đất. Tiền vào chỉ có 1.500 khởi đầu và 200 lương mỗi vòng, còn tiền thuê đất trống thì thấp.
- Bàn 2–3 người thiếu nặng nhất, vì mỗi người phải tự mua phần đất lớn hơn.

**So với Business Tour** (theo hướng dẫn do người chơi viết trên Steam và gameplay.tips, không phải số chính thức):

- Lương ở đó bằng khoảng 1,5 lần giá một ô giao thông. Game mình bằng 1 lần (200 so với 200).
- Ở đó được xây ngay trên ô vừa dừng, và được mua lại đất của đối thủ với giá gấp đôi. Vì vậy tiền chảy nhiều hơn hẳn.

### Đã chọn

`economy.json` vẫn ghi số gốc 1.500 / 200, và có thêm `moneyScale`: tiền khởi đầu ×1,3333, lương ×1,25, áp cho **mọi bàn**.

| Bàn | Tiền khởi đầu | Lương |
| --- | --- | --- |
| 40 ô | 1.500 → 2.000 | 200 → 250 |
| 48 ô | 1.730 → 2.300 | 240 → 300 |
| 56 ô | 1.950 → 2.600 | 240 → 300 |

- **Vì sao tăng mọi bàn.** Nếu chỉ tăng bàn 40 ô thì bàn nhỏ giàu hơn bàn lớn (2.000 / 250 so với 1.730 / 240). Trong khi đó bàn lớn có vòng dài hơn và tổng giá đất cao hơn (7.450 và 9.900 so với 5.750).
- **Số riêng của nhân vật cũng nhân theo** (tiền khởi đầu, lương), nên nội tại và điểm yếu về tiền giữ đúng tỉ lệ.
  - Ví dụ: lương Thiếu gia Vin 280 thành 350 trên bàn 40 ô.
  - "Bố ơi cứu con" (`scaleWithBoard`) nhân theo hệ số tiền khởi đầu: 500 thành 670 / 770 / 870.
- **Mọi khoản khác giữ nguyên**: giá đất, tiền thuê, thuế, phạt, phí, học bổng, quà.
- **Làm tròn**: tiền khởi đầu làm tròn lên hàng chục, lương làm tròn lên, như bàn lớn vốn đã làm.
- **Test.**
  - Test luật vẫn đọc số gốc qua `baseMoney()` trong `test/helpers.ts`, giống `baseCharacters()`.
  - Số thật của từng bàn có test riêng: "money on every board" trong `tablesize.test.ts`.
- **Client.** Mẹo hướng dẫn khi ít tiền hoặc có đất thế chấp nay dùng lương thật của người chơi (`salaryOf`), thay vì số gốc.
- **Xây sớm vẫn 1 nhà khi đủ 2/3 ô** (người chơi chọn).
  - Nếu chỉ đổi luật này lên 2 nhà, tiền dồn vào nhà trên nhóm chưa đủ, nên thiếu tiền mua đất còn nặng hơn.
  - Có thể xem lại khi người chơi đã quen với mức tiền mới.

### Độ dài ván

Mô phỏng seed 505, cùng 21 kiểu bàn như bảng cân bằng bên dưới, với nhân vật đã chỉnh. Mỗi ô ghi tiền cũ → tiền mới. Bàn 48 và 56 ô đã tính Sốt đất từ vòng 20 (xem dưới). "Người đi đầu thắng" là tỉ lệ thắng của người đi lượt đầu tiên. Mức công bằng là 1 chia số người (bàn Đội: 1 chia số đội).

| Bàn | Số vòng (trung vị) | Số vòng (trung bình) | Ván Nhanh hết giờ | Người đi đầu thắng |
| --- | --- | --- | --- | --- |
| 2 người, 40 ô | 43 → 37 | 44 → 37 | 0% → 0% | 44% → 45% |
| 3 người, 40 ô | 37 → 34 | 38 → 34 | 0% → 0% | 29% → 32% |
| 4 người, 40 ô | 36 → 34 | 39 → 40 | 0% → 0% | 28% → 28% |
| 6 người, 48 ô | 44 → 42 | 54 → 57 | 0% → 1% | 24% → 22% |
| 8 người, 56 ô | 51 → 52 | 57 → 61 | 0% → 0% | 22% → 18% |
| Đội 4 người | 22 → 21 | 22 → 21 | 0% → 0% | 46% → 49% |
| Đội 6 người, 2 đội | 17 → 19 | 17 → 19 | 0% → 0% | 49% → 51% |
| Đội 6 người, 3 đội | 23 → 23 | 23 → 23 | 0% → 0% | 33% → 36% |
| Đội 8 người, 4 đội | 25 → 24 | 25 → 25 | 0% → 0% | 28% → 28% |
| Song nhân vật 2 người | 41 → 36 | 42 → 36 | 0% → 0% | 44% → 46% |
| Song nhân vật 3 người | 37 → 34 | 38 → 34 | 0% → 0% | 29% → 33% |
| Nhanh 2 người | 41 → 41 | 40 → 38 | 91% → 70% | 41% → 44% |
| Nhanh 3 người | 41 → 38 | 39 → 35 | 77% → 43% | 28% → 31% |
| Nhanh 4 người | 38 → 33 | 35 → 32 | 42% → 33% | 27% → 29% |
| Nhanh 6 người | 41 → 41 | 35 → 35 | 56% → 57% | 25% → 22% |
| Nhanh 8 người | 41 → 41 | 36 → 35 | 60% → 60% | 22% → 18% |

- **Bàn 2–3 người ngắn đi 3–7 vòng.** Đất được mua và xây sớm hơn, nên tiền thuê lớn cũng đến sớm hơn.
- **Chế độ Nhanh** có nhiều ván phân thắng thua trước khi hết giờ hơn. Bàn 2 người: 91% → 70% số ván hết giờ. Bàn 3 người: 77% → 43%.
- **Bàn 6 và 8 người gần như cũ.** Chỉ tăng tiền thì chúng dài hơn: trung bình 54 → 62 và 57 → 66 vòng, vì mỗi người có nhiều tiền đệm hơn nên lâu phá sản hơn. Bật Sốt đất từ vòng 20 trên bàn 48 và 56 ô đưa về 57 và 61 vòng.
- **Đã áp dụng: Sốt đất từ vòng 20 trên bàn 48 và 56 ô** (người chơi chọn). Ghi trong khối `economy` của `board-extended.json` và `board-large.json`; bàn 40 ô vẫn từ vòng 25. Đo với nhân vật đã chỉnh:

  | Sốt đất bắt đầu | 6 người, 48 ô | 8 người, 56 ô | Đội 6 người, 2 đội | Đội 6 người, 3 đội | Đội 8 người, 4 đội | Lệch nhân vật xa nhất |
  | --- | --- | --- | --- | --- | --- | --- |
  | Vòng 25 (như bàn 40 ô) | 45 / 62 | 57 / 66 | 19 | 25 | 26 | 3,3 |
  | **Vòng 20 (đã chọn)** | 42 / 57 | 52 / 61 | 19 | 23 | 24 | 3,5 |
  | Vòng 15 | 39 / 53 | 47 / 56 | 17 | 21 | 22 | 4,2 (phải chỉnh lại) |
  | *Tiền cũ, vòng 25* | 44 / 54 | 51 / 57 | 17 | 23 | 25 | 3,1 |

  Bàn 6 và 8 người ghi trung vị / trung bình số vòng; bàn Đội ghi trung vị. Cột cuối chỉ tính 5 kiểu bàn này. Sốt đất chỉ bật ở chế độ Truyền thống, nên bàn Nhanh không đổi. Vòng 20 không cần chỉnh lại nhân vật; vòng 15 thì phải.

  Phòng chờ ghi vòng bắt đầu theo bàn sẽ chơi (chọn "Tự động" thì theo số người, như máy chủ), và giữa bàn cờ trong ván cũng vậy.

### Cân bằng lại nhân vật

Chưa chỉnh gì thì tiền mới làm lệch nhiều nhân vật (cùng seed):

- **Nô lệ tư bản +5 đến +11 điểm %** ở mọi bàn không chia đội, +6 ở bàn Đội Nhanh 6–8 người. "Du lịch" bay tới ô giúp gom đủ nhóm màu, và giờ luôn đủ tiền mua ô đó.
  - Tăng thời gian hồi 10 → 14 vòng không đổi gì ở bàn 6–8 người: máy chỉ bay khi có ô như vậy, mà cơ hội ít hơn số lần được dùng.
  - Vì vậy chỉnh bằng tiền khởi đầu. GDD vẫn đúng: "vốn khởi đầu thấp, giảm theo số người".
- **Thợ xây −6 đến −10** ở bàn 2–3 người. Ai cũng xây sớm được, nên lợi thế xây rẻ nhỏ lại.
- **Tài xế Grab +5 đến +11** ở bàn 3–4 người. Tung lại để dừng đúng ô đất, giờ mua được ngay.
- **Thánh săn sale +4 đến +8** ở nhiều bàn.
- **Cán bộ thuế +7 đến +8** ở bàn 2 người.
- **Idol TikTok và Bác sĩ lạ +6** ở bàn Nhanh 2 người.
- **SVBK, Streamer Tộc trưởng, F0 chứng khoán, Tổ trưởng dân phố −4 đến −7** ở bàn 2–3 người. Học bổng, quà, cổ tức, tiền đóng góp là số cố định, không tăng theo lương.

Đã chỉnh như sau. Số là số gốc trong `characters.json`; trong ván, tiền khởi đầu và lương nhân theo mục 3.1 của GDD. Ký hiệu bàn: C = Truyền thống, Q = Nhanh, T = Đội, S = Song nhân vật.

- **Nô lệ tư bản**, tiền khởi đầu:
  - C2 1.700 → 1.480, S2 1.520, Q2 1.570 → 1.425, SQ2 1.420
  - C3 1.500 → 1.355, Q3 1.500 → 1.350
  - C4 1.450 → 1.250, Q4 1.400 → 1.230
  - C6 1.310 → 1.110, Q6 1.270 → 1.070, TQ6 1.150 → 930
  - C8 1.130 → 940, Q8 1.150 → 940, T8 1.000 → 850, TQ8 1.000 → 765
- **Thợ xây**, tiền khởi đầu:
  - C2 1.200 → 1.470, Q2 1.190 → 1.380
  - C3 1.200 → 1.375, Q3 1.200 → 1.410
  - T4 1.300 → 1.350
- **Tài xế Grab**:
  - C3: lương 165 → 140, hồi 7 → 9. S3 tương tự (lương 155 → 140).
  - Q3: lương 190 → 165, hồi 4 → 5. SQ3: lương 150.
  - C4: ±1 tối đa 1 lần mỗi ván (trước: 2), hồi 7 → 8.
  - Q4: lương 175 → 155, hồi 6 → 7.
  - T4: ±1 tối đa 1 lần.
  - TQ4: ±1 tối đa 1 lần, lương 150 → 120, hồi 6 → 9.
  - TQ8: lương 120 → 105.
- **Thánh săn sale**, tiền khởi đầu:
  - C2 1.580 → 1.475, S2 1.510
  - C3 1.460 → 1.330, S3 và SQ3 1.400, Q3 1.340
  - Q4 1.400 → 1.280
  - C6 1.180 → 1.000, Q6 1.250 → 1.080, TQ6 1.400 → 1.200
  - C8 1.130 → 1.050, Q8 1.150 → 1.000, TQ8 1.300 → 1.100
- **SVBK**:
  - Tiền khởi đầu 1.400 → 1.480 ở bàn 2 người và Q3, 1.450 ở C3.
  - C2 và S2: học bổng tối đa 60 → 100, khi Quỹ trống 30 → 50.
  - SQ2: khi Quỹ trống 27 → 35.
- **Streamer Tộc trưởng**, quà mỗi khi đối thủ qua Hoàng thành: C2 35 → 50, Q2 25 → 40, Q3 13 → 20.
- **Cán bộ thuế**, bàn 2 người (C2, Q2): hưởng 30% → 20% thuế của người khác, truy thu tối đa 170 hoặc 200 → 120. Bằng số Song nhân vật vốn đã dùng.
- **F0 chứng khoán**, cổ tức: C2 4% → 5,5%, Q2 3% → 4,5%, Q3 3,5% → 5%.
- **Tổ trưởng dân phố**, tiền thu về mình: C2 30 → 40, Q2 22 → 35, Q3 35 → 45.
- **Idol TikTok**, phần thưởng từ ngân hàng:
  - Q2 70% → 50%
  - S3 và T4 10% → 8%
  - SQ3 25% → 15%
- **Bác sĩ lạ**, thời gian hồi: Q2 6 → 8, Q3 8 → 10.
- **Cò đất**, hoa hồng: Q2 25 → 35.
- **Ninja Lead**, thời gian hồi: Q3 3 → 5, TQ4 6 → 7.
- **Chủ trọ**: Q3 tăng giá 20% → 25%; C6 hồi 4 → 5.
- **Tín dụng đen**, tiền khởi đầu: Q6 1.540 → 1.490.
- **Thiếu gia Vin**, lương: TQ4 300 → 330, SQ2 258 → 270.
- **Đại Ái Tiên Tôn**, tiền khởi đầu: C3 1.560 → 1.460.

Mục `byMode` dành cho Song nhân vật (`dual`) phải đứng sau mục của bàn thường cùng cỡ. Công cụ chỉnh có kiểm tra điều này.

Kết quả: lệch xa nhất ±3,5 điểm phần trăm, là F0 chứng khoán ở bàn 8 người (+3,5) sau khi bàn lớn bật Sốt đất từ vòng 20. Với Sốt đất từ vòng 25 ở mọi bàn thì là ±3,3; lần cân bằng trước: ±3,4. Cột C6, C8, T6x2, T6x3, T8x4 dưới đây đo với Sốt đất từ vòng 20. Tiền cũ, trước khi chỉnh, mọi nhân vật đều trong ±3,4; bảng đó ở mục "Cân bằng lại theo Sốt đất và Song nhân vật".

| Nhân vật | C2 | C3 | C4 | C6 | C8 | Q2 | Q3 | Q4 | Q6 | Q8 | T4 | T6x2 | T6x3 | T8x4 | TQ4 | TQ6 | TQ8 | S2 | S3 | SQ2 | SQ3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | -1,1 | +0,9 | +0,8 | +0,1 | -1,1 | -1,1 | -0,3 | -0,3 | +0,6 | -0,1 | -2,8 | -1,7 | -1,2 | -0,9 | -1,8 | -2,2 | -1,8 | -1,0 | +0,8 | +0,4 | -0,0 |
| Ninja Lead | +0,2 | -0,8 | +2,2 | +2,1 | -0,2 | -0,3 | +2,1 | +3,1 | +0,4 | +0,9 | +1,0 | +0,5 | +1,7 | +2,8 | +2,6 | +2,0 | +1,4 | +0,5 | +1,8 | +1,7 | +2,9 |
| Tài xế Grab | +1,2 | +2,5 | +2,7 | +2,9 | +1,4 | -2,6 | -0,7 | +2,9 | +2,7 | +1,3 | +2,9 | +2,3 | +1,9 | +2,9 | +2,3 | +2,4 | +3,0 | +1,9 | +2,7 | +2,6 | -0,3 |
| Idol TikTok | -2,1 | +2,0 | +2,3 | +2,5 | +1,3 | +1,5 | +1,7 | +1,2 | -0,1 | -0,5 | +3,1 | +0,9 | +2,0 | +2,3 | +1,1 | +2,0 | +1,3 | +0,0 | +3,1 | +0,5 | +2,8 |
| Cò đất | -1,4 | +0,1 | +0,2 | -1,5 | -2,6 | +0,7 | -1,6 | -1,2 | -0,6 | +0,4 | +1,3 | +1,2 | +0,0 | +0,4 | -0,3 | -2,3 | +0,2 | -2,9 | +0,3 | -1,2 | -2,9 |
| Nghiện Tarot | +2,3 | +0,1 | -2,7 | -1,5 | -2,1 | -2,7 | -2,2 | +0,7 | +0,5 | +1,2 | -1,2 | +1,1 | -0,3 | -0,4 | +1,6 | -0,3 | +0,9 | +0,8 | -1,2 | -3,2 | -0,6 |
| SVBK | -1,0 | -1,5 | -0,4 | -1,8 | -2,1 | -1,9 | -1,0 | -1,8 | -1,7 | -0,4 | -1,9 | -1,1 | -1,8 | -2,4 | -1,8 | -0,5 | -0,7 | +1,0 | -1,8 | -1,5 | -1,6 |
| Nô lệ tư bản | +0,5 | -0,3 | +2,0 | +1,9 | +1,0 | +1,7 | +2,3 | +0,3 | +1,2 | +2,6 | -0,7 | +2,3 | +1,8 | +1,2 | +1,5 | +1,0 | +2,0 | +1,0 | -0,6 | -0,5 | +1,0 |
| Con bạc | -0,4 | -1,8 | -1,2 | -2,8 | -1,1 | +1,0 | -0,4 | +1,1 | -1,0 | -1,6 | +1,3 | +1,2 | -0,7 | -2,1 | +0,2 | +1,2 | +0,1 | -0,3 | -2,1 | +0,6 | +0,1 |
| Thợ xây | -2,0 | -0,0 | -2,4 | +0,3 | +1,6 | -0,3 | +0,1 | -1,9 | -0,3 | -1,3 | -2,6 | -0,3 | +0,8 | -0,5 | -2,4 | -3,2 | -0,7 | -0,2 | -0,6 | -0,2 | -0,4 |
| F0 chứng khoán | -1,8 | -2,6 | -0,7 | +1,1 | +3,5 | +0,7 | -1,2 | -2,3 | +0,0 | -1,0 | -2,7 | -3,3 | -1,9 | -0,9 | -3,0 | -1,6 | -1,7 | -2,1 | -2,2 | -1,2 | -1,2 |
| Tổ trưởng dân phố | +0,1 | -2,4 | -1,4 | -2,5 | -0,6 | +0,3 | -0,2 | +0,9 | -1,5 | -0,6 | -1,1 | -2,1 | -0,8 | -1,1 | -2,3 | -0,3 | -1,1 | -2,7 | -2,8 | -0,2 | -0,9 |
| Thánh săn sale | -0,4 | -0,1 | +2,6 | +1,5 | +2,9 | +1,7 | -1,0 | -0,5 | +0,7 | -0,2 | +2,3 | +0,3 | +1,3 | -0,2 | +1,1 | +0,6 | +0,6 | +0,7 | +0,4 | +0,3 | +1,3 |
| Chủ trọ | -2,1 | -1,6 | -0,8 | +1,3 | +2,5 | -2,0 | -1,7 | -1,7 | -0,3 | -0,4 | -0,6 | -1,3 | -1,2 | -0,5 | +2,1 | +0,4 | -1,4 | -2,3 | -0,5 | -2,2 | -1,6 |
| Thầy phong thủy | +1,2 | +1,4 | -0,9 | -0,9 | -2,4 | -1,5 | -1,0 | -1,1 | +1,0 | -0,5 | -1,8 | -0,6 | -0,1 | -0,7 | -1,1 | +0,3 | -0,9 | +0,0 | +1,1 | -0,3 | -0,9 |
| Tín dụng đen | +2,7 | -0,7 | -2,1 | -0,7 | -0,0 | +2,8 | +0,8 | +2,1 | +1,5 | +2,6 | +0,9 | -0,6 | -0,7 | +1,7 | +0,3 | +1,5 | +0,3 | -0,0 | -1,2 | -0,5 | -1,7 |
| Bác sĩ lạ | +0,9 | +2,0 | +0,1 | -0,0 | +1,2 | +2,0 | +2,6 | -0,1 | -0,6 | -0,2 | +3,3 | +1,6 | -0,5 | +0,1 | +0,5 | -2,6 | -1,5 | +2,6 | +1,7 | +3,3 | +2,5 |
| Streamer Tộc trưởng | -1,7 | -1,2 | -1,4 | -1,7 | -2,9 | -0,5 | -0,9 | -0,6 | -2,2 | -0,8 | -1,7 | -3,4 | -0,9 | -1,0 | -3,0 | -0,0 | +0,6 | -0,7 | -1,2 | -0,7 | -0,8 |
| Cán bộ thuế | +3,2 | +2,4 | -0,8 | -0,8 | -1,3 | +1,8 | +1,9 | -2,2 | -1,2 | -0,8 | +0,3 | +0,7 | -0,5 | -0,3 | +0,5 | -0,7 | -1,7 | +2,6 | +0,7 | +2,4 | +1,2 |
| Đại Ái Tiên Tôn | +1,4 | +1,6 | +1,5 | +0,4 | +0,9 | -1,6 | +0,9 | +1,3 | +0,8 | -0,6 | +0,5 | +2,3 | +1,0 | -0,5 | +1,7 | +2,5 | +1,2 | +1,0 | +1,3 | -0,1 | +1,0 |
| *Sai số (±)* | 2,5 | 2,0 | 1,9 | 1,7 | 1,4 | 2,5 | 2,0 | 1,7 | 1,6 | 1,3 | 2,0 | 2,1 | 2,0 | 1,7 | 2,0 | 2,0 | 1,7 | 1,7 | 1,4 | 1,7 | 1,4 |


## 30 nhân vật, 160 lá thẻ, bỏ chế độ Nhanh, nhẹ máy hơn (2026-12-20)

### Yêu cầu

- Đại Ái Tiên Tôn quay ngược được cả trước khi trả thuế. SVBK: lương cứng tăng lên 350 hoặc 400 sau một số lần qua Hoàng thành.
- Bỏ chế độ Nhanh: Sốt đất đã giữ cho ván kết thúc.
- Làm lại Streamer Tộc trưởng, Tín dụng đen, Tổ trưởng dân phố. Thêm 10 nhân vật, thêm thẻ của từng nhân vật, cân bằng lại toàn bộ.
- Xem vì sao vài lá thẻ ra quá nhiều, và vì sao game lag.

### Bỏ chế độ Nhanh

- Bỏ hẳn `mode`, khối `quickMode`, `housesForHotelQuick`, `jailMaxTurnsQuick` và đồng hồ 60 phút. Điều kiện `mode` trong `byMode` cũng bỏ; còn `teams`, `dual` và `players`.
- Quỹ khuyến học và Sốt đất mặc định bật ở mọi phòng.

### Nhân vật làm lại

| Nhân vật | Trước | Nay | Vì sao |
| --- | --- | --- | --- |
| Đại Ái Tiên Tôn | quay ngược cuối lượt hoặc trước khi trả tiền thuê, hồi 6–9 vòng (đội 3–6) | thêm: **trước khi trả thuế** (`payTax`). Hồi 10–12 vòng, chơi đội 6 | Né được cả thuế nên kỹ năng mạnh hơn hẳn |
| SVBK | chỉ còn thưởng Văn Miếu và giảm giá nhóm Hồng (nội tại Tốt nghiệp đã bỏ khi có kỹ năng Săn học bổng) | **Tốt nghiệp trở lại**: từ lần qua Hoàng thành **thứ 3** (đội: thứ 2), lương ít nhất **350**, bàn 48 và 56 ô **400**. Số này là tỷ ghi thẳng, không nhân theo bàn. Học bổng tối đa 80 ở mọi bàn | Theo yêu cầu |
| Streamer Tộc trưởng | Lên sóng: chỉ hứng thuế, phí, phạt của đối thủ, hồi 4–10 vòng | nhận **quà mở màn 60** ngay khi bật, hứng như cũ, và đến lượt kế người xem (ngân hàng) tặng thêm **20% mọi khoản tiền thuê đối thủ trả**; hồi 5 vòng ở mọi bàn | Bản cũ hay về tay không: một vòng không phải lúc nào cũng có ai nộp thuế |
| Tín dụng đen | cho vay nóng 30% lãi; Giải ngân ép một đối thủ **ngẫu nhiên** vay, trả lại ×1,4 | thêm nội tại **con nợ trả tiền thuê cao hơn 30%** khi dừng ở đất của mình; Giải ngân **chọn được người vay**, trả lại ×1,6 | Cho vay giúp đối thủ sống lâu hơn; nay món nợ có sức ép thật |
| Tổ trưởng dân phố | điểm yếu: qua Hoàng thành góp 40 vào Quỹ | bỏ điểm yếu; thêm nội tại **phí xây dựng**: đối thủ xây nhà, khách sạn hay công trình đều nộp cho mình; Họp tổ thu nhiều hơn (bàn 4 người: 40 → 90) | Không có nguồn thu nào ngoài kỹ năng |

### 10 nhân vật mới

Từ phác họa của chủ dự án; cột cuối ghi chỗ đã đổi hoặc thêm.

| ID | Nhân vật | Nội tại | Kỹ năng | Đổi hoặc thêm so với phác họa |
| --- | --- | --- | --- | --- |
| C21 | Cảnh sát | ai vào Bãi giữ xe, vì bất cứ lý do gì, cũng nộp tiền cho mình | Bắt giữ một đối thủ bất kỳ | — |
| C22 | Hướng dẫn viên du lịch | mỗi lần qua Hoàng thành lương tăng thêm một nấc (10, bàn lớn 20) | **Dẫn tour**: thay cho tung xúc xắc, đi thẳng về Hoàng thành nhận lương; đối thủ đứng trên đường đi mua vé | Thêm kỹ năng |
| C23 | Kỹ thuật viên | trả nửa tiền ở ô điện, nước | Tăng ca: tung thêm một lần trước lượt chính; chỗ dừng giữa chừng chỉ cho mua đất trống hoặc nhận Quỹ ở Văn Miếu, không trả tiền, không rút thẻ | Làm rõ "không cần trả tiền" để không né được cả thẻ xấu lẫn ăn thẻ tốt |
| C24 | Tù nhân | ngồi tù: tiền thuê mọi ô tăng, và nhận lương sau mỗi lượt | Tự thú: vào tù ngay | — |
| C25 | Phú thợ điện | xây Hạ áp → Trung áp → Cao áp → Siêu cao áp ở Điện lực; mua ô này giảm 30%; ép mua lại với 150% giá gốc | Lắp điện mặt trời: đến hết ván, một phần tiền thuê của ô đã chọn về tay mình | Lắp được cả trên đất mình (khi đó ngân hàng trả thêm phần đó) để kỹ năng không vô dụng lúc đầu ván |
| C26 | Thủy Tinh | như trên với Nước sạch: Giếng khoan → Trạm bơm → Nhà máy nước → Thủy cung | Dâng nước: chọn 1 cạnh bàn, đất đối thủ ở đó giảm nửa tiền thuê trong vài lượt của mình, **đất mình ở đó tăng nửa** | Thêm phần tăng: chỉ giảm thuê thì chính người dùng cũng thiệt |
| C27 | MC danh hài | đối thủ rút thẻ thì ngân hàng trả cát xê cho mình | Nâng đỡ: đối thủ sắp trả thuê cho người khác bị chuyển sang ô đắt nhất của mình mà vẫn rẻ hơn ô đó. **Khi chỉ còn 2 phe**: đối thủ dừng ở ô của mình thì chuyển sang ô đắt kế tiếp của mình | Thêm nội tại; cách chơi ở bàn 2 người |
| C28 | Thuyền trưởng | xây Bến đậu → Kho hàng → Sào huyệt trên bến xe, ga, sân bay | Ra khơi: thay cho tung xúc xắc, tới một bến bất kỳ | Dịch chuyển là kỹ năng, không phải nội tại |
| C29 | J79 | ai tung đôi, kể cả mình, ngân hàng trả tiền bản quyền cho mình | Mở concert trên một ô đất của mình: đến lượt kế, đối thủ đi ngang qua hay dừng lại đều mua vé bằng 25% tiền thuê ô đó | Thêm nội tại. Lời thoại giữ trung tính, không nhắc người thật |
| C30 | Tiếp viên hàng không | giữ Nội Bài (không thế chấp) thì đối thủ dừng ở ô **sát hai bên** được đưa ra sân bay và trả tiền ở đó; tiền thuê sân bay cao hơn; mua ô này giảm 30%, ép mua lại 150% | Bay nhanh: sau khi tung, tung thêm viên thứ ba và đi thêm | Ô bên cạnh tùy bàn: 40 ô là Hồ Tây và Hanoi Event, 48 ô P28 và P18, 56 ô P14 và P15. Ô đã có nhà thì không đưa đón, để không cướp tiền thuê lớn của chủ ô |

- **Nội tại ẩn**: Phú thợ điện và Thủy Tinh cùng đội (hoặc cùng một người ở Song nhân vật) thì tiền thuê ô Điện lực và Nước sạch nhân đôi. Bảng nhân vật chỉ ghi "Nội tại ẩn: ???" cho đến khi cả hai về cùng một phe; lúc đó nó hiện ra cho cả bàn với tên "Điện nước hợp bích" (theo yêu cầu của chủ dự án).
- **Hiệu ứng Nâng đỡ**: quân cờ dừng ở ô cũ 2 giây (`config.json` → `animation.pullMs`, máy chủ cũng tính vào thời gian chờ của máy) trong lúc bàn cờ báo ai kéo ai, từ ô nào sang ô nào, trả bao nhiêu thay vì bao nhiêu, kèm mũi tên nối hai ô.
- Công trình trên bến, điện, nước dùng chung luật với nhà: chỉ xây trong lượt mình, không giao dịch, không thế chấp khi còn công trình, bán lại được nửa giá. Không tính vào kho nhà của ngân hàng.
- Ép mua (`forceBuy`): chỉ trong lượt của mình, khi không còn gì đang chờ. Chủ cũ nhận đủ tiền; công trình trên ô được bán trả họ nửa giá; ô đang thế chấp thì ngân hàng thu tiền chuộc trước.

### Thẻ

- **Vì sao "cà phê Hồ Tây" ra nhiều**: việc xáo bài không sai. Trong 26 lá Cơ hội có 2 lá cùng đưa tới Hồ Tây (CH03 và CH22), và mỗi ván trộn lại từ đầu nên lá vừa thấy ở ván trước có thể ra ngay lượt đầu ván sau.
- CH22 đổi thành "Xem pháo hoa từ đài quan sát Lotte". Phòng nhớ các lá đã rút và đặt chúng ở nửa dưới bộ bài của ván sau (`recentCards`).
- Thêm 63 lá: 160 lá tất cả. Nhân vật nào cũng có ít nhất hai lá nhắc tới mình, thường là một lá lợi và một lá hại. Lá của nhân vật chỉ vào bộ khi nhân vật đó có trong ván (`needsCharacter`), để bộ bài không đầy những lá chỉ chạy phương án dự phòng.
- Loại thẻ mới: nhận một phần Quỹ (CD25), hồi kỹ năng ngay (CH32, CD26, CH37, EV82), đặc xá (EV48), đấu giá một ô trống ngẫu nhiên (EV49).

### Lag

Đo bản đang phát hành (4abf10c) và bản này bằng cùng một kịch bản: bàn 56 ô, 8 người, 45 nước đi liên tiếp, màn hình 1366×768, một máy tính khá nhanh. Số là trung vị. Máy yếu và điện thoại chưa đo trực tiếp: ở đó các con số lớn hơn nhiều lần, tỉ lệ giảm thì tương tự.

| | Trước | Nay |
| --- | --- | --- |
| Lệnh vẽ mỗi khung hình 3D, đầu ván | 143 | 25 |
| Lệnh vẽ mỗi khung hình 3D, bàn kín nhà và khách sạn | 626 | 91 |
| Thời gian máy tính cho một khung 3D, bàn kín nhà | 1,6 ms | 0,4 ms |
| Giao diện xử lý một nước đi, đầu ván | 3,6 ms | 2,5 ms |
| Giao diện xử lý một nước đi, bàn kín nhà | 5,4 ms | 2,9 ms |
| Mở khung mua đất, xây nhà | 24 ms | 10 ms (lần đầu 23 ms) |
| Lần khựng dài nhất trong 45 nước đi đầu ván | 166 ms | 70 ms |

- Quân cờ và nhà trước đây là hàng chục mảnh rời, mỗi mảnh một lệnh vẽ. Nay mỗi quân, mỗi cụm nhà gộp thành 2 khối (nét mực và thân tô màu theo đỉnh).
- Mỗi lần mua đất, xây nhà, khung 3D mở một ngữ cảnh GPU mới. Nay tất cả dùng chung một khung.
- Cảnh 3D ngừng vẽ ngay khi xúc xắc đã nằm yên (khoảng 2,5 giây sau khi tung; trước đây vẽ tiếp tới khoảng 4,5 giây). Bàn 2D chỉ vẽ lại những ô có thay đổi.
- Không phải do máy chủ: mỗi nước đi xử lý dưới 0,1 ms, gói tin khoảng 4,5 KB, máy chủ đặt ở Singapore.

### Cách xếp trong ô

Icon trước đây chỉ được phần chỗ mà tên và giá để lại. Đo trên bàn 56 ô rộng 590 px: 27/56 icon thấp hơn 12 px, sáu icon mất hẳn, sáu giá tiền bị cắt. Nay:

- Ô ở hai cạnh bên thấp và rộng nên giá đứng cạnh icon, tên nằm dưới cả hai.
- Mỗi tên ô có cỡ chữ riêng (`lib/tileFit.ts`): lớn nhất có thể mà icon vẫn còn chỗ và tên vẫn nằm trọn trong ô. Tên mới thêm vào `board.json` cũng tự có cỡ chữ; test báo nếu tên quá dài.
- Mọi kích thước trong ô tính theo cạnh ngắn của ô, nên bàn 40, 48 và 56 ô giống nhau ở mọi bề rộng.
- Màn quá hẹp để hiện tên thì icon và giá to lên, dùng luôn chỗ của tên.

Cùng cách đo ấy: icon nhỏ nhất 10,9 px, bốn icon dưới 12 px, không giá nào bị cắt. Đo lại trên cả ba bàn ở 16 bề rộng từ 300 đến 1000 px, lúc đất chưa bán và giữa ván: không ô nào tràn.

### Phiên bản

Máy chủ từ chối trang mở từ bản cũ (khác danh sách nhân vật, thẻ, hoặc `PROTOCOL`) và báo tải lại trang: bản cũ không biết vẽ nhân vật và thẻ mới. Vì vậy **phải tải bản build mới lên itch.io ngay sau khi máy chủ chạy bản này**.

### Cân bằng lại

- Cách làm khác trước: kỹ năng và nội tại giữ số tròn, dễ nhớ và gần giống nhau ở mọi bàn; **tiền khởi đầu là núm chỉnh riêng của từng nhân vật ở từng loại bàn** (trường `startingCash`, có thể ghi đè trong `byTableSize` và `byMode`; `characterFor` tự thêm vào nội tại hoặc điểm yếu). Trước đây đa số bắt đầu bằng 1.500, còn các con số của kỹ năng thì lẻ tẻ.
- Bàn 6 và 8 người: 100 tỷ tiền khởi đầu chỉ đổi được 1,0 và 0,6 điểm %, nên nhân vật nào chạm giới hạn (1.000 hoặc 2.000) thì chỉnh thêm kỹ năng.
- Công cụ tự chỉnh: chơi thử hai lần với tiền khởi đầu lệch ±200, khớp đường thẳng cho từng nhân vật, rồi hai bước sửa. Sau đó chơi lại với seed chưa dùng để kiểm chứng. Bàn 5 và 7 người dùng chung kỹ năng với bàn 6 và 8 người nhưng có tiền khởi đầu riêng (mục `teams: false` trong `byMode`): để chung thì Hướng dẫn viên du lịch lệch +9,0 ở bàn 5 người. Bàn 8 người chia đội chỉnh theo trung bình của 2 đội và 4 đội.

Kiểm chứng bằng 216.000 ván bot trên 14 loại bàn, với hai seed không dùng lúc chỉnh (909 và 505). Nhân vật lệch xa nhất là Tiếp viên hàng không ở bàn 8 người chia 2 đội, **−3,0 điểm %**; 97% số ô trong bảng lệch không quá 2 điểm, 79% không quá 1 điểm. Trước đợt này mức lệch xa nhất là khoảng 3,5 điểm với 20 nhân vật.

Mỗi ô là tỉ lệ thắng trừ mức công bằng (ví dụ bàn 4 người: 25%), tính bằng điểm %. Cột: C2–C8 là bàn thường 2–8 người; T4 là 4 người chia 2 đội; T6×2, T6×3, T8×2, T8×4 là 6 và 8 người chia 2, 3, 4 đội; S2, S3 là Song nhân vật 2 và 3 người. Đây là kết quả của bot: người chơi giỏi có thể khai thác một số kỹ năng tốt hơn bot (Nâng đỡ, Tăng ca, Bay nhanh, Dâng nước).

| Nhân vật | C2 | C3 | C4 | C5 | C6 | C7 | C8 | T4 | T6×2 | T6×3 | T8×2 | T8×4 | S2 | S3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | +0,6 | −0,2 | +0,2 | +0,5 | +0,5 | −0,3 | −0,1 | +0,8 | −1,3 | −0,4 | +0,5 | −0,1 | −0,1 | 0,0 |
| Ninja Lead | +1,0 | +0,9 | −0,1 | −0,1 | +1,3 | +0,4 | +0,6 | 0,0 | +0,9 | 0,0 | −0,1 | −0,8 | +2,1 | +0,5 |
| Tài xế Grab | −0,2 | +0,8 | 0,0 | +0,5 | +0,9 | −1,3 | −0,1 | +0,4 | −2,1 | +0,8 | −1,1 | +0,4 | +0,9 | −0,9 |
| Idol TikTok | +0,6 | +0,2 | 0,0 | −0,1 | −0,1 | +0,4 | 0,0 | −1,0 | −0,9 | +1,4 | −0,3 | −2,2 | 0,0 | −0,1 |
| Cò đất | +0,5 | −0,8 | 0,0 | +0,7 | −0,6 | +0,8 | −1,1 | −0,2 | +1,1 | −1,9 | +0,7 | −0,2 | −0,5 | −0,2 |
| Nghiện Tarot | −0,5 | +0,5 | +0,6 | −0,6 | −1,1 | −0,4 | −0,8 | −0,2 | +0,4 | +0,4 | +1,1 | −1,2 | −0,9 | −0,1 |
| SVBK | +0,5 | −0,1 | −1,3 | −0,1 | +0,4 | +0,2 | −0,4 | +0,5 | −0,9 | +1,2 | −0,1 | +0,3 | +0,8 | −0,8 |
| Nô lệ tư bản | +0,2 | +0,2 | +1,3 | −0,6 | 0,0 | +0,5 | +0,9 | +0,3 | +0,4 | +2,0 | +0,9 | +1,0 | 0,0 | −0,4 |
| Con bạc | −0,3 | −0,6 | −1,1 | −0,2 | −0,5 | +0,3 | 0,0 | −1,0 | −0,3 | −0,2 | +1,0 | −1,1 | −0,7 | +0,9 |
| Thợ xây | −0,5 | −1,5 | −0,8 | −0,2 | +0,1 | −0,3 | −0,1 | −0,3 | +0,5 | −0,7 | −0,4 | +0,6 | +0,3 | +0,4 |
| F0 chứng khoán | −0,6 | −0,1 | −0,1 | −0,7 | −0,3 | −0,3 | +0,2 | +0,5 | +0,1 | −0,5 | +0,2 | −0,4 | 0,0 | −0,6 |
| Tổ trưởng dân phố | −0,2 | +0,1 | −0,2 | +0,4 | +0,3 | +0,6 | +0,7 | −0,2 | 0,0 | −0,3 | +0,6 | −0,2 | −0,3 | +0,9 |
| Thánh săn sale | +0,5 | +1,2 | +0,3 | +1,2 | +0,1 | +0,2 | −0,3 | +0,3 | −2,4 | +2,5 | −1,3 | +1,3 | +0,5 | +1,0 |
| Chủ trọ | +0,2 | −0,1 | +0,1 | −0,7 | −1,0 | +0,2 | +0,6 | +0,2 | +0,7 | −1,1 | −0,5 | −0,4 | +0,7 | +0,5 |
| Thầy phong thủy | +1,0 | −0,3 | −0,9 | −0,3 | −1,4 | −1,5 | −1,3 | +0,3 | +1,3 | −1,0 | −0,2 | −0,2 | +1,3 | +0,8 |
| Tín dụng đen | 0,0 | −0,4 | +0,4 | +0,2 | +0,6 | −0,3 | +0,2 | 0,0 | +0,9 | −1,0 | +0,4 | +1,4 | −0,4 | +0,5 |
| Bác sĩ lạ | −0,3 | −0,1 | +1,1 | −0,6 | −0,9 | −1,1 | +0,6 | +0,2 | +0,9 | −0,1 | +1,5 | −1,1 | −0,1 | −0,6 |
| Streamer Tộc trưởng | −0,5 | +0,7 | −0,2 | −0,1 | +0,3 | −0,8 | +0,8 | −0,2 | +1,7 | −1,2 | +0,1 | +1,6 | −0,3 | +0,3 |
| Cán bộ thuế | −0,8 | 0,0 | −0,3 | −0,7 | +0,1 | −0,9 | −0,6 | +0,1 | +0,9 | −0,4 | −1,2 | +0,7 | +0,3 | −0,4 |
| Đại Ái Tiên Tôn | −1,3 | −0,5 | +0,1 | +0,1 | −0,5 | +1,1 | −0,1 | −0,4 | −0,7 | +0,8 | −0,4 | +1,7 | −0,8 | −0,5 |
| Cảnh sát | +0,6 | −0,3 | −0,1 | −0,3 | −0,6 | +0,5 | −0,2 | −0,9 | +0,4 | +0,2 | −1,1 | −0,3 | +1,0 | −0,1 |
| Hướng dẫn viên du lịch | +0,7 | −0,1 | +1,1 | +1,2 | −0,1 | +0,9 | −1,9 | +0,4 | +0,6 | −0,4 | +1,6 | −1,9 | −0,1 | +0,2 |
| Kỹ thuật viên | −0,7 | +0,8 | −0,6 | −0,1 | +0,5 | +0,1 | +0,3 | +1,1 | −1,0 | +1,5 | −2,4 | +1,4 | −0,5 | −0,2 |
| Tù nhân | −0,5 | −0,1 | +0,2 | 0,0 | +0,4 | −0,9 | +0,1 | 0,0 | −0,6 | −1,7 | +0,1 | +0,3 | +0,5 | −0,4 |
| Phú thợ điện | −0,6 | +0,4 | 0,0 | +0,3 | +0,5 | +0,5 | −0,2 | 0,0 | −0,4 | +1,4 | −1,6 | +1,7 | +0,1 | −1,2 |
| Thủy Tinh | +0,4 | −0,4 | +0,7 | −0,1 | −0,4 | +0,8 | +0,1 | +0,3 | +0,2 | −0,8 | +2,3 | −2,7 | −0,7 | −0,1 |
| MC danh hài | +1,6 | −0,8 | −0,3 | −1,0 | −0,2 | +0,2 | +0,4 | +0,7 | +2,3 | −1,6 | +2,7 | −1,5 | 0,0 | 0,0 |
| Thuyền trưởng | −0,2 | +0,1 | −0,1 | −0,1 | 0,0 | +0,8 | 0,0 | −0,8 | −0,3 | −0,8 | −0,5 | +1,0 | −0,2 | −0,6 |
| J79 | −0,3 | −0,6 | −0,2 | −0,1 | +0,6 | +0,6 | −0,5 | −1,1 | −1,0 | +0,7 | +0,3 | −1,3 | −2,3 | +1,2 |
| Tiếp viên hàng không | −0,7 | +1,1 | 0,0 | +1,3 | +1,2 | −0,8 | +2,3 | +0,3 | −1,5 | +1,1 | −3,0 | +2,2 | −0,5 | +0,1 |
| *sai số ±* | 1,4 | 1,3 | 1,2 | 1,1 | 1,1 | 1,0 | 0,9 | 1,4 | 1,4 | 1,3 | 1,3 | 1,2 | 1,4 | 1,3 |
| *số vòng (trung vị)* | 37 | 34 | 35 | 36 | 43 | 41 | 49 | 21 | 19 | 23 | 17 | 25 | 37 | 35 |

## 2026-12-21: góp ý sau khi chơi bản 30 nhân vật

### Sốt đất chỉ nhân đất đủ bộ, và Thuế đầu cơ

Người chơi thấy từ khi có Sốt đất thì không ai giao dịch nữa: đất lẻ cũng tăng giá thuê, nên cứ ôm là lời. Luật mới:

- Đất đủ bộ tăng như cũ. Đủ bộ là nhóm màu đủ ô, hoặc từ 2 bến hay 2 ô điện nước (`landRushHeld`).
- Đất lẻ tăng chậm hơn 2 nấc, tức 20 vòng (`landRushLoneLag`).
- **Thuế đầu cơ** (`speculationTax`, 10%): đã có nhóm đủ bộ mà còn giữ đất lẻ thì mỗi lần qua Hoàng thành nộp 10% giá in từng ô lẻ. Người chưa có bộ nào không phải nộp.

Phương án đầu tiên là đất lẻ không bao giờ tăng. Đo bằng bot thì ván không có hồi kết: ở bàn 6 người, số ván chạm giới hạn 200 vòng tăng từ 1% lên 22%, thuế 10–50% cũng không kéo xuống được. Vì vậy đất lẻ vẫn tăng, chỉ chậm hơn. So luật cũ → luật mới, 3.900 ván mỗi ô:

| | 4 người | 6 người | 8 người |
| --- | --- | --- | --- |
| Người đủ bộ đầu tiên thắng | 39,7 → 39,5% | 40,7 → 41,9% | 44,1 → 45,4% |
| Ván chạm giới hạn 200 vòng | 0,3 → 0,6% | 1,1 → 2,0% | 0,4 → 1,1% |
| Số vòng (trung vị) | 38 → 38 | 48 → 49 | 57 → 63 |

Giới hạn của phép đo: bot chỉ giao dịch để hoàn thành nhóm, nên số giao dịch mỗi ván không đổi và thuế hầu như không đổi tỉ lệ thắng. Mô phỏng chỉ cho thấy luật mới không làm hỏng ván; người thật có giao dịch nhiều hơn hay không thì phải chơi mới biết.

### Cảnh sát được chọn Miễn hay Vào

- Nội tại `jail_choice`: mỗi lần chính mình sắp vào Bãi giữ xe (ô CSGT, thẻ, tung đôi lần 3) đều được hỏi, không tốn tiền, không giới hạn. Hết giờ là Miễn. Song nhân vật có Tự thú của Tù nhân thì tự thú không hỏi.
- Bot chọn Vào khi còn dưới 10 ô chưa có chủ, vì lúc đó ngồi tù tránh được tiền thuê.
- `PROTOCOL` lên 2: trang bản cũ không biết câu hỏi này, nên máy chủ từ chối và báo tải lại.

### Giật ở bàn 3D

Đo bàn 8 người cuối ván trên máy có chạy thêm một game khác: bản cũ 24–39 khung hình/giây, bản mới 60 ở cả ba lượt đo xen kẽ. Ván thật qua máy chủ: số lần khựng trên 34 ms từ 12–19 xuống 6 lần mỗi phút.

- `.board` có cả `box-shadow` lẫn `outline`: Chrome vẽ lại cả trang ở mỗi khung hình 3D, càng nhiều nhà và cờ càng nặng. Viền ngoài giờ là một vòng `box-shadow`.
- Khung nổi dịch lại shader mỗi lần hiện: giờ dùng chung vật liệu với bàn cờ.
- Cờ và công trình bỏ bóng đổ `filter`, thay bằng viền vẽ sẵn.
- Khung hình vẫn chậm kéo dài thì bàn 3D tự giảm độ nét, thấp nhất 60%.

### Cân bằng lại

Chỉ đổi tiền khởi đầu: Thuyền trưởng giảm ở bàn 5, 6, 7, 8 người (1.460 → 1.410, 1.320 → 1.210, 1.460 → 1.400, 1.190 → 1.070); Hướng dẫn viên du lịch tăng ở bàn 8 người (2.000 → 2.100). Nhân vật lệch xa nhất là Thủy Tinh ở bàn T8×4, −3,3 điểm %; 96% số ô trong bảng lệch không quá 2 điểm. Bàn C5–C8 đo sau khi chỉnh với seed 909; các bàn còn lại không đổi số liệu nhân vật, đo với seed 505.

| Nhân vật | C2 | C3 | C4 | C5 | C6 | C7 | C8 | T4 | T6×2 | T6×3 | T8×2 | T8×4 | S2 | S3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | +0,6 | −0,4 | 0,0 | −0,1 | +0,9 | +0,3 | −0,4 | +0,7 | −1,5 | +0,2 | +0,6 | −0,6 | −0,7 | −0,7 |
| Ninja Lead | −0,5 | +1,0 | 0,0 | +0,7 | +0,8 | +1,0 | −0,2 | +0,1 | +0,9 | −0,3 | −0,1 | −0,7 | +0,3 | +0,8 |
| Tài xế Grab | −0,8 | +0,9 | +0,9 | +1,6 | +1,4 | −0,3 | +1,6 | +0,5 | −1,4 | +1,2 | −0,6 | −0,5 | 0,0 | −0,9 |
| Idol TikTok | +0,3 | +0,9 | −0,9 | −0,8 | −0,5 | −0,1 | −1,1 | −1,4 | −0,6 | +0,6 | −0,5 | −2,3 | −0,4 | +0,1 |
| Cò đất | +0,2 | −1,4 | −0,1 | 0,0 | −1,9 | +1,0 | −0,3 | −0,5 | +0,8 | −1,7 | +0,7 | −0,4 | −1,0 | +0,3 |
| Nghiện Tarot | +0,4 | +1,1 | +0,7 | −0,1 | −1,7 | −1,2 | −1,3 | 0,0 | +0,9 | −0,3 | +1,1 | −0,4 | +0,4 | −0,3 |
| SVBK | −0,1 | 0,0 | −1,6 | −0,2 | 0,0 | +0,1 | −0,4 | +0,3 | −1,0 | +1,5 | −0,1 | 0,0 | +1,0 | −0,1 |
| Nô lệ tư bản | +1,7 | +1,2 | +0,7 | +0,1 | +0,9 | +1,1 | +1,5 | +0,2 | +0,8 | +1,7 | +0,8 | +1,5 | +0,2 | +0,8 |
| Con bạc | −0,5 | −1,1 | −0,8 | +1,1 | −0,1 | −1,0 | −0,3 | −1,0 | −0,5 | +0,2 | +1,4 | −0,5 | −1,6 | +0,9 |
| Thợ xây | 0,0 | −2,1 | −1,5 | −0,1 | −1,3 | −0,7 | −0,1 | −0,3 | +0,4 | −0,7 | −0,6 | +0,2 | +0,2 | −0,6 |
| F0 chứng khoán | −0,9 | 0,0 | −1,1 | −0,2 | +0,5 | +0,3 | −0,1 | +0,5 | +0,1 | −0,2 | +0,1 | −1,3 | −0,6 | 0,0 |
| Tổ trưởng dân phố | +0,4 | +0,4 | +0,1 | −1,1 | −0,5 | +0,2 | −0,4 | −0,2 | +0,1 | +0,3 | +0,5 | −0,5 | −0,5 | +1,0 |
| Thánh săn sale | +2,0 | +0,7 | −0,1 | +0,3 | +1,4 | 0,0 | −0,2 | +0,2 | −2,6 | +2,1 | −0,9 | +1,8 | +1,9 | +1,3 |
| Chủ trọ | −0,6 | +0,4 | −0,1 | −0,3 | −1,0 | −0,4 | +0,1 | +0,1 | +1,1 | −1,1 | −0,5 | −0,2 | +1,9 | +0,4 |
| Thầy phong thủy | +0,3 | +0,1 | +0,2 | −0,3 | −0,6 | −1,4 | −1,3 | +0,1 | +1,2 | −0,5 | −0,2 | +0,1 | +1,2 | −0,2 |
| Tín dụng đen | −0,4 | −0,7 | 0,0 | +0,4 | −1,0 | 0,0 | −0,1 | +0,3 | +0,7 | −0,8 | −0,3 | +2,0 | +0,5 | −0,4 |
| Bác sĩ lạ | −0,2 | +0,6 | +2,1 | +0,1 | −0,2 | −2,0 | +0,3 | −0,1 | +1,4 | −0,9 | +1,7 | +0,9 | −1,9 | −0,5 |
| Streamer Tộc trưởng | +0,2 | +0,4 | +0,4 | −0,7 | +0,4 | +0,2 | +1,1 | −0,3 | +1,4 | −2,1 | 0,0 | +2,0 | +0,1 | +0,5 |
| Cán bộ thuế | +0,1 | +1,2 | −0,1 | −0,6 | 0,0 | −1,0 | −0,5 | +0,3 | +1,0 | −0,2 | −1,1 | +0,5 | +1,0 | +0,4 |
| Đại Ái Tiên Tôn | −0,3 | +1,3 | +1,1 | 0,0 | −0,5 | +0,5 | +0,6 | −0,3 | −0,4 | +1,3 | −0,7 | +1,8 | −1,0 | −0,7 |
| Cảnh sát | +1,1 | 0,0 | +1,2 | +0,9 | +0,4 | +0,9 | +0,9 | −0,5 | −0,6 | +0,9 | −0,4 | −0,5 | +2,2 | +0,1 |
| Hướng dẫn viên du lịch | +1,3 | −0,8 | +0,2 | +0,6 | −0,4 | +0,3 | −2,3 | +0,3 | +0,5 | −0,5 | +1,1 | −2,5 | +0,6 | −0,1 |
| Kỹ thuật viên | −1,6 | −0,8 | −1,3 | −0,1 | +0,1 | +0,3 | +1,0 | +1,2 | −1,3 | +1,7 | −2,1 | +1,9 | −0,6 | −0,6 |
| Tù nhân | −0,4 | −0,1 | −0,8 | 0,0 | −1,2 | −1,3 | −0,5 | −0,8 | −0,5 | −0,8 | 0,0 | +0,1 | +0,6 | 0,0 |
| Phú thợ điện | −1,2 | −1,3 | −0,5 | −0,1 | +0,2 | −0,6 | +0,5 | +0,6 | −0,7 | +0,4 | −1,7 | +0,6 | −1,3 | −2,2 |
| Thủy Tinh | −1,6 | −2,3 | −0,7 | −0,3 | 0,0 | +0,7 | −0,9 | +0,2 | −0,1 | −1,3 | +1,7 | −3,3 | −1,4 | −1,2 |
| MC danh hài | +0,5 | −1,1 | −0,2 | −1,2 | +0,7 | +0,2 | +0,7 | +0,7 | +2,2 | −1,6 | +2,8 | −1,3 | +0,1 | +0,4 |
| Thuyền trưởng | +1,6 | +1,3 | +1,2 | +1,2 | +1,1 | +0,5 | +0,5 | −0,4 | −0,8 | −0,9 | −0,5 | +0,6 | +1,0 | +0,3 |
| J79 | −1,4 | −0,1 | +0,6 | −1,3 | +0,5 | +1,6 | +0,3 | −1,0 | −0,4 | +0,9 | +0,4 | −0,9 | −0,7 | +1,2 |
| Tiếp viên hàng không | −0,2 | +0,7 | +0,4 | +0,5 | +1,7 | +0,7 | +1,2 | +0,5 | −1,1 | +0,8 | −2,8 | +2,1 | −1,3 | −0,2 |
| *số vòng (trung vị)* | 37 | 34 | 35 | 37 | 43 | 42 | 54 | 21 | 19 | 23 | 17 | 25 | 37 | 35 |

## 2026-12-22: đánh thức máy chủ, chọn ô trên bàn cờ, kỹ năng phụ

### Đánh thức máy chủ từ itch

Đo trên trang itch thật, máy chủ đã ngủ hơn 15 phút:

- Bản cũ, bấm "Chơi với máy" ngay: yêu cầu đánh thức và yêu cầu tạo phòng đi cùng lúc, cổng của Render trả 429 (không có CORS), sau đó chuyển sang trang kiểm tra trình duyệt (`cf-mitigated: challenge`). Trang cứ gọi lại, 3 phút sau báo không nối được, máy chủ vẫn ngủ.
- Chỉ một yêu cầu `GET /health` rồi chờ: máy chủ dậy sau 13–14 giây.

Vì vậy trang chủ chỉ có một yêu cầu một lúc, mọi việc khác (tạo phòng, vào phòng, lấy lại ghế) đợi máy chủ dậy. Mỗi lần gọi lại cách nhau xa dần, từ 10 tới 40 giây.

Bản đầu còn có nút mở trang của máy chủ. Chủ dự án bỏ: người chơi sẽ chơi luôn ở trang Render, và máy chủ vẫn không tự dậy (3 phút sau báo lỗi). Khi đang ngủ, Render chặn theo từng người gọi (`x-render-routing: hibernate-rate-limited`), nhiều dự án khác gặp đúng như vậy, nên không có cách gọi dậy nào chắc chắn. Vì vậy máy chủ **không ngủ nữa**: nó tự gọi địa chỉ công khai của mình 10 phút một lần (`server/src/stayAwake.ts`). Render ghi rõ có truy cập ít nhất mỗi 15 phút thì dịch vụ chạy tiếp; một dịch vụ dùng 744 trong 750 giờ miễn phí mỗi tháng.

### Chọn ô trên bàn cờ

14 kỹ năng dùng lên ô, cạnh bàn hoặc nhóm màu chọn ngay trên bàn cờ (`client/src/lib/tilePick.ts`), không còn menu. Ô sáng lên đúng là những ô luật cho phép, có test đối chiếu với engine. Bấm lần đầu chỉ chọn, lần hai mới dùng, vì trên điện thoại ô nhỏ dễ bấm nhầm.

### Kỹ năng phụ (`extraSkill`)

- Tổ trưởng dân phố, Streamer Tộc trưởng và Hướng dẫn viên du lịch có kỹ năng thứ hai, hồi riêng với kỹ năng chính. Dẫn tour hồi nhanh hơn trước (bàn 4 người: 8 → 6 lượt; 2 người: 16 → 10; 3 người: 12 → 8).
- "Đi xích lô" miễn phí, hồi 3 lượt làm Hướng dẫn viên thắng hơn mức công bằng 27 điểm %: chọn được ô để đứng là rất mạnh. Vì vậy có tiền xe theo số ô và hồi lâu hơn. Đổi lại, tiền khởi đầu của ba nhân vật này thấp hơn trước.
- `PROTOCOL` lên 3.

### Luật làm rõ khi rà soát

- Đại Ái Tiên Tôn: lượt bắt đầu trong Bãi giữ xe thì không quay ngược được. Đồng đội giao dịch trong lượt đó cũng chặn quay ngược, vì chung ví.
- Concert chỉ bán vé khi ô còn thuộc phe J79 và chưa thế chấp.
- Thẻ kiểm tra nồng độ cồn bỏ qua người đang ở Bãi giữ xe.
- Ô bị lập biên bản đổi chủ thì vẫn không thu được tiền thuê tới hết hạn, kể cả khi về tay Tổ trưởng.
- Chưa đổi, chờ chủ dự án quyết: chơi đội, Thanh tra thuế (EV10) lấy 10% ví chung một lần cho mỗi thành viên.

### Cân bằng

Đổi tiền khởi đầu của Tổ trưởng, Streamer, Hướng dẫn viên ở mọi loại bàn, và của Idol TikTok, Nô lệ tư bản, Thợ xây, Cảnh sát, Phú thợ điện, Thủy Tinh, MC danh hài, Thuyền trưởng ở vài loại bàn. Mỗi ô dưới đây là chênh lệch tỉ lệ thắng (điểm %) so với mức công bằng, đo 600–700 ván; ô nào lệch thì đo lại 1.500–1.600 ván. Sai số một ô 600 ván khoảng ±2 điểm, nên các số dưới 3 điểm chủ yếu là nhiễu. Hai số cuối cùng (Tổ trưởng ở bàn đội 5–6 người +30, Thợ xây ở bàn đội 7–8 người +40) chỉnh theo lượt đo cuối và chưa đo lại.

| Nhân vật | C2 | C3 | C4 | C5 | C6 | C7 | C8 | T4 | T6×2 | T6×3 | T8×2 | T8×4 | S2 | S3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | 0,0 | +1,5 | +0,3 | −1,5 | −2,8 | +0,4 | +0,2 | +2,1 | −0,7 | −3,7 | −0,5 | +0,8 | +1,0 | +0,7 |
| Ninja Lead | −2,6 | +1,3 | −2,4 | −3,0 | −1,0 | −0,8 | −0,8 | +0,1 | +4,0 | 0,0 | −0,4 | −0,5 | −0,3 | −1,6 |
| Tài xế Grab | +1,1 | +2,3 | +1,4 | −0,3 | +0,9 | +2,4 | −0,2 | +0,6 | −1,0 | −3,8 | −2,7 | +1,1 | −1,0 | −1,5 |
| Idol TikTok | +1,1 | +3,8 | +0,6 | −2,3 | −3,2 | 0,0 | +1,0 | +0,3 | −0,3 | −2,5 | −2,0 | −2,2 | −1,7 | −2,5 |
| Cò đất | +0,1 | +1,0 | +2,0 | +0,5 | −0,2 | −1,6 | +0,3 | +0,6 | −1,7 | −1,3 | 0,0 | +2,0 | +2,5 | −2,8 |
| Nghiện Tarot | +0,6 | −2,2 | +2,4 | −0,8 | −2,8 | −1,6 | −1,7 | −1,6 | −1,5 | −1,5 | +0,3 | −2,2 | +1,2 | 0,0 |
| SVBK | −2,1 | 0,0 | +1,9 | +1,0 | −1,4 | −0,8 | +1,7 | −0,7 | +0,2 | −1,0 | −1,0 | +0,2 | +0,3 | −0,9 |
| Nô lệ tư bản | +0,4 | −2,5 | +1,4 | +1,3 | +1,5 | +2,0 | +0,8 | −1,3 | 0,0 | −0,3 | +2,5 | −0,5 | +3,2 | −2,1 |
| Con bạc | 0,0 | −1,3 | −2,3 | −1,3 | −1,5 | +0,7 | −0,7 | −1,3 | −0,5 | −1,2 | −1,5 | −2,2 | −0,7 | +2,4 |
| Thợ xây | +1,7 | −0,3 | −0,4 | +1,2 | −0,1 | 0,0 | −2,5 | +1,3 | +1,0 | +0,8 | +0,3 | −3,1 | −2,5 | +1,4 |
| F0 chứng khoán | +0,4 | +0,5 | +0,4 | −1,1 | −1,2 | −0,6 | −0,4 | −0,6 | +0,8 | −0,2 | +1,3 | +1,0 | −2,2 | −0,1 |
| Tổ trưởng dân phố | −1,4 | −1,7 | +1,3 | −0,5 | −0,4 | −1,6 | −0,2 | −2,3 | −0,7 | −3,6 | −0,3 | −2,7 | +0,8 | +0,1 |
| Thánh săn sale | +1,1 | +1,3 | +1,1 | −1,7 | −1,5 | −1,1 | +0,8 | −1,9 | +1,3 | +0,8 | −0,7 | +3,3 | +1,5 | +1,7 |
| Chủ trọ | −1,9 | −3,0 | +0,4 | −0,7 | +0,2 | −0,5 | +2,0 | −0,1 | −1,2 | +1,3 | −1,8 | +1,5 | +1,0 | +1,4 |
| Thầy phong thủy | +1,6 | −0,7 | +2,4 | −2,0 | −0,7 | −1,0 | −0,8 | −0,1 | −1,0 | +1,7 | +2,2 | +3,2 | −1,7 | +3,1 |
| Tín dụng đen | −0,9 | −0,8 | −0,4 | +1,5 | +0,6 | −1,8 | +1,3 | +0,9 | −1,7 | +2,5 | +0,7 | +0,7 | −0,5 | +0,8 |
| Bác sĩ lạ | +2,4 | −0,3 | +0,6 | −0,5 | −1,0 | −2,8 | +0,7 | −0,9 | +3,8 | −1,8 | −1,0 | +1,5 | +0,7 | −0,6 |
| Streamer Tộc trưởng | −2,3 | −1,9 | +2,0 | −1,0 | +2,1 | +0,9 | +1,7 | +1,6 | +1,1 | +2,7 | +0,2 | +0,2 | +1,8 | −1,6 |
| Cán bộ thuế | −1,6 | +1,3 | +1,4 | +2,2 | −2,4 | −2,3 | −0,7 | +0,9 | −2,4 | +0,3 | +0,7 | −2,3 | −2,3 | −1,3 |
| Đại Ái Tiên Tôn | +0,1 | −3,7 | +2,9 | −0,2 | +0,5 | +2,4 | +0,7 | −0,7 | −1,0 | +1,2 | +1,0 | −1,5 | −0,7 | 0,0 |
| Cảnh sát | +2,2 | −0,3 | +1,6 | +1,0 | +1,0 | +2,2 | +1,4 | +1,9 | −1,2 | +1,2 | −2,5 | 0,0 | +1,7 | −0,5 |
| Hướng dẫn viên du lịch | +0,3 | +2,8 | +1,6 | +0,3 | −0,1 | +1,4 | +0,2 | +2,0 | 0,0 | −0,5 | +0,7 | +0,5 | −0,8 | −0,3 |
| Kỹ thuật viên | −1,6 | −2,0 | +1,1 | −1,0 | −0,4 | −0,8 | −1,2 | −0,5 | −2,5 | +1,4 | +0,8 | +0,2 | −1,2 | −2,6 |
| Tù nhân | −0,7 | 0,0 | +1,9 | +1,3 | −1,8 | −1,5 | +0,7 | −2,6 | +1,2 | −0,7 | +2,5 | −2,2 | +1,5 | −0,6 |
| Phú thợ điện | −1,0 | +0,3 | −2,9 | 0,0 | +1,0 | −1,1 | −2,0 | +2,7 | −1,3 | +3,8 | −0,2 | −1,5 | +1,5 | −1,9 |
| Thủy Tinh | −1,6 | −1,0 | −1,0 | +0,7 | −1,4 | −2,1 | −2,0 | −1,4 | 0,0 | +0,8 | +1,5 | −1,7 | −1,0 | −0,9 |
| MC danh hài | +1,6 | −0,2 | +1,1 | +3,0 | 0,0 | +1,4 | +1,2 | +1,0 | −0,9 | −2,1 | +2,5 | −1,9 | +3,8 | +0,1 |
| Thuyền trưởng | +2,7 | +0,4 | +0,6 | +1,3 | −0,8 | +2,4 | 0,0 | +0,6 | −3,0 | 0,0 | −1,2 | +0,5 | +0,2 | +1,5 |
| J79 | −0,9 | +1,7 | +1,1 | +0,5 | −0,4 | −0,3 | +0,5 | +2,3 | +2,8 | 0,0 | −3,5 | +1,2 | −0,2 | −1,2 |
| Tiếp viên hàng không | −2,9 | +0,3 | +1,9 | +1,0 | +1,0 | +1,9 | +1,8 | +0,9 | −4,0 | −1,7 | −1,0 | +0,2 | −2,3 | +1,0 |

## 2026-12-23: đo lại cả 30 nhân vật

Mỗi ván chấm mọi ghế, nên mỗi ô có khoảng 5.000–9.000 lượt (ô nào vừa chỉnh thì ít nhất 2.500), sai số khoảng ±0,5…±1 điểm %. Đổi tiền khởi đầu ở 29 chỗ của 19 nhân vật; không đổi luật. Đáng kể nhất: Streamer và Tổ trưởng vẫn yếu ở bàn 3 người (−4,6 và −3,6), nay +1,6 và +1,7. Ở bàn 2–3 người, 100 tiền khởi đầu đáng khoảng 5 điểm %, không phải 1,8 như bàn đông.

Cột như bảng trước. (*) số trước lần chỉnh cuối (tiền khởi đầu 1.740 → 1.680), chưa đo lại.

| Nhân vật | C2 | C3 | C4 | C5 | C6 | C7 | C8 | T4 | T6×2 | T6×3 | T8×2 | T8×4 | S2 | S3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | −0,6 | −0,4 | −0,8 | +0,3 | −0,9 | −0,4 | −1,6 | +1,2 | −1,2 | −1,1 | +0,5 | 0,0 | +1,3 | +1,7 |
| Ninja Lead | +0,5 | +0,6 | +0,2 | +0,4 | +0,1 | +0,2 | −0,7 | −1,0 | +0,1 | 0,0 | −1,5 | −1,1 | +0,2 | −0,9 |
| Tài xế Grab | +1,2 | +1,5 | −0,3 | −1,6 | +1,0 | +1,0 | +0,7 | −1,2 | 0,0 | −0,1 | −0,7 | 0,0 | −1,3 | −1,1 |
| Idol TikTok | −0,1 | +1,8 | +1,2 | −0,3 | +0,2 | +0,5 | −0,7 | +0,8 | −0,5 | −0,9 | −1,1 | −2,3 | −0,6 | +0,2 |
| Cò đất | −0,5 | +0,4 | +0,1 | +0,1 | +0,2 | +0,6 | −0,6 | −0,9 | −0,2 | −2,4 | +1,6 | −1,2 | +1,0 | 0,0 |
| Nghiện Tarot | +0,9 | −0,6 | +0,7 | −0,1 | −1,6 | −0,7 | −1,1 | +0,6 | −0,3 | +0,1 | +0,9 | −0,8 | −0,5 | −1,1 |
| SVBK | +1,2 | −0,7 | +0,2 | −0,1 | −0,5 | −0,7 | −0,7 | +1,7 | +0,2 | +0,3 | −1,3 | −1,7 | 0,0 | +1,3 |
| Nô lệ tư bản | +1,2 | −1,1 | −0,1 | 0,0 | +0,8 | +1,4 | +0,9 | +0,5 | +2,2 | +0,1 | +1,7 | +1,6 | +1,1 | −0,4 |
| Con bạc | −0,3 | +0,2 | −0,4 | +0,2 | −0,8 | +0,4 | +0,4 | +0,4 | −1,1 | −2,1 | +0,1 | −1,1 | −0,4 | +0,7 |
| Thợ xây | −1,2 | −1,6 | −1,9 | +0,7 | −0,8 | −0,6 | −0,9 | +0,7 | +3,0 | +1,1 | +1,9 | −1,3 | +0,1 | +1,1 |
| F0 chứng khoán | −0,7 | −0,5 | −1,4 | −1,2 | −0,2 | −0,3 | +0,8 | +0,6 | +0,4 | −0,3 | −0,2 | 0,0 | +2,1 | +0,4 |
| Tổ trưởng dân phố | +0,4 | +1,7 | +2,2 | +0,3 | +0,2 | −1,2 | +0,5 | +1,0 | +0,7 | −2,5 | +1,6 | −0,6 | +0,9 | +1,5 |
| Thánh săn sale | −0,2 | +0,5 | +0,5 | −0,1 | +1,4 | −1,1 | +0,3 | −1,4 | −0,7 | +2,0 | −3,3 | +1,8 | +2,4 | −1,0 |
| Chủ trọ | +0,3 | +0,6 | 0,0 | 0,0 | +0,9 | −0,2 | −0,1 | +0,5 | +1,8 | +1,4 | +0,4 | −0,4 | −0,7 | +1,7 |
| Thầy phong thủy | +1,8 | −0,5 | −1,4 | −1,6 | −1,0 | −1,5 | −1,3 | +0,7 | −0,3 | +0,1 | −0,4 | +0,2 | −0,8 | −1,0 |
| Tín dụng đen | −0,6 | +0,5 | +0,3 | −0,2 | −1,4 | +0,2 | +0,2 | +0,9 | +1,0 | +0,2 | +0,8 | +0,5 | −0,1 | +0,5 |
| Bác sĩ lạ | −0,5 | +1,7 | +0,3 | +0,2 | −0,1 | −1,1 | −0,1 | −0,9 | +1,1 | +0,9 | +0,5 | −0,1* | −0,8 | +0,8 |
| Streamer Tộc trưởng | −1,1 | +1,6 | −0,7 | −0,7 | +1,7 | +0,7 | +2,4 | +0,5 | −0,4 | +0,6 | +0,7 | +2,2 | +1,6 | +0,5 |
| Cán bộ thuế | −0,3 | +0,8 | +0,5 | −0,4 | −0,8 | −0,5 | −1,5 | +0,1 | −1,2 | −1,0 | +0,2 | 0,0 | −0,8 | −1,4 |
| Đại Ái Tiên Tôn | −0,4 | −2,3 | +0,4 | +0,1 | −0,1 | +1,2 | +1,0 | −1,0 | −0,8 | −0,4 | −0,5 | +2,4 | −1,2 | −0,8 |
| Cảnh sát | +1,2 | +1,1 | +1,5 | +1,5 | +0,8 | +0,8 | +1,0 | +0,9 | +0,3 | +0,1 | −1,9 | −1,9 | +1,8 | +1,4 |
| Hướng dẫn viên du lịch | −0,9 | −1,4 | +1,0 | −0,2 | −0,3 | +2,2 | −0,2 | −1,0 | +2,0 | +1,9 | +1,0 | −0,7 | +0,2 | −0,9 |
| Kỹ thuật viên | +1,5 | +0,7 | −0,1 | −1,2 | −1,0 | −0,6 | +1,9 | −0,5 | −1,7 | +1,6 | −1,3 | +3,3 | +2,3 | −0,5 |
| Tù nhân | −0,3 | −0,5 | −1,6 | +0,2 | −1,2 | −1,0 | +0,1 | −1,0 | +0,3 | −0,1 | +0,5 | −0,2 | −0,4 | +1,1 |
| Phú thợ điện | −1,5 | −2,0 | −1,4 | +0,2 | −0,2 | −0,6 | −0,7 | +1,0 | −0,8 | +1,4 | −2,0 | +1,8 | −0,6 | −1,3 |
| Thủy Tinh | −1,0 | +0,5 | −0,1 | −0,5 | 0,0 | −0,9 | −1,5 | −1,5 | +1,1 | −1,1 | +3,5 | −0,7 | 0,0 | −1,7 |
| MC danh hài | +1,8 | +1,0 | −0,1 | −1,5 | −0,4 | +1,1 | +0,7 | +0,6 | +0,4 | −0,7 | +1,3 | −1,5 | −1,5 | +0,7 |
| Thuyền trưởng | +1,7 | −0,1 | −1,4 | 0,0 | +1,0 | +1,7 | −1,7 | −1,2 | −2,9 | −1,8 | −2,4 | −2,4 | −2,8 | −0,2 |
| J79 | −1,5 | +1,8 | +0,9 | +0,1 | +0,1 | +0,5 | +0,9 | −0,6 | −1,1 | −0,2 | −0,7 | 0,0 | −1,3 | −1,8 |
| Tiếp viên hàng không | +0,9 | 0,0 | +1,5 | +1,6 | +1,7 | −0,4 | +1,4 | +0,5 | −1,9 | +3,1 | −2,7 | +3,0 | −0,4 | +0,5 |

### Kỹ năng đáng bao nhiêu

Đo tỉ lệ thắng khi có và khi bị cấm dùng kỹ năng (sai số ±1,2). Bàn 4 người, điểm %: Hướng dẫn viên 21, Streamer 16, Tổ trưởng 14, Phú thợ điện 11, Kỹ thuật viên 10. Gần 0: Thiếu gia Vin (Mua đứt, 0,1 lần mỗi ván), Thầy phong thủy (Dời nhà), F0 (Bắt đáy); Nghiện Tarot dùng Giải hạn 0,3 lần mỗi ván. Bot dùng dè dặt hơn người thật, nhưng bốn nhân vật này đang thắng nhờ nội tại và vốn chứ không nhờ kỹ năng.

## 2026-12-23: Cán bộ thuế làm lại và năm nhân vật mới (C31–C35)

Mục tiêu của chủ dự án: có nhân vật khiến **cả bàn** phải giao dịch, vì cứ ôm đất lẻ là ván đứng im; và thêm nhân vật vui. Nhân vật chỉ *thưởng* khi giao dịch bị loại: không ai giao dịch thì vô dụng. Hai nhân vật *ép*:

- **C19 Cán bộ thuế**: nhóm màu đã bán hết mà chưa bên nào đủ bộ là *đất bỏ hoang*. Mỗi lần chủ ô qua Hoàng thành thì ô thêm một dấu đỏ và thuế tăng một nấc. Thuế không bao giờ quá tiền lương vừa nhận nên không ai phá sản vì nó. Đủ dấu thì ô bị cưỡng chế ra đấu giá. Chính Cán bộ thuế cũng bị đánh thuế. Trong ván có nhân vật này thì Thuế đầu cơ của Sốt đất nghỉ, để không ai chịu hai thứ thuế cho cùng một ô.
- **C34 Bà trùm chợ**: ai có đất lẻ đều phải bán một ô theo giá niêm yết, và *người kế tiếp* chọn ô nào, nên không thể bán ô vô dụng. Người vừa bán ô đắt nhất được mua trước. Không ai mua lại được ô bên mình vừa bán.

Ba nhân vật vui và ý của chủ dự án:

- **C31 Trưởng đoàn đi bão**: đoàn dừng ở đất của mình thì người bị cuốn trả tiền thuê; ở ô khác không mất gì; tới Hoàng thành thì đoàn dừng và họ nhận lương. Người đang đứng trên đất nhà mình hoặc trong Bãi giữ xe không bị cuốn.
- **C32 Thánh Nhọ**: tiền thuê, thuế, phạt (kể cả phạt nộp cho người chơi khác), tiền thẻ từ 10 trở lên là một vía xui; thua cược, vé concert, trả nợ thì không.
- **C33 Bà trà đá**: quán mở sẵn ở Văn Miếu. Cảnh sát (C21) dừng đúng ô có quán thì quán mất ghế và nghỉ bán tới lượt kế.
- **C35 Dân độ xe**: xe lăn → xe máy → xe hơi → xe đua theo số vòng. Hình vẽ là người đang bó bột sau tai nạn đua xe. Xe lăn chỉ tung một xúc xắc, bù lại trả nửa tiền thuê; tung đôi vẫn chỉ tính hai viên đầu.

### Luật làm rõ khi rà soát

- Đang đấu giá một ô cưỡng chế thì cả nhóm màu của ô đó không giao dịch được: nếu không, chủ ô mua cho đủ bộ rồi vẫn mất ô vừa mua. Ở chợ cũng vậy với mọi ô còn có thể bị chọn. Bảng Giao dịch khóa các ô này và nói lý do.
- Về số không dùng được khi thẻ Tắc đường đang hiệu lực: xe nào cũng chỉ tung một viên, dùng thì mất kỹ năng vô ích.
- Đồng hồ lượt đứng yên khi người khác đang chọn (đi chợ, đấu giá), để chủ lượt không hết giờ vì chờ người khác.
- Cán bộ thuế ở bàn 5–8 người: giá sàn cưỡng chế 200% giá niêm yết và hồi 5 lượt (bàn nhỏ: 150%, 3 lượt). Với số của bàn nhỏ, anh ta thắng hơn mức đều 10–19 điểm % ở bàn đông.

### Cân bằng cả 35 nhân vật

Năm nhân vật mới và Cán bộ thuế làm lại làm lệch cả những người cũ, nên đo lại tất cả và chỉnh tiền khởi đầu hai vòng (99 rồi 35 chỗ). Mỗi ô có từ 1.500 lượt trở lên, ô không phải chỉnh lần cuối thì nhiều hơn; sai số khoảng ±0,5…±1,3 điểm %. Không ô nào lệch quá 3,5 (nhiều nhất 3,1). Cột như bảng trước. Đo trước khi thêm hai luật khóa giao dịch và Về số ở trên; hai luật đó rất ít khi xảy ra với bot.

Bot chỉ đấu giá khi ô có lợi cho mình, không đấu để chặn người khác, nên Cán bộ thuế có thể yếu hơn một chút khi chơi với người. Ở ván chia đội, bot hầu như không dùng Cưỡng chế (dưới 0,05 lần mỗi ván).

| Nhân vật | C2 | C3 | C4 | C5 | C6 | C7 | C8 | T4 | T6×2 | T6×3 | T8×2 | T8×4 | S2 | S3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thiếu gia Vin | −0,6 | −0,2 | −2,1 | +1,2 | −0,1 | 0,0 | −0,8 | +0,1 | −0,3 | −2,0 | −0,6 | −2,0 | −0,6 | +1,1 |
| Ninja Lead | +1,0 | +0,2 | −1,0 | −1,4 | −0,4 | +0,6 | −0,3 | +0,5 | +0,8 | +0,5 | +1,5 | +0,3 | −2,4 | −0,1 |
| Tài xế Grab | −0,5 | −0,2 | +0,9 | +0,4 | +0,9 | −0,7 | +0,7 | +0,6 | −1,2 | +0,7 | +0,6 | −1,3 | −0,5 | −0,8 |
| Idol TikTok | −0,5 | −0,9 | +0,1 | −0,3 | −0,2 | +0,4 | −1,2 | −0,5 | −0,5 | −0,9 | −0,8 | −0,6 | +1,5 | +1,4 |
| Cò đất | −1,4 | +0,3 | +1,4 | +0,6 | +1,4 | +0,8 | +1,9 | −0,5 | −0,1 | −1,1 | +0,2 | −0,2 | +1,4 | −0,6 |
| Nghiện Tarot | +0,4 | −1,1 | +0,6 | +0,1 | −0,3 | +0,4 | −0,1 | +0,7 | −0,3 | −0,6 | +0,3 | +0,2 | +1,1 | −1,0 |
| SVBK | +0,3 | −0,3 | −0,5 | +1,3 | −1,0 | −0,1 | +0,4 | +0,8 | −0,8 | −0,2 | −0,6 | −0,6 | +0,3 | −0,2 |
| Nô lệ tư bản | −0,4 | −2,1 | −1,9 | +0,3 | +0,4 | +1,2 | −0,3 | +0,6 | +1,3 | +0,2 | +0,4 | +1,2 | +0,7 | +1,2 |
| Con bạc | −0,6 | −0,5 | +0,9 | −0,8 | −1,0 | +1,5 | +0,8 | −0,7 | +0,9 | −0,8 | +1,4 | −1,1 | −0,2 | +0,8 |
| Thợ xây | −0,4 | −1,0 | +0,3 | −0,2 | +0,3 | −0,2 | +0,3 | +0,6 | +1,0 | +0,2 | +1,5 | −1,1 | +0,5 | −0,3 |
| F0 chứng khoán | 0,0 | −0,7 | +0,3 | −0,3 | +0,2 | −0,8 | −0,8 | +1,4 | 0,0 | +0,9 | −0,2 | 0,0 | +1,4 | +0,2 |
| Tổ trưởng dân phố | −0,6 | −1,6 | +1,6 | +1,2 | +0,3 | +0,1 | +1,3 | +0,3 | +0,8 | +0,8 | +1,8 | −1,5 | 0,0 | +1,5 |
| Thánh săn sale | +0,7 | +1,2 | +0,2 | +0,4 | +1,2 | −1,9 | −1,9 | −1,6 | −0,5 | +2,6 | −1,5 | +0,9 | +2,9 | +0,3 |
| Chủ trọ | +0,2 | −0,8 | −0,3 | +0,1 | +0,8 | −0,3 | +0,7 | −0,3 | +1,1 | +1,0 | +0,4 | −0,3 | +0,2 | +1,2 |
| Thầy phong thủy | +2,5 | −0,7 | +0,1 | −1,5 | 0,0 | +0,3 | +1,3 | +0,3 | +1,2 | +0,3 | +1,8 | 0,0 | −1,1 | −1,3 |
| Tín dụng đen | +0,9 | +0,7 | −0,3 | +0,4 | −1,7 | +0,4 | −0,3 | +1,4 | +1,0 | +0,5 | +0,2 | +1,0 | +2,1 | −0,5 |
| Bác sĩ lạ | +0,7 | +0,2 | +0,8 | +0,2 | +0,4 | −0,3 | +1,2 | −1,0 | +1,5 | +0,6 | +0,2 | −1,5 | +0,4 | +0,6 |
| Streamer Tộc trưởng | 0,0 | +2,1 | −0,7 | −0,3 | +0,1 | +0,4 | −0,1 | −0,4 | 0,0 | +0,3 | −0,1 | +2,1 | −1,4 | −0,1 |
| Cán bộ thuế | −0,4 | −0,1 | −1,1 | +1,4 | −1,0 | +1,2 | −0,5 | +1,3 | +2,8 | +1,2 | −0,7 | +1,5 | +0,5 | −0,4 |
| Đại Ái Tiên Tôn | −0,2 | −0,4 | +0,7 | −0,4 | −0,2 | −0,1 | +1,1 | +0,2 | −1,6 | +0,5 | −1,1 | −0,2 | 0,0 | −0,7 |
| Cảnh sát | +0,6 | +0,6 | −0,3 | +0,4 | +0,8 | +0,5 | −0,2 | +0,3 | +1,7 | −0,7 | −0,6 | −0,8 | −1,8 | +0,2 |
| Hướng dẫn viên du lịch | +0,1 | 0,0 | +0,9 | +0,6 | +1,4 | +0,4 | −0,2 | −0,7 | +2,1 | +1,6 | +1,4 | −0,6 | 0,0 | −1,9 |
| Kỹ thuật viên | +1,1 | −0,2 | −0,6 | −1,1 | +1,2 | −2,2 | −0,6 | +0,1 | −0,9 | +1,9 | −2,1 | +2,7 | +0,9 | +0,9 |
| Tù nhân | −0,6 | +0,5 | −0,4 | +0,3 | +0,1 | 0,0 | +0,5 | −0,3 | +1,3 | −1,0 | +0,7 | +1,3 | +0,6 | +1,5 |
| Phú thợ điện | −1,0 | −0,7 | +0,2 | −0,1 | −2,1 | +0,9 | +0,7 | +0,3 | −0,9 | +2,9 | −1,1 | +1,4 | −0,4 | +1,3 |
| Thủy Tinh | −0,1 | 0,0 | −1,2 | +0,5 | +1,6 | 0,0 | +0,2 | +0,6 | +0,7 | −0,8 | +2,6 | −1,5 | +0,1 | +0,7 |
| MC danh hài | +0,7 | +0,5 | −0,7 | +0,3 | −0,1 | +0,3 | +0,3 | +1,7 | +0,4 | −0,6 | −0,1 | −1,9 | −1,3 | −0,8 |
| Thuyền trưởng | +0,1 | +1,8 | −0,4 | −0,2 | −0,5 | −0,4 | −1,7 | −0,1 | +0,6 | −1,8 | −2,2 | +0,3 | −2,4 | −0,6 |
| J79 | −1,0 | +1,0 | +2,0 | +0,5 | 0,0 | +1,3 | +1,4 | −0,6 | +0,6 | −1,2 | −0,3 | +0,1 | −1,3 | +0,9 |
| Tiếp viên hàng không | 0,0 | −1,1 | +0,1 | +0,4 | −0,1 | +1,4 | −0,4 | −0,3 | −1,9 | +1,8 | −1,2 | +2,5 | −2,0 | −0,1 |
| Trưởng đoàn đi bão | +0,2 | −0,5 | −0,7 | −0,3 | −1,2 | −0,5 | −0,9 | −0,6 | −1,0 | −1,9 | −0,4 | −0,8 | −0,6 | +1,1 |
| Thánh Nhọ | +0,1 | +1,2 | −0,6 | +0,3 | +0,5 | +0,7 | −0,1 | −0,7 | +0,6 | +0,4 | −0,4 | +1,0 | +2,6 | −0,9 |
| Bà trà đá | −0,7 | −1,3 | +1,7 | −0,6 | +0,4 | 0,0 | +1,0 | −0,1 | −2,3 | −0,9 | −1,6 | +1,7 | −0,6 | −0,3 |
| Bà trùm chợ | −2,1 | −0,2 | +0,5 | +0,4 | −0,9 | +0,4 | −1,4 | −1,3 | −0,4 | −0,8 | −1,1 | +0,2 | +0,5 | −0,3 |
| Dân độ xe | +1,0 | −2,8 | −0,5 | −0,5 | −1,6 | −1,6 | −3,1 | −0,1 | −0,2 | −1,0 | +1,2 | −1,9 | −1,8 | −0,6 |

## 2026-12-24: Tăng ca, Đi bão bàn 2 người, lương Hướng dẫn viên, hình quán trà đá

Chủ dự án chơi thử và góp bốn ý.

- **C23 Kỹ thuật viên, Tăng ca hồi quá nhanh.** Không phải lỗi mã: dữ liệu ghi bàn 2 người hồi 2 lượt, nên cứ cách một lượt lại đi đôi. Thời gian hồi mới (tính bằng lượt của chính anh ta):

  | Bàn | Cũ | Mới |
  | --- | --- | --- |
  | Mặc định (3–4 người) | 4 | 6 |
  | 2 người | 2 | 5 |
  | 5–8 người | 6 | 7 |
  | Chơi đội 4–6 người | 3 | 5 |
  | Chơi đội 7–8 người | 4 | 6 |

- **C31 Trưởng đoàn đi bão yếu ở bàn 2 người.** Với một đối thủ, một xúc xắc hiếm khi gặp được anh ta. Ở bàn 2 người (cả Song nhân vật), Đi bão tung **2 xúc xắc** (đi 2–12 ô) và mỗi người bị cuốn được **80** (bàn khác vẫn 1 xúc xắc, 40). Số xúc xắc nằm ở trường `dice` mới của kỹ năng. Bot tính theo tần suất từng tổng điểm. Đo 150 ván với bot: số lần dùng 296 → 399. Tỉ lệ thắng gần như không đổi, vì phần lớn sức của nhân vật nằm ở tiền khởi đầu; thay đổi chủ yếu để kỹ năng có việc làm.
- **C22 Hướng dẫn viên du lịch**: mỗi lần qua Hoàng thành lương tăng **20** ở mọi bàn (trước là 10, riêng bàn 56 ô là 20).
- **Quán trà đá (C33)** trên bàn 2D: thay emoji 🍵 bằng hình vẽ. Mái che sọc màu của chủ quán, ly trà đá trên bàn, mỗi ghế nhựa đỏ là một ghế bà đã kê, quán nghỉ thì mờ đi. Hình to khoảng gấp rưỡi, có giới hạn theo cỡ ô để không che tên ô trên điện thoại. Ở hai cạnh bên thì nhỏ hơn, để vẫn thấy hình của ô.

Tiền khởi đầu chỉnh lại bằng mô phỏng tập trung. Mỗi kiểu bàn chạy 6.000–10.000 ván; nhân vật cần đo luôn ngồi trong ván, đổi ghế theo ván, các ghế khác chia ngẫu nhiên. Số trong ô là điểm % chênh so với mức thắng công bằng, trước → sau.

| Nhân vật | Tiền khởi đầu đổi | C2 | C3 | C4 | C5 | C7 | S2 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Hướng dẫn viên | 2 người 850 → 520, 3 người 780 → 610, mặc định 760 → 660, Song 2 người 870 → 570 | +8,0 → +0,7 | +5,2 → −0,5 | +3,1 → +1,6 | | | +7,1 → −0,1 |
| Kỹ thuật viên | 2 người 1.560 → 1.760, 3 người 1.540 → 1.660, mặc định 1.360 → 1.440, Song 2 người 1.535 → 1.735, 5 người 1.350 → 1.420, 7 người 1.220 → 1.400 | −6,7 → +1,2 | −3,6 → +0,6 | −2,6 → −0,8 | −2,4 → −0,4 | −2,7 → −0,7 | −6,3 → +0,2 |

Các bàn khác của ba nhân vật này đã nằm trong khoảng ±3,5 trước khi chỉnh tiền. Chưa đo lại 32 nhân vật còn lại. Ba nhân vật này chỉ chiếm một ghế mỗi ván nên ảnh hưởng tới người khác nhỏ.

## 2026-12-29: Hiệu ứng cho mọi việc trên bàn, và giảm giật

Chủ dự án: mọi hoạt động phải có hiệu ứng rõ ràng, game phải mượt nhất có thể. Chỉ sửa client: luật, máy chủ và giao thức giữ nguyên, nên trang cũ trên itch vẫn chơi chung được.

**Quy tắc.** Mỗi sự kiện của engine hoặc có hiệu ứng trên bàn, hoặc nằm trong danh sách "đã thấy ở chỗ khác" kèm lý do (`client/src/lib/fx.ts`). Mỗi kỹ năng có một cảnh diễn riêng. Test `effects` chặn việc thêm sự kiện, kỹ năng hay thẻ mới mà quên hiệu ứng.

- **Tiền**: đồng xu bay từ người trả tới người nhận (ngân hàng, Quỹ khuyến học); tiền càng lớn càng nhiều xu, tối đa 12. Khoản từ 2% tiền khởi đầu trở lên thì quân cờ người trả giật mình, người nhận nhảy lên. Khoản từ 10% thì con số to hơn.
- **Bốc bài**: lá bài lật thật từ mặt sau sang mặt trước, có tia sáng phía sau. Dưới lá bài ghi ai được, ai mất bao nhiêu; viền vàng là lá tốt, viền đỏ là lá xấu cho người bốc.
- **Kỹ năng**: mỗi kỹ năng một cảnh viết riêng (`client/src/lib/scenes.ts`): xe đổ, mũ lăn và nước mắt của Ninja Lead; quang gánh rồi ấm rót trà của Bà trà đá; sóng và cá chép của Thủy Tinh… Tấm thẻ kỹ năng cũng riêng: hình chính, họa tiết viền, màu nền theo chân dung, và cách bước ra (chạy xe vào, mở cửa, lật bài…), khai trong `client/src/art/looks.ts`.
- **Việc khác**: dấu đóng cho thế chấp, chuộc đất, đấu giá, giao dịch, miễn thuê, ra tù, vía xui, thuế đất bỏ hoang, bán nhà… Dấu trên cùng một ô hiện lần lượt.
- **Họa tiết Đông Hồ, không dùng emoji.** Chủ dự án chê emoji trong hiệu ứng trông như đồ AI. Hiệu ứng, thẻ bài, băng thông báo, dấu trên ô đất và nút kỹ năng giờ dùng chung một bộ hình khắc gỗ tự vẽ (`client/src/art/prints.ts`): nét mực đậm, mảng màu in hơi lệch nét, viền giấy điệp. Một nguồn hình cho cả canvas lẫn trang. Emoji ở các bảng khác (nhật ký, danh sách, sảnh chờ) chưa đổi.
- Lá bài vừa bốc có hình theo nội dung; thẻ đưa quân tới một ô thì hiện hình ô đó; thẻ riêng của nhân vật có thêm chân dung nhân vật.
- Phông tiêu đề dự phòng (lúc Playfair Display chưa tải được) là Noto Serif, Cambria, Times New Roman; bỏ Georgia vì nó tách dấu của "ế, ề, ấ, ố, ắ".
- Ai bật "giảm chuyển động" trong máy thì chỉ thấy dấu đóng. Máy yếu hoặc màn cảm ứng tự được bớt số hạt.

**Giảm giật.** Nguyên nhân tìm được và cách sửa:

| Nguyên nhân | Cách sửa |
| --- | --- |
| Mỗi ô có chủ giữ hai lớp vẽ riêng suốt ván (hoạt ảnh cắm cờ kiểu `both`), cuối ván khoảng 80 lớp | Hoạt ảnh không giữ trạng thái cuối; còn khoảng 15 lớp |
| Mỗi tòa nhà 3D một lệnh vẽ | Gộp mọi nhà đứng yên thành một khối |
| Emoji hiện lần đầu làm trang khựng khoảng 4 ms mỗi cái | Hiệu ứng vẽ trên một canvas, hình vẽ sẵn lúc máy rảnh, chỉ của nhân vật đang ở bàn |
| Dấu đóng viết lại chữ ở mỗi khung hình | Vẽ dấu một lần rồi chỉ di chuyển tấm hình |
| Dòng nhật ký mới kéo cả trang dàn lại | Khung nhật ký tự dàn riêng |
| Máy yếu vẫn phải chạy đủ trang trí | Đo nhịp khung hình trong lúc chơi (`client/src/lib/pace.ts`): chậm hai lần liền thì tự sang "bàn nhẹ", tức nửa số hạt, hiệu ứng vẽ nửa nhịp, bỏ hoạt ảnh lặp, bóng mờ và cú giật mình của quân 3D. Chạy ổn lâu thì trả lại như cũ |
| Canvas hiệu ứng phủ kín bàn cả lúc không có gì: máy không có card đồ họa phải tô lại cả bàn mỗi khung hình | Canvas chỉ to bằng vùng đang diễn, ẩn hẳn khi rảnh |
| Nhãn, đồng xu hỏi lại vị trí ô đất mỗi lần | Đo một lần, chỉ đo lại khi bàn đổi cỡ |
| Danh sách người chơi, nhật ký vẽ lại hai lần mỗi nước | Chỉ vẽ lại khi có thay đổi |

Đo ở cuối ván 8 người, chạy xen kẽ bản cũ (418b8b8) và bản mới, lấy trung vị:

| Máy giả lập | Bản cũ: khung hình/giây (khung trên 50 ms) | Bản mới |
| --- | --- | --- |
| Không card đồ họa, 2 luồng CPU, chậm 4 lần, 3D, 5 lượt | 59,2 (2) | 58,5 (1) |
| CPU chậm 10 lần, 3D, 3 lượt | 46,0 (14) | 45,0 (18) |
| CPU chậm 10 lần, 2D, 3 lượt | 47,8 (15) | 46,2 (16) |

Tức là nhiều hiệu ứng hơn hẳn mà nhịp chỉ ngang bản cũ, không nhanh hơn. Dòng 2D đo trước hai sửa cuối (canvas thu nhỏ, bàn nhẹ bỏ tia sáng); lượt đo 2D sau đó hỏng ở bản cũ vì máy khựng, riêng bản mới được 48,8 (11).

Đã thử vẽ hạt bằng phần tử HTML rồi bỏ: mỗi hạt thành một lớp vẽ, emoji mới làm trang khựng. (Phép so hai cách này làm lúc máy bận nên không ghi con số.) Đo tốc độ phải để máy rảnh và chạy xen kẽ hai bản; lúc máy bận, cùng một bản cho kết quả từ 23 đến 59. Chưa đo trên điện thoại thật.

## 2026-12-30: Máy đi chậm lại cho kịp nhìn; nhãn tiền theo đội

**Nhịp của máy.** Chủ dự án: máy chơi quá nhanh, không kịp nhìn. Trước đây máy chỉ chờ xúc xắc và quân đi xong, không chừa lúc nào để xem kết quả. Giờ `playbackMs` (server) tính thêm thời gian để xem, các số nằm ở `config.animation`: tiền hoặc đất đổi chủ `lookMs`, xây nhà và thế chấp `glanceMs`, quân vừa tới ô `arriveMs`, đổi lượt `turnMs`, lá bài `cardMs`, thẻ kỹ năng `readMs`. Lá bài và thẻ kỹ năng trên màn hình dùng chính các số này nên không lệch với máy.

Đo bằng ván giả lập, 1 người (trả lời sau 1,5 giây) với các máy, 6 ván 20 vòng mỗi cỡ bàn:

| | Trước | Sau |
| --- | --- | --- |
| Máy tới ô xong đến lần tung kế tiếp, trung vị | 1,2 giây | 3,6 giây |
| Máy mua đất xong đến lần tung kế tiếp, trung vị (ngắn nhất) | 1,2 (0,8) | 2,8 (1,8) |
| Lá bài lật ra đến lần tung kế tiếp, ngắn nhất | 2,0 giây | 3,6 giây |
| Chờ tới lượt mình, trung vị: 2 / 3 / 5 / 7 máy | 10,8 / 14,7 / 25,1 / 34,0 giây | 16,9 / 23,6 / 40,7 / 54,6 giây |

Cái giá là chờ tới lượt lâu hơn khoảng 60%, rõ nhất ở bàn 8 người.

**Chơi đội.** Cả đội chung một ví nên mỗi khoản chỉ hiện một nhãn, mang tên và màu của đội, ở chỗ quân của người gây ra khoản đó. Số tiền dưới lá bài cũng cộng theo đội; tiền giữa hai đồng đội thì không hiện.

**Màn kết thúc.** Trong khung itch (1280 × 720) bảng xếp hạng dài hơn màn hình mà khung lại khóa cuộn, nên các hạng cuối không xem được. Màn hình rộng giờ chia hai cột: chuyện ván của mình bên trái, bảng xếp hạng bên phải, đủ 8 người trong một màn hình. Màn hình hẹp xếp một cột, phần thừa thì cuộn. Emoji ở các dòng chuyện ván thay bằng hình khắc gỗ. Pháo hoa bắn 4 đợt rồi thôi, vì chấm màu cứ bay mãi trên chữ.

## 2027-01-01: Màn đầu cho người mới là tranh tứ bình

Chủ dự án chưa ưng màn "Bạn muốn làm ai?": nhìn như một biểu mẫu, và trong khung itch (1280 × 720) phải cuộn mới thấy hết. Trong ba bản phác (tranh tứ bình, phố Hà Nội, vào thẳng bàn cờ), chủ dự án chọn tranh tứ bình.

| Quyết định | Cách làm |
| --- | --- |
| Bốn nhân vật dễ chơi là bốn bức tranh treo, vẽ cả người | `client/src/art/figures.tsx`, cùng nét khắc gỗ với `prints.ts`. Thêm nhân vật vào `firstGame.starters` thì vẽ thêm hình; chưa vẽ thì hiện chân dung tròn, và test báo thiếu |
| Dải Hà Nội ở chân trang, dùng chung với trang chủ thường | `client/src/art/Skyline.tsx`, hình tĩnh. Giữa dải để trống vì nút và chữ nằm ở đó |
| Bỏ ô nhập tên khỏi màn người mới | Bấm là chơi. Trong ván họ hiện là "Người chơi 1"; trang chủ thường vẫn hỏi tên |
| Mọi cỡ tính theo chiều cao cửa sổ | 1280 × 720 thấy hết, không cuộn. Điện thoại dọc xếp 2 × 2, nút chơi luôn nằm trong màn hình đầu, đã trừ thanh địa chỉ của trình duyệt (`svh`) |
| Không dùng mô hình 3D ở màn này | Người mới dùng máy yếu không phải tải three.js trước khi thấy nút chơi |
