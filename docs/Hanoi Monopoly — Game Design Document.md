# Hanoi Monopoly — Game Design Document

Nov 9, 2026 · @Duc

## 1. Tổng quan

Hanoi Monopoly là game Cờ Tỷ Phú online nhiều người trên web, bối cảnh Hà Nội, concept "Cũ & Mới": đi từ ven đô vào Phố cổ, đất càng gần Hồ Gươm càng đắt. Luật nền giữ đúng Monopoly cổ điển; bản sắc nằm ở địa danh, bộ thẻ Hanoi Event, 30 nhân vật có kỹ năng và phong cách Đông Hồ hiện đại.

| Hạng mục | Giá trị |
| --- | --- |
| Tên | Hanoi Monopoly |
| Thể loại | Board game kinh tế / chiến thuật, online nhiều người |
| Nền tảng | Web (React + Colyseus) |
| Số người chơi | 2–8 mỗi phòng |
| Độ tuổi | 10+ |
| Thời lượng | 60–120 phút; Sốt đất (mục 4.4) giữ cho ván không kéo dài mãi |
| Đơn vị tiền | Tỷ đồng (ký hiệu hiển thị: "tỷ") |
| Mục tiêu | Người (chơi đội: đội) cuối cùng không phá sản |
| Phong cách | Đông Hồ hiện đại, vui nhộn |

**Quy ước cho người lập trình (Claude Code):**

- Mọi ô, thẻ, nhân vật có ID cố định (P01, CH01, EV01, C01…). Dữ liệu số nằm trong file JSON (mục 9), không hard-code trong logic.
- "Vòng" (cho hiệu ứng ⏳) = từ lúc kích hoạt đến khi người kích hoạt bắt đầu lượt kế tiếp của họ.
- Máy chủ là nguồn sự thật duy nhất: xúc xắc, xáo bài, tính tiền đều chạy trên server.
- Mọi số tiền là số nguyên; phép tính phần trăm làm tròn lên (tiền thuê, phí) trừ khi ghi khác.

## 2. Bàn cờ 40 ô

Bàn cờ giữ nguyên vị trí ô của Monopoly gốc (để giữ cân bằng xác suất), đi ngược chiều kim đồng hồ từ ô 0. Gồm 22 bất động sản, 4 giao thông, 2 tiện ích, 6 ô thẻ, 2 ô thuế, 4 ô góc.

| Ô | ID | Tên | Loại | Nhóm |
| --- | --- | --- | --- | --- |
| 0 | GO | Hoàng thành Thăng Long | Góc: Xuất phát (di sản) | — |
| 1 | P01 | Đông Anh | BĐS | Nâu |
| 2 | CD | Cộng đồng | Thẻ | — |
| 3 | P02 | Gia Lâm | BĐS | Nâu |
| 4 | TAX1 | Thuế thu nhập cá nhân | Thuế | — |
| 5 | T01 | Bến xe Mỹ Đình | Giao thông | — |
| 6 | P03 | Hoàng Mai | BĐS | Xanh nhạt |
| 7 | CH | Cơ hội | Thẻ | — |
| 8 | P04 | Hà Đông | BĐS | Xanh nhạt |
| 9 | P05 | Bắc Từ Liêm | BĐS | Xanh nhạt |
| 10 | JAIL | Bãi giữ xe vi phạm | Góc: Tù / ghé qua | — |
| 11 | P06 | Thanh Xuân | BĐS | Hồng |
| 12 | U01 | Điện lực Hà Nội | Tiện ích | — |
| 13 | P07 | Mỹ Đình (Nam Từ Liêm) | BĐS | Hồng |
| 14 | P08 | Cầu Giấy | BĐS | Hồng |
| 15 | T02 | Metro Cát Linh – Hà Đông | Giao thông | — |
| 16 | P09 | Long Biên | BĐS | Cam |
| 17 | EV | Hanoi Event | Thẻ | — |
| 18 | P10 | Vinhomes Ocean Park | BĐS | Cam |
| 19 | P11 | Vinhomes Riverside | BĐS | Cam |
| 20 | PARK | Văn Miếu – Quốc Tử Giám | Góc: Quỹ khuyến học (di sản) | — |
| 21 | P12 | Hai Bà Trưng | BĐS | Đỏ |
| 22 | CH | Cơ hội | Thẻ | — |
| 23 | P13 | Times City | BĐS | Đỏ |
| 24 | P14 | Royal City | BĐS | Đỏ |
| 25 | T03 | Ga Hà Nội | Giao thông | — |
| 26 | P15 | Vincom Center Bà Triệu | BĐS | Vàng |
| 27 | P16 | Lotte Center Hanoi | BĐS | Vàng |
| 28 | U02 | Nước sạch Hà Nội | Tiện ích | — |
| 29 | P17 | Keangnam Landmark 72 | BĐS | Vàng |
| 30 | GOTOJAIL | CSGT thổi còi | Góc: Vào Bãi giữ xe | — |
| 31 | P18 | Đống Đa | BĐS | Xanh lá |
| 32 | P19 | Ba Đình | BĐS | Xanh lá |
| 33 | CD | Cộng đồng | Thẻ | — |
| 34 | P20 | Hồ Tây | BĐS | Xanh lá |
| 35 | T04 | Sân bay Nội Bài | Giao thông | — |
| 36 | EV | Hanoi Event | Thẻ | — |
| 37 | P21 | Phố cổ Hà Nội | BĐS | Xanh đậm |
| 38 | TAX2 | Phí gửi xe Phố cổ | Thuế | — |
| 39 | P22 | Hồ Gươm | BĐS | Xanh đậm |

Di sản không mua bán được: Hoàng thành Thăng Long (ô xuất phát, trước đây là Cửa Ô Quan Chưởng), Văn Miếu. Mã màu nhóm: Nâu #8B5A2B, Xanh nhạt #85B7EB, Hồng #ED93B1, Cam #EF9F27, Đỏ #E24B4A, Vàng #FAC775, Xanh lá #639922, Xanh đậm #0C447C (sẽ chỉnh lại theo bảng màu Đông Hồ ở mục 8).

## 3. Kinh tế & bất động sản

Thang giá dùng lại Monopoly gốc vì vị trí ô giống hệt, nên cân bằng đã được kiểm chứng. Đơn vị: tỷ.

### 3.1 Thông số chung

| Thông số | Giá trị |
| --- | --- |
| Tiền khởi đầu | 2.000 (bàn 48 ô: 2.300; bàn 56 ô: 2.600; nhân vật có thể đổi) |
| Lương qua Hoàng thành | 250 (bàn 48 và 56 ô: 300) |
| Thuế thu nhập (ô 4) | 200 |
| Phí gửi xe Phố cổ (ô 38) | 100 |
| Phạt ra Bãi giữ xe | 50 |
| Thế chấp | 50% giá mua |
| Chuộc lại | Giá thế chấp + 10% |
| Bán nhà cho ngân hàng | 50% giá xây |
| Giới hạn công trình (tùy chọn phòng) | 48 nhà, 16 khách sạn (bàn 48 ô: 60 / 20; bàn 56 ô: 72 / 24) |

Tiền khởi đầu và lương cao hơn Monopoly gốc (1.500 / 200) để ít khi hết tiền mua đất, nhất là ở bàn 2–3 người. `economy.json` vẫn ghi số gốc; `moneyScale` nhân cho mọi bàn (×1,3333 tiền khởi đầu, ×1,25 lương), kể cả con số riêng của nhân vật, nên nội tại về tiền giữ nguyên tỉ lệ. Bàn lớn nhân thêm hệ số riêng của bàn: tiền khởi đầu ×1,15 (48 ô) và ×1,3 (56 ô), lương ×1,2. Đo đạc và lý do: `docs/decisions.md`.

### 3.2 Bảng giá 22 bất động sản

Sở hữu đủ nhóm màu mà chưa xây: tiền thuê đất trống x2. Khách sạn = 4 nhà + 1 lần giá xây.

| ID | Tên | Nhóm | Giá mua | Đất trống | 1 nhà | 2 nhà | 3 nhà | 4 nhà | Khách sạn | Giá xây | Thế chấp |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P01 | Đông Anh | Nâu | 60 | 2 | 10 | 30 | 90 | 160 | 250 | 50 | 30 |
| P02 | Gia Lâm | Nâu | 60 | 4 | 20 | 60 | 180 | 320 | 450 | 50 | 30 |
| P03 | Hoàng Mai | Xanh nhạt | 100 | 6 | 30 | 90 | 270 | 400 | 550 | 50 | 50 |
| P04 | Hà Đông | Xanh nhạt | 100 | 6 | 30 | 90 | 270 | 400 | 550 | 50 | 50 |
| P05 | Bắc Từ Liêm | Xanh nhạt | 120 | 8 | 40 | 100 | 300 | 450 | 600 | 50 | 60 |
| P06 | Thanh Xuân | Hồng | 140 | 10 | 50 | 150 | 450 | 625 | 750 | 100 | 70 |
| P07 | Mỹ Đình | Hồng | 140 | 10 | 50 | 150 | 450 | 625 | 750 | 100 | 70 |
| P08 | Cầu Giấy | Hồng | 160 | 12 | 60 | 180 | 500 | 700 | 900 | 100 | 80 |
| P09 | Long Biên | Cam | 180 | 14 | 70 | 200 | 550 | 750 | 950 | 100 | 90 |
| P10 | Vinhomes Ocean Park | Cam | 180 | 14 | 70 | 200 | 550 | 750 | 950 | 100 | 90 |
| P11 | Vinhomes Riverside | Cam | 200 | 16 | 80 | 220 | 600 | 800 | 1.000 | 100 | 100 |
| P12 | Hai Bà Trưng | Đỏ | 220 | 18 | 90 | 250 | 700 | 875 | 1.050 | 150 | 110 |
| P13 | Times City | Đỏ | 220 | 18 | 90 | 250 | 700 | 875 | 1.050 | 150 | 110 |
| P14 | Royal City | Đỏ | 240 | 20 | 100 | 300 | 750 | 925 | 1.100 | 150 | 120 |
| P15 | Vincom Center Bà Triệu | Vàng | 260 | 22 | 110 | 330 | 800 | 975 | 1.150 | 150 | 130 |
| P16 | Lotte Center Hanoi | Vàng | 260 | 22 | 110 | 330 | 800 | 975 | 1.150 | 150 | 130 |
| P17 | Keangnam Landmark 72 | Vàng | 280 | 24 | 120 | 360 | 850 | 1.025 | 1.200 | 150 | 140 |
| P18 | Đống Đa | Xanh lá | 300 | 26 | 130 | 390 | 900 | 1.100 | 1.275 | 200 | 150 |
| P19 | Ba Đình | Xanh lá | 300 | 26 | 130 | 390 | 900 | 1.100 | 1.275 | 200 | 150 |
| P20 | Hồ Tây | Xanh lá | 320 | 28 | 150 | 450 | 1.000 | 1.200 | 1.400 | 200 | 160 |
| P21 | Phố cổ Hà Nội | Xanh đậm | 350 | 35 | 175 | 500 | 1.100 | 1.300 | 1.500 | 200 | 175 |
| P22 | Hồ Gươm | Xanh đậm | 400 | 50 | 200 | 600 | 1.400 | 1.700 | 2.000 | 200 | 200 |

### 3.3 Giao thông và tiện ích

| ID | Tên | Giá mua | Tiền thuê | Thế chấp |
| --- | --- | --- | --- | --- |
| T01–T04 | Bến xe Mỹ Đình, Metro Cát Linh – Hà Đông, Ga Hà Nội, Sân bay Nội Bài | 200 | Sở hữu 1/2/3/4 ô: 25/50/100/200 | 100 |
| U01–U02 | Điện lực Hà Nội, Nước sạch Hà Nội | 150 | 1 ô: 4 × tổng xúc xắc; cả 2: 10 × tổng xúc xắc | 75 |

Nhóm Cam và Đỏ có hiệu quả đầu tư tốt nhất (được dừng nhiều nhất sau Bãi giữ xe); Xanh đậm ít được dừng nhưng một lần trúng khách sạn Hồ Gươm (2.000) có thể gây phá sản.

## 4. Luật chơi

Luật nền theo Monopoly cổ điển, đã chỉnh cho chơi online: tiền thuê thu tự động, xây và thế chấp chỉ trong lượt của mình, giao dịch được đề nghị bất cứ lúc nào.

### 4.1 Chuẩn bị và thứ tự

1. Chủ phòng chọn cấu hình (mục 7.1). Máy chủ xáo 3 bộ thẻ.
2. Mỗi người tung 2 xúc xắc; tổng cao nhất đi trước, bằng nhau thì tung lại. Thứ tự lượt theo kết quả giảm dần.
3. Chọn nhân vật theo thứ tự ngược (người đi cuối chọn trước), mỗi nhân vật một người. Song nhân vật (mục 6.1): chọn thêm một vòng nữa theo thứ tự đi.
4. Phát tiền khởi đầu (mục 3.1, hoặc theo nhân vật); mọi quân đứng ở ô 0.

### 4.2 Luồng một lượt

1. Đầu lượt: hết hạn các thẻ ⏳ do chính người này kích hoạt. Nếu đang ở Bãi giữ xe, xử lý mục 4.8.
2. (Tùy chọn) Xây, bán nhà, thế chấp, chuộc, dùng kỹ năng nhân vật.
3. Tung 2 xúc xắc, di chuyển tổng số bước. Đi qua hoặc dừng ở ô 0 nhận lương.
4. Xử lý ô dừng chân: mua/đấu giá, trả thuê, rút thẻ, nộp thuế, vào Bãi giữ xe, nhận Quỹ.
5. Tung đôi: lặp lại bước 3. Đôi lần 3 liên tiếp: không di chuyển, rút 1 thẻ Hanoi Event và xử lý, rồi vào thẳng Bãi giữ xe.
6. (Tùy chọn) Xây, thế chấp trước khi kết thúc lượt. Bấm Kết thúc lượt.

### 4.3 Mua đất và đấu giá

- Dừng ở ô chưa có chủ: mua theo giá in, hoặc từ chối để đấu giá ngay.
- Đấu giá: mọi người còn trong ván (kể cả người từ chối) được trả giá, giá khởi điểm bằng nửa giá in (làm tròn lên hàng chục, `economy.auction.floorRate`), bước tối thiểu 10. Đồng hồ 10 giây, mỗi lần có giá mới đặt lại 5 giây. Không ai trả: ô vẫn thuộc ngân hàng.
- Ai không mua thì bấm **Không trả giá** để cả bàn khỏi chờ. Khi ngoài người đang dẫn không còn ai muốn hoặc đủ tiền trả giá, phiên đấu chốt sau 1,5 giây (`economy.auction.settledSec`).
- Không được trả giá vượt quá tiền mặt đang có. Người đang trả giá cao nhất (chơi đội: cả đội) không tự nâng giá của mình.

### 4.4 Tiền thuê

- Thu tự động khi dừng chân. Đất thế chấp: không thu.
- Đủ nhóm màu, chưa xây: đất trống x2 (kể cả khi ô khác trong nhóm đang thế chấp).
- Chủ đang ở Bãi giữ xe vẫn thu.
- Thứ tự cộng dồn hệ số: tiền thuê cơ bản (kể cả công trình trên bến xe, điện, nước) → x2 đủ nhóm → hệ số riêng của chủ ô (Chủ trọ, Tù nhân đang ngồi tù…) → Sốt đất → hệ số thẻ và kỹ năng ⏳ (nhân lần lượt, gồm cả ngập lụt) → phần riêng giữa hai người (đang nợ Tín dụng đen, Kỹ thuật viên ở ô điện nước) → kỹ năng giảm (Ăn vạ) → làm tròn lên. Thưởng Idol TikTok và phần của tấm pin mặt trời tính trên số tiền thực trả.
- **Sốt đất** (`economy.landRush`; chủ phòng bật/tắt, mặc định bật): từ vòng 25 tiền thuê **đất đủ bộ** x2, rồi cứ 10 vòng lại thêm một nấc (x3, x4…), không có trần. Bàn 48 và 56 ô bắt đầu từ vòng 20 (khối `economy` của file bàn): đông người và nhiều tiền đệm hơn nên lâu phá sản hơn. Một vòng = mỗi người còn trong ván đi một lượt. Giữa bàn cờ luôn ghi vòng hiện tại, hệ số đang áp dụng và vòng tăng kế tiếp; lúc tăng có băng thông báo. Mục đích: ván đông người chắc chắn kết thúc.
  - **Đủ bộ** là nhóm màu đủ ô (chơi đội: cả đội gộp lại), hoặc bến xe / điện nước khi chủ có từ 2 ô cùng loại (`economy.landRushHeld`). Đất lẻ, kể cả ô đã xây sớm khi chưa đủ nhóm, giữ giá thường, rồi tăng theo chậm hơn 2 nấc, tức 20 vòng (`economy.landRushLoneLag`): không ai chịu giao dịch thì ván vẫn kết thúc.
  - **Thuế đầu cơ** (`economy.speculationTax`): khi đang Sốt đất, ai đã có một nhóm màu đủ bộ mà còn giữ đất lẻ của nhóm khác thì mỗi lần qua Hoàng thành nộp 10% giá in của từng ô lẻ, vào Quỹ khuyến học (Quỹ tắt thì nộp ngân hàng). Ô đang thế chấp vẫn tính; nhóm đã có nhà, bến xe, điện nước thì không. Chơi đội: nhóm đủ bộ tính cho cả đội, mỗi người nộp cho ô lẻ của mình.
  - **Thuế đất bỏ hoang** (nội tại của Cán bộ thuế, C19; thay cho Thuế đầu cơ khi trong ván có nhân vật này): nhóm màu đã bán hết mà chưa bên nào đủ bộ là đất bỏ hoang. Mỗi lần chủ ô qua Hoàng thành, ô thêm một dấu đỏ (tối đa 3) và chủ nộp ngân hàng 10% giá in cho mỗi dấu, không quá tiền lương vừa nhận; đối thủ của Cán bộ thuế nộp thì người đó được trích 20%. Có người đủ bộ là hết dấu. Ô đủ 3 dấu bị **Cưỡng chế** được: đem đấu giá, tiền về tay chủ ô.

### 4.5 Rút thẻ

- Rút lá trên cùng, thực hiện ngay, đặt xuống đáy bộ. Thẻ CH11 được giữ lại (giao dịch được), dùng xong mới về đáy.
- "Đi đến ô X": luôn đi tới, qua ô 0 thì nhận lương, xử lý ô như dừng chân thường. "Vào Bãi giữ xe": đi thẳng, không nhận lương.
- Thẻ ⏳: hiển thị ở giữa bàn; nhiều thẻ ⏳ cùng hiệu lực, mỗi thẻ hết hạn theo người đã rút.
- Thẻ trả tiền cho chủ một ô chưa có chủ: trả ngân hàng (hoặc vào Quỹ nếu thẻ ghi vậy).

### 4.6 Xây dựng

- Điều kiện: sở hữu đủ nhóm màu, không ô nào trong nhóm đang thế chấp, đang trong lượt của mình.
- **Xây sớm**: nhóm 3 ô mà mình (hoặc đội mình) đã giữ 2 ô thì được xây 1 nhà trên mỗi ô đang giữ, giá như thường; ô mình đang giữ trong nhóm không được thế chấp. Từ nhà thứ 2, và nhóm 2 ô, vẫn cần đủ nhóm (`economy.json` → `earlyBuild`).
- Xây đều: chênh lệch tối đa 1 nhà giữa các ô cùng nhóm (cả khi bán).
- 4 nhà trên mọi ô của nhóm → nâng khách sạn (trả 1 lần giá xây, trả 4 nhà về kho).
- Giới hạn kho (nếu bật): hết nhà thì không xây được; bán khách sạn mà kho không đủ 4 nhà thì phải bán xuống mức có thể.
- Bán nhà/khách sạn: nhận 50% giá xây. Thẻ EV15 cấm xây mới, không cấm bán.

### 4.7 Thế chấp và giao dịch

- Thế chấp: nhận 50% giá mua; phải bán hết nhà cả nhóm trước. Chuộc: trả giá thế chấp + 10% (EV14: +0%, EV29: +20%).
- Giao dịch: gửi đề nghị bất cứ lúc nào gồm đất, tiền, thẻ CH11; tự hủy sau 30 giây. Không giao dịch đất có nhà. Không nợ, không hứa miễn thuê.
- Nhận đất thế chấp qua giao dịch: chuộc ngay, hoặc trả 10% lãi ngay và giữ nguyên thế chấp.
- **Mua đất thế chấp của đối thủ**: chủ có trọn 1 lượt kế tiếp để chuộc; hết lượt đó mà chưa chuộc, ô bị treo biển bán. Người khác, trong lượt của mình, mua được tối đa 1 ô như vậy mỗi lượt với đúng giá in. Ngân hàng thu tiền chuộc (gốc + lãi), phần còn lại về chủ cũ; người mua nhận đất đã chuộc. Ô 200: ngân hàng 110, chủ cũ 90. Không mua của đồng đội. Ô đổi chủ khi còn thế chấp thì tính hạn chuộc lại từ đầu (`economy.json` → `mortgageSale`).

### 4.8 Bãi giữ xe

- Bị vào khi: dừng ô 30, thẻ CH10, CD16, EV19, CH38 (Tù nhân), tung đôi 3 lần, hoặc bị Cảnh sát bắt. Tù nhân còn có thể tự thú. Cảnh sát được hỏi trước mỗi lần: Miễn thì đứng yên tại chỗ (tung đôi lần 3 thì vẫn hết lượt tung), hết giờ chưa chọn cũng là Miễn. Dừng ô 10 do tung xúc xắc = ghé qua.
- Ra bằng: nộp 50 (vào Quỹ nếu bật), dùng thẻ CH11, hoặc tung đôi (đi theo số đó, không tung thêm). Tối đa 3 lượt; lượt 3 trượt đôi thì bắt buộc nộp 50 rồi đi.
- Trong Bãi giữ xe vẫn thu thuê, xây, giao dịch, thế chấp. Thẻ EV48 (Đặc xá) thả mọi người đang ở trong.

### 4.9 Quỹ khuyến học (ô 20)

- Vào Quỹ: thuế ô 4, phí ô 38, phạt ra Bãi giữ xe, mọi khoản trả ngân hàng từ thẻ, phí phát thải của nhân vật.
- Không vào Quỹ: mua đất, xây, đấu giá, chuộc.
- Dừng đúng ô 20 (xúc xắc hoặc thẻ CH17) nhận toàn bộ Quỹ, Quỹ về 0. Đi qua không nhận. Quỹ bắt đầu từ 0.
- Quỹ tắt: các khoản trên trả cho ngân hàng; ô 20 là ô nghỉ trống.

### 4.10 Phá sản và chiến thắng

- Không đủ tiền trả: hệ thống yêu cầu bán nhà/thế chấp/giao dịch (60 giây). Vẫn thiếu sau khi đã thanh lý hết → phá sản (Thiếu gia Vin được dùng kỹ năng trước).
- Nợ người chơi: chủ nợ nhận tiền, đất, thẻ; nhà bán về ngân hàng 50%, tiền chuyển cho chủ nợ; đất thế chấp xử lý như 4.7.
- Nợ ngân hàng: toàn bộ đất về ngân hàng, hủy thế chấp, đấu giá ngay từng ô.
- Thắng: người (chơi đội: đội) cuối cùng còn lại.

### 4.11 Chỉ còn một chế độ

Chế độ Nhanh (chia đất đầu ván, 60 phút, tính tài sản) đã bỏ ngày 2026-12-20: Sốt đất đã giữ cho ván kết thúc. Cách chơi theo đội và Song nhân vật vẫn còn.

## 5. Bộ thẻ

Ba bộ thẻ, tổng 170 lá: Cơ hội (38, chủ yếu di chuyển), Cộng đồng (32, chủ yếu tiền), Hanoi Event (100, tác động cả bàn và thẻ của từng nhân vật). Ô rút: Cộng đồng 2, 33; Cơ hội 7, 22; Hanoi Event 17, 36 và khi tung đôi 3 lần. Mục 5.1–5.3 là 65 lá đầu tiên, mục 5.4 là các lá thêm sau.

- **Thẻ 🎭 chỉ vào bộ khi nhân vật của nó có trong ván** (`needsCharacter`). Không có nhân vật nào thì bộ còn 34 / 29 / 38 lá. Nhân vật phá sản giữa ván mà thẻ vẫn còn trong bộ thì dùng phương án dự phòng.
- **Ít gặp lại lá cũ**: lá đã rút nằm dưới đáy bộ. Ván sau trong cùng phòng, các lá đã rút ở ván trước cũng bắt đầu từ đáy bộ.

### 5.1 Cơ hội (CH)

| ID | Tên | Hiệu ứng |
| --- | --- | --- |
| CH01 | Bắt Grab ra Bờ Hồ | Đi đến Hồ Gươm (39) |
| CH02 | Về lại Hoàng thành | Đi đến ô 0, nhận lương |
| CH03 | Hẹn cà phê Hồ Tây | Đi đến Hồ Tây (34) |
| CH04 | Đi Times City xem phim | Đi đến Times City (23) |
| CH05 | Bắt xe buýt về Thanh Xuân | Đi đến Thanh Xuân (11) |
| CH06 | Ra sân bay đón người thân | Đi đến ô giao thông gần nhất phía trước; có chủ thì trả gấp đôi, chưa có thì được mua |
| CH07 | Đi tàu điện | Như CH06 |
| CH08 | Đóng tiền điện nước | Đi đến ô tiện ích gần nhất phía trước; có chủ thì tung xúc xắc, trả 10 × tổng |
| CH09 | Lạc đường, quay đầu xe | Lùi 3 ô (không nhận lương) |
| CH10 | Vượt đèn đỏ | Vào Bãi giữ xe |
| CH11 | Giấy tờ xe đầy đủ | Giữ lại; ra Bãi giữ xe miễn phí; giao dịch được |
| CH12 | Trúng hợp đồng kinh doanh | Nhận 150 |
| CH13 | Cổ phiếu chia cổ tức | Nhận 50 |
| CH14 | Phạt quá tốc độ trên Vành đai 3 | Trả 15 |
| CH15 | Cải tạo toàn bộ công trình | Trả 25/nhà, 100/khách sạn |
| CH16 | Làm tổ trưởng dân phố, khao cả xóm | Trả mỗi người chơi 50 |
| CH17 | Dâng hương Văn Miếu trước kỳ thi | Đi đến Văn Miếu (20) |

### 5.2 Cộng đồng (CD)

| ID | Tên | Hiệu ứng |
| --- | --- | --- |
| CD01 | Ngân hàng chuyển nhầm vào tài khoản bạn | Nhận 200 |
| CD02 | Lì xì Tết từ ông bà | Nhận 100 |
| CD03 | Nhận thừa kế | Nhận 100 |
| CD04 | Bảo hiểm đáo hạn | Nhận 100 |
| CD05 | Thanh lý đồ cũ trên chợ online | Nhận 50 |
| CD06 | Cho sinh viên thuê phòng trọ | Nhận 50 |
| CD07 | Nhận phí tư vấn | Nhận 25 |
| CD08 | Được hoàn thuế thu nhập | Nhận 20 |
| CD09 | Giải nhì thi gói bánh chưng | Nhận 10 |
| CD10 | Sinh nhật bạn | Mỗi người chơi chuyển bạn 10 |
| CD11 | Khám bệnh định kỳ | Trả 50 |
| CD12 | Đóng học phí | Trả 50 |
| CD13 | Ủng hộ đồng bào vùng lũ | Trả 50 |
| CD14 | Phường thu phí chỉnh trang đô thị | Trả 40/nhà, 115/khách sạn |
| CD15 | Về quê ăn Tết, khởi hành từ Hoàng thành | Đi đến ô 0, nhận lương |
| CD16 | Quên khóa xe, bị cẩu | Vào Bãi giữ xe |

### 5.3 Hanoi Event (EV)

⚡ = tức thời; ⏳ = kéo dài 1 vòng. Ô liên quan chưa có chủ: khoản tiền trả ngân hàng, trừ khi ghi khác. Thẻ 🎭 gắn nhân vật có phương án dự phòng.

| ID | Tên | Hiệu ứng | Loại |
| --- | --- | --- | --- |
| EV01 | Tết Nguyên Đán | Ngân hàng lì xì mỗi người 50 | ⚡ |
| EV02 | Mùa du lịch | Thuê Phố cổ, Hồ Gươm, Hồ Tây +50% | ⏳ |
| EV03 | Mưa lớn ngập phố | Mỗi chủ trả 15/nhà, 50/khách sạn | ⚡ |
| EV04 | Phố đi bộ cuối tuần | Ngân hàng trả 50 cho chủ mỗi ô Phố cổ, Hồ Gươm | ⚡ |
| EV05 | Tắc đường giờ cao điểm | Mọi người tung 1 xúc xắc (không có đôi); người trong Bãi giữ xe vẫn tung 2 để thử ra. Ninja Lead, Tài xế Grab miễn | ⏳ |
| EV06 | Lễ hội Thăng Long | Thuê nhóm Xanh lá, Xanh đậm +50% | ⏳ |
| EV07 | Trung thu phố Hàng Mã | Mỗi người trả 10 cho chủ Phố cổ | ⚡ |
| EV08 | Sốt đất ven đô | Thuê nhóm Nâu, Xanh nhạt x2 | ⏳ |
| EV09 | Khánh thành tuyến Metro mới | Ngân hàng trả 50 cho chủ mỗi ô giao thông | ⚡ |
| EV10 | Thanh tra thuế | Mỗi người nộp 10% tiền mặt (làm tròn xuống hàng chục); Thiếu gia Vin 20% | ⚡ |
| EV11 | Rét đậm, điện tăng giá | Mỗi người trả 20 cho chủ Điện lực | ⚡ |
| EV12 | Black Friday | Ngân hàng trả 30 cho chủ mỗi ô Times City, Royal City, Vincom, Lotte, Keangnam | ⚡ |
| EV13 | Nước sông Hồng lên | Chủ nhóm Cam trả 20 mỗi ô sở hữu | ⚡ |
| EV14 | Ngân hàng hạ lãi suất | Chuộc thế chấp không mất lãi | ⏳ |
| EV15 | Đóng băng thị trường BĐS | Không ai được xây mới | ⏳ |
| EV16 | Khai giảng năm học | Thuê nhóm Hồng +50% | ⏳ |
| EV17 | Chung cư mất điện cả ngày | Chủ nhóm Đỏ trả 20 mỗi ô sở hữu | ⚡ |
| EV18 | Vùng phát thải thấp | Dừng ở Phố cổ, Hồ Gươm, Ba Đình trả thêm 20 vào Quỹ; Tài xế Grab miễn | ⏳ |
| EV19 | Ra quân kiểm tra nồng độ cồn | Mỗi người tung 1 xúc xắc, ra 1 thì vào Bãi giữ xe; Ninja Lead miễn | ⚡ |
| EV20 | Countdown Hồ Gươm | Mỗi người trả 20 cho chủ Hồ Gươm | ⚡ |
| EV21 | Khởi công đại lộ sông Hồng | Thuê nhóm Cam +50% | ⏳ |
| EV22 | Sốt giá vàng | Người nhiều tiền mặt nhất nhận 100 (hòa thì chia đều, làm tròn xuống) | ⚡ |
| EV23 | Tuyển Việt Nam vô địch, đi bão Bờ Hồ | Mọi người nhận 30; chủ Hồ Gươm thêm 50 | ⚡ |
| EV24 | Lễ hội Áo dài Hà Nội | Ngân hàng trả 30 cho chủ Phố cổ, Hồ Tây; thêm 30 vào Quỹ | ⚡ |
| EV25 | Bão về, cây đổ | Mỗi chủ trả 50/khách sạn | ⚡ |
| EV26 | Phạt nguội camera AI | Mỗi người tung 1 xúc xắc, ra 6 trả 50 vào Quỹ (không ai miễn) | ⚡ |
| EV27 | 🎭 Grab tăng giá giờ cao điểm | Mỗi người trả 20 cho Tài xế Grab; dự phòng: mọi người trả 20 vào Quỹ | ⚡ |
| EV28 | Concert lớn ở Mỹ Đình | Ngân hàng trả 100 cho chủ Mỹ Đình (chưa có chủ: không ai nhận) | ⚡ |
| EV29 | Ngân hàng tăng lãi suất | Chuộc thế chấp mất 20% lãi | ⏳ |
| EV30 | Check-in phố đường tàu | Ngân hàng trả 50 cho chủ Ga Hà Nội | ⚡ |
| EV31 | 🎭 Phiên live triệu view | Mỗi người trả 20 cho Idol TikTok; dự phòng: người rút nhận 50 | ⚡ |
| EV32 | Mùa cưới, đi ăn cỗ | Mỗi người trả 30 vào Quỹ; Nô lệ tư bản trả 50 | ⚡ |

Khi một người phải trả cho chính mình (ví dụ chủ Phố cổ ở EV07), khoản đó bỏ qua. Mọi khoản "trả" từ thẻ của Idol TikTok nhân 1,5.

### 5.4 Thẻ thêm sau

🎭 = thẻ của một nhân vật, chỉ vào bộ khi nhân vật đó có trong ván.

**Cơ hội**

| ID | Tên | Hiệu ứng |
| --- | --- | --- |
| CH18 | Theo hội nhóm "lùa gà" chứng khoán, cháy tài khoản | Trả 80 |
| CH19 | Không đội mũ bảo hiểm, phạt theo Nghị định 168 | Trả 60 |
| CH20 | Chốt lời cổ phiếu đúng đỉnh | Nhận 100 |
| CH21 | Săn được vé concert ở Mỹ Đình | Đi đến Mỹ Đình |
| CH22 | Xem pháo hoa từ đài quan sát Lotte | Đi đến Lotte Center Hanoi |
| CH23 | Đi thử tuyến Metro mới | Đi đến Metro Cát Linh – Hà Đông |
| CH24 | Đi chợ đêm Long Biên | Đi đến Long Biên |
| CH25 | Lỡ chuyến xe buýt, đi bộ lùi 2 ô | Lùi 2 ô (không nhận lương) |
| CH26 | Trúng voucher ngày sale đôi | Nhận 60 |
| CH27 | Viếng Lăng Bác sáng sớm | Đi đến Ba Đình |
| CH28 | Ăn đêm ở phố cổ | Đi đến Phố cổ Hà Nội |
| CH29 | Nhận việc ở tòa Keangnam | Đi đến Keangnam Landmark 72 |
| CH30 | Dạo Vincom Bà Triệu tránh nóng | Đi đến Vincom Center Bà Triệu |
| CH31 | Ôn thi ở quán cà phê Cầu Giấy | Đi đến Cầu Giấy |
| CH32 | Cốc trà đá vỉa hè, tỉnh cả người | Kỹ năng của bạn hồi lại ngay; đang sẵn sàng rồi thì nhận 50 |
| CH33 | Trả lại ví nhặt được, được hậu tạ | Nhận 40 |
| CH34 | Xe thủng săm giữa cầu Chương Dương | Trả 30 |
| CH35 | 🎭 Sao Thủy nghịch hành, thầy bói cũng xui | Nghiện Tarot trả 80 cho ngân hàng; dự phòng: người rút nhận 30 |
| CH36 | 🎭 Tờ rơi cho vay dán kín cột điện | Tín dụng đen nhận 100 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 |
| CH37 | 🎭 Xuân Thu Thiền kêu một tiếng | Kỹ năng của Đại Ái Tiên Tôn hồi lại ngay (đang sẵn sàng rồi thì nhận 60); dự phòng: Ngân hàng lì xì mỗi người 20 |
| CH38 | 🎭 Tái phạm lần nữa | Tù nhân vào Bãi giữ xe; dự phòng: người rút nhận 30 |

**Cộng đồng**

| ID | Tên | Hiệu ứng |
| --- | --- | --- |
| CD17 | Trời ô nhiễm, mua máy lọc không khí | Trả 40 |
| CD18 | Rủ nhau chơi pickleball, sắm vợt mới | Trả 30 |
| CD19 | Clip review quán phở lên xu hướng | Nhận 60 |
| CD20 | Trúng Vietlott giải nhỏ | Nhận 50 |
| CD21 | Thưởng Tết dương lịch | Nhận 80 |
| CD22 | Đóng phí quản lý chung cư | Trả 40 |
| CD23 | Đi nhổ răng khôn | Trả 50 |
| CD24 | Làm định danh điện tử sớm, phường tặng quà | Nhận 20 |
| CD25 | Quỹ khuyến học trao học bổng | Nhận 50% Quỹ khuyến học (ít nhất 40, thiếu thì ngân hàng bù) |
| CD26 | Rủ cả xóm chè chén, tỉnh táo hẳn | Kỹ năng của bạn hồi lại ngay; đang sẵn sàng rồi thì nhận 40 |
| CD27 | Rửa xe, thay dầu đón Tết | Trả 30 |
| CD28 | Hàng xóm cho mâm cỗ, khỏi nấu cơm | Nhận 30 |
| CD29 | Đi họp lớp, cả hội góp tiền | Các người chơi khác góp cho bạn tổng 60 (chia đều, làm tròn lên hàng chục) |
| CD30 | 🎭 Ninja Lead đi chợ sớm, mua được giá hời | Ninja Lead nhận 80 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 |
| CD31 | 🎭 Nối nhầm dây, kỹ thuật viên đền thiết bị | Kỹ thuật viên trả 80 cho ngân hàng; dự phòng: người rút nhận 30 |
| CD32 | 🎭 Kể chuyện cười nhạt, khán giả đòi lại vé | MC danh hài trả tổng 80, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 |

**Hanoi Event**

| ID | Tên | Hiệu ứng | Loại |
| --- | --- | --- | --- |
| EV33 | 🎭 Công an phường triệt phá sòng tài xỉu | Con bạc trả 150 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV34 | 🎭 VN-Index lập đỉnh mới | F0 chứng khoán nhận 150 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV35 | 🎭 Chứng khoán đỏ lửa, F0 bị gọi ký quỹ | F0 chứng khoán trả 120 cho ngân hàng; dự phòng: Mỗi người trả 10 vào Quỹ | ⚡ |
| EV36 | Mùa sửa nhà cuối năm | Mỗi chủ trả 15/nhà, 50/khách sạn cho Thợ xây (không có thì cho ngân hàng) | ⚡ |
| EV37 | 🎭 Tổ dân phố vận động quỹ vì người nghèo | Mỗi người trả 10 cho Tổ trưởng dân phố; dự phòng: Mỗi người trả 10 vào Quỹ | ⚡ |
| EV38 | 🎭 KOL bị phạt vì quảng cáo sai sự thật | Idol TikTok trả 100 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV39 | Chỉ số AQI vượt 300, cả phố đeo khẩu trang | Mỗi người trả 20 vào Quỹ | ⚡ |
| EV40 | 🎭 Công ty tăng lương cuối năm | Nô lệ tư bản nhận 100 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV41 | 🎭 Công an triệt phá đường dây tín dụng đen | Tín dụng đen trả 150 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV42 | 🎭 Mùa nhập học, phòng trọ cháy hàng | Chủ trọ nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV43 | 🎭 Ngày hội săn sale 12.12 | Thánh săn sale nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV44 | 🎭 Mùa cúm, phòng khám đông nghịt | Mỗi người trả 20 cho Bác sĩ lạ; dự phòng: Mỗi người trả 20 vào Quỹ | ⚡ |
| EV45 | 🎭 Xem ngày động thổ đầu năm | Thầy phong thủy nhận 100 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV46 | Vành đai 4 thông xe, đất phía Tây lên giá | Thuê nhóm Cam, nhóm Đỏ +50% | ⏳ |
| EV47 | Phố phường treo cờ mừng đại lễ | Ngân hàng lì xì mỗi người 30 | ⚡ |
| EV48 | Đặc xá ngày Quốc khánh | Mọi người đang ở Bãi giữ xe được ra miễn phí; không có ai thì: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV49 | Thanh lý đất công | Ngân hàng đem đấu giá ngẫu nhiên một ô chưa có chủ; hết ô trống thì: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV50 | Nắng nóng, cả phố tranh nhau nước sạch | Mỗi người trả 20 cho chủ Nước sạch Hà Nội | ⚡ |
| EV51 | Nội Bài khánh thành nhà ga mới | Ngân hàng trả 100 cho chủ mỗi ô Sân bay Nội Bài | ⚡ |
| EV52 | 🎭 Tập đoàn nhà báo lãi kỷ lục | Thiếu gia Vin nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV53 | 🎭 Siêu xe dính phạt nguội liên hoàn | Thiếu gia Vin trả 150 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV54 | 🎭 Xi nhan trái rẽ phải, Ninja Lead đền cả phố | Ninja Lead trả tổng 120, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV55 | 🎭 Tài xế công nghệ bị bùng đơn hàng loạt | Tài xế Grab trả 80 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV56 | 🎭 Cò đất chốt cọc cả dãy phố trong đêm | Cò đất nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV57 | 🎭 Khách đòi lại tiền cọc, cò đất tắt máy | Cò đất trả tổng 120, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV58 | 🎭 Trải bài đầu năm, cả xóm xếp hàng xem | Mỗi người trả 15 cho Nghiện Tarot; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV59 | 🎭 Sinh viên Bách khoa vô địch Robocon | SVBK nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV60 | 🎭 Thi lại Giải tích lần thứ năm | SVBK trả 80 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV61 | 🎭 Bị cắt thưởng vì đi muộn hai phút | Nô lệ tư bản trả 80 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV62 | 🎭 Con bạc trúng Vietlott | Con bạc nhận 150 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV63 | 🎭 Thép với xi măng tăng giá, thầu xây bù lỗ | Thợ xây trả 100 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV64 | 🎭 Loa phường bị phản ánh, tổ trưởng khao cả ngõ | Tổ trưởng dân phố trả tổng 100, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV65 | 🎭 Quên xem giỏ hàng, đơn về chật nhà | Thánh săn sale trả 100 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV66 | 🎭 Kiểm tra phòng cháy nhà trọ | Chủ trọ trả 120 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV67 | 🎭 Xem nhầm hướng nhà, thầy đền gia chủ | Thầy phong thủy trả tổng 100, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV68 | 🎭 Cổng không gian mở nhầm phòng mổ | Bác sĩ lạ trả 100 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV69 | 🎭 Buổi live phá kỷ lục người xem | Mỗi người trả 15 cho Streamer Tộc trưởng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV70 | 🎭 Đang live thì rớt mạng | Streamer Tộc trưởng trả 80 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV71 | 🎭 Thu thuế vượt chỉ tiêu, được thưởng | Cán bộ thuế nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV72 | 🎭 Kê khai nhầm mã số thuế | Cán bộ thuế trả 80 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV73 | 🎭 Thiên kiếp giáng xuống phố cổ | Đại Ái Tiên Tôn trả 100 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV74 | 🎭 Phá án lớn, cảnh sát được thưởng nóng | Cảnh sát nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV75 | 🎭 Đuổi quái xế, mô tô đặc chủng hỏng | Cảnh sát trả 80 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV76 | 🎭 Đoàn khách quốc tế bo đậm | Hướng dẫn viên du lịch nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV77 | 🎭 Lạc đoàn ở phố cổ, hướng dẫn viên đền tour | Hướng dẫn viên du lịch trả tổng 100, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV78 | 🎭 Mạng cả ngõ sập, gọi kỹ thuật viên | Mỗi người trả 15 cho Kỹ thuật viên; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV79 | 🎭 Thư nhà gửi vào trại | Tù nhân nhận 100 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV80 | 🎭 Nóng 40 độ, thợ điện chạy không kịp | Mỗi người trả 15 cho Phú thợ điện; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV81 | 🎭 Chập điện đầu ngõ, thợ điện đền dây | Phú thợ điện trả 100 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV82 | 🎭 Mưa trắng trời, Thủy Tinh nổi giận | Kỹ năng của Thủy Tinh hồi lại ngay (đang sẵn sàng rồi thì nhận 80); dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV83 | 🎭 Sơn Tinh đến trước, Thủy Tinh mất lễ vật | Thủy Tinh trả tổng 120, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV84 | 🎭 Gala cười cháy vé | Mỗi người trả 15 cho MC danh hài; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV85 | 🎭 Tàu du lịch sông Hồng kín khách | Thuyền trưởng nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV86 | 🎭 Bão lớn, tàu phải neo bến | Thuyền trưởng trả 100 cho ngân hàng; dự phòng: người rút nhận 30 | ⚡ |
| EV87 | 🎭 Vé concert bán hết trong năm phút | J79 nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV88 | 🎭 Dời lịch diễn phút chót, hoàn tiền vé | J79 trả tổng 120, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV89 | 🎭 Đường bay mới kín chỗ | Tiếp viên hàng không nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV90 | 🎭 Chuyến bay hoãn, tiếp viên xin lỗi cả khoang | Tiếp viên hàng không trả tổng 100, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV91 | 🎭 Đội tuyển vô địch, cả phố đổ ra đường | Trưởng đoàn đi bão hồi kỹ năng ngay, đang sẵn thì nhận 80; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV92 | 🎭 Đi bão vượt đèn đỏ, cả đoàn bị phạt | Trưởng đoàn đi bão trả 80 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV93 | 🎭 Nhọ quá hóa may, trúng tờ vé số | Thánh Nhọ nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV94 | 🎭 Vừa rửa xe thì trời đổ mưa | Thánh Nhọ trả 60 vào Quỹ (và được 1 vía xui); dự phòng: người rút nhận 30 | ⚡ |
| EV95 | 🎭 Nắng 40 độ, cả phố ngồi trà đá | Mỗi người trả Bà trà đá 20; dự phòng: mỗi người trả 20 vào Quỹ | ⚡ |
| EV96 | 🎭 Phường ra quân dẹp vỉa hè | Bà trà đá trả 80 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |
| EV97 | 🎭 Chợ Tết đông nghịt khách | Bà trùm chợ nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV98 | 🎭 Bà trùm lì xì cả chợ lấy may | Bà trùm chợ trả tổng 100, chia đều cho các đối thủ (làm tròn lên hàng chục); dự phòng: người rút nhận 30 | ⚡ |
| EV99 | 🎭 Clip độ xe triệu view, hãng tài trợ | Dân độ xe nhận 120 từ ngân hàng; dự phòng: Ngân hàng lì xì mỗi người 20 | ⚡ |
| EV100 | 🎭 Đăng kiểm không qua, xe độ về nguyên bản | Dân độ xe trả 80 vào Quỹ; dự phòng: người rút nhận 30 | ⚡ |

## 6. Nhân vật

Mỗi người chơi chọn 1 trong 35 nhân vật, gồm nội tại (+), có thể có điểm yếu (−), và một kỹ năng hồi lại sau vài lượt. Nhân vật cũng là quân cờ trên bàn. Chủ phòng có thể tắt hệ thống này (Cổ điển).

Tám nhân vật đầu tiên, theo bản thiết kế gốc (con số hiện hành ở `data/characters.json`):

| ID | Nhân vật | Nội tại (+) | Điểm yếu (−) | Kỹ năng |
| --- | --- | --- | --- | --- |
| C01 | Thiếu gia Vin | Lương 250. Mua P10, P11, P13, P14 giảm 20% | Thanh tra thuế (EV10) 20%. Thuế ô 4 trả 300 | Bố ơi cứu con: khi sắp phá sản, ngân hàng trả hộ tối đa 400 của khoản nợ |
| C02 | Ninja Lead | Dừng ô 30 không bị vào Bãi giữ xe (ở lại ô 30). Miễn EV05, EV19 | Dừng ở P21, P22 trả thêm 30 phí phát thải (vào Quỹ) | Ăn vạ: giảm 50% một lần trả tiền thuê |
| C03 | Tài xế Grab | Mỗi vòng 1 lần cộng hoặc trừ 1 bước sau khi tung, tối đa 3 lần/ván. Miễn EV05, EV18 | Lương 150 | Chạy cuốc đêm: tung lại xúc xắc, dùng kết quả mới |
| C04 | Idol TikTok | Nhận thêm 10% tiền thuê thu được (tối thiểu 10) từ ngân hàng | Mọi khoản phải trả từ thẻ x1,5 | Bóc phốt: chọn 1 đối thủ, đất của họ không thu thuê trong 1 vòng |
| C05 | Cò đất | Nhận 10 từ ngân hàng mỗi khi đối thủ mua đất từ ngân hàng (kể cả đấu giá) | Không được lên khách sạn | Tung tin quy hoạch: 1 nhóm màu tùy chọn, thuê x2 trong 1 vòng (mọi chủ đều hưởng) |
| C06 | Nghện Tarot | Rút thẻ Cơ hội, Cộng đồng: rút 2 chọn 1, lá còn lại về đáy | Không được sở hữu P08, P14, P20 (ô 14, 24, 34) | Giải hạn: hủy hiệu ứng của 1 thẻ Event đối với bản thân |
| C07 | SVBK | Dừng Văn Miếu nhận thêm 100 (150 khi Quỹ tắt). Mua nhóm Hồng giảm 20%. Tốt nghiệp: từ lần qua Hoàng thành thứ 3 (chơi đội: thứ 2), lương ít nhất 350 trên bàn 40 ô, 400 trên bàn lớn | — | Săn học bổng: rút tiền từ Quỹ khuyến học |
| C08 | Nô lệ tư bản | Vốn khởi đầu thấp, giảm theo số người (số liệu ở `characters.json`) | Không (EV32 trả 50) | Du lịch: thay cho tung xúc xắc, chọn một ô bất kỳ rồi đi tới đó (qua Hoàng thành vẫn nhận lương, dừng ô nào xử lý như bình thường); không dùng khi ở Bãi giữ xe; hồi 10 lượt |

**Quy tắc và làm rõ:**

- Chọn theo thứ tự ngược lượt, mỗi nhân vật 1 người, tối đa 10 phút mỗi người. Hết giờ chọn: gán ngẫu nhiên.
- Giảm giá mua chỉ áp dụng khi mua theo giá in, không áp dụng cho đấu giá và giao dịch.
- "Vòng" của Tài xế Grab = giữa hai lần qua ô 0. Điều chỉnh bước không làm mất hay tạo đôi.
- Ninja Lead ở lại ô 30 vẫn bị vào Bãi giữ xe do thẻ CH10, CD16 hoặc đôi 3 lần.
- Nghện Tarot rút phải thẻ đi đến ô bị cấm: vẫn di chuyển, nếu chưa có chủ thì đấu giá ngay (không được tham gia).
- Tổ trưởng dân phố, Streamer Tộc trưởng và Hướng dẫn viên du lịch có thêm **kỹ năng phụ**. Mỗi kỹ năng có nút riêng, hồi riêng; thẻ làm hồi kỹ năng thì hồi cả hai. Số theo cỡ bàn: `extraSkill` trong `data/characters.json`.
- Kỹ năng dùng lên ô thì chọn ngay trên bàn cờ: ô dùng được sáng lên và ghi con số, ô khác tối đi. Bấm lần đầu để xem, bấm lần hai hoặc bấm nút để dùng.
- Bóc phốt và Tung tin quy hoạch hết hạn khi người dùng bắt đầu lượt kế tiếp, như thẻ ⏳.
- Các con số là bản nháp; chỉnh theo tỉ lệ thắng từ công cụ mô phỏng (mục 7.4). Mục tiêu: mọi nhân vật có tỉ lệ thắng trong khoảng ±3 điểm phần trăm quanh mức trung bình.
- Lương và tiền khởi đầu của nhân vật ghi theo mức gốc (lương 200, khởi đầu 1.500). Trong ván, chúng nhân theo bàn như mục 3.1: lương 280 thành 350 trên bàn 40 ô, 420 trên bàn 48 và 56 ô.
- Nhân vật thêm sau (C09–C35) và các con số hiện hành: `data/characters.json`, lý do thiết kế trong `docs/decisions.md`. C21–C35 và các nhân vật vừa làm lại: mục 6.2. Kỹ năng nay hồi lại sau vài lượt thay vì 1 lần/ván.
- **Tiền khởi đầu là núm cân bằng**: mỗi nhân vật có tiền khởi đầu riêng theo loại bàn, kỹ năng và nội tại thì giữ số tròn, dễ nhớ. Trên 1.500 ghi là điểm mạnh, dưới 1.500 ghi là điểm yếu.
- Đã chỉnh sau mô phỏng 10.000 ván (2026-11-09): Tài xế Grab giới hạn 3 lần ±1 mỗi ván (trước: không giới hạn, +11 điểm %); SVBK bắt đầu 1.400 (trước: 1.200, −5 đến −8 điểm %). Chi tiết: `docs/decisions.md`.

### 6.1 Song nhân vật (bàn 2–3 người)

Chủ phòng bật ở phòng chờ. Mỗi người chơi hai nhân vật cùng lúc, mỗi nhân vật vẫn chỉ có ở một người. Bàn đông hơn `room.dualMaxPlayers` (3) thì ván đó mỗi người vẫn chơi một nhân vật.

- Thứ tự chọn: vòng 1 ngược thứ tự đi, vòng 2 theo thứ tự đi (2 người A, B: B, A, A, B).
- Nội tại và điểm yếu của cả hai đều có tác dụng. Hai nhân vật cùng đổi một con số (tiền khởi đầu, lương, thuế) thì cộng cả hai phần chênh so với mức thường; hệ số trả thẻ thì nhân với nhau.
- Hai kỹ năng có nút riêng, hồi riêng. Đã dùng kỹ năng kia trong lượt thì Đại Ái Tiên Tôn không quay ngược lượt đó được.
- Thẻ nhắc tên một nhân vật thì áp dụng cho người giữ nhân vật đó, dù là nhân vật thứ nhất hay thứ hai.
- Quân cờ trên bàn là nhân vật thứ nhất.

### 6.2 Nhân vật làm lại và nhân vật mới (2026-12-20)

Con số trong hai bảng là của bàn 4 người. Bàn khác có số riêng, xem `byTableSize` và `byMode` trong `data/characters.json`. Lương và phí ghi bằng tỷ; mọi nhân vật còn có tiền khởi đầu riêng (không ghi ở đây).

**Làm lại**

| ID | Nhân vật | Nội tại (+) | Điểm yếu (−) | Kỹ năng |
| --- | --- | --- | --- | --- |
| C07 | SVBK | Từ lần thứ 3 qua Hoàng thành (chơi đội: thứ 2), lương ít nhất 350; bàn 48 và 56 ô 400. Dừng Văn Miếu nhận thêm 100. Mua nhóm Hồng giảm 20% | — | **Săn học bổng**: rút tối đa 80 từ Quỹ khuyến học, Quỹ trống hoặc tắt thì ngân hàng cấp 40 |
| C12 | Tổ trưởng dân phố | Miễn phí ô 38. Phí xây dựng: mỗi lần đối thủ xây nhà, khách sạn hay công trình thì nộp 10 | — | **Họp tổ dân phố**: các đối thủ góp tổng 60 cho mình và 30 vào Quỹ. **Lập biên bản** (kỹ năng phụ): chọn ô chưa thế chấp của một đối thủ, chủ ô nộp phạt 20, thêm 10 cho mỗi cấp nhà hay công trình; ô đó không thu được tiền thuê tới lượt kế của mình |
| C16 | Tín dụng đen | Đối thủ thiếu tiền trả nợ được vay nóng (tối đa 300), trả lại 130%. Ai đang nợ mình thì trả tiền thuê cho mình cao hơn 30% | — | **Giải ngân**: ép một đối thủ mình chọn vay 150, trả lại 160% khi qua Hoàng thành |
| C18 | Streamer Tộc trưởng | Mỗi lần đối thủ qua Hoàng thành thì donate 10 | Lương 180 (gốc) | **Lên sóng gây quỹ**: nhận ngay 60. Đến lượt kế, thuế, phí, tiền phạt của đối thủ vào túi mình, và mỗi khoản tiền thuê đối thủ trả được người xem (ngân hàng) tặng thêm 20%. **PK trực tiếp** (kỹ năng phụ): mình và một đối thủ cùng tung hai xúc xắc; người xem tặng 5 cho mỗi điểm của mình, đối thủ thua hoặc hòa thì trả 60 |
| C20 | Đại Ái Tiên Tôn | Xuân Thu Thiền: một lần mỗi ván, không trả nổi nợ thì quay lại đầu lượt gần nhất, món nợ biến mất | Khoản trả từ thẻ ×1,2 | **Nghịch chuyển quang âm**: cuối lượt, hoặc khi dừng ở ô phải trả tiền thuê **hay nộp thuế** (trước khi trả), quay ngược cả lượt rồi tung lại |

**Nhân vật mới**

| ID | Nhân vật | Nội tại (+) | Kỹ năng |
| --- | --- | --- | --- |
| C21 | Cảnh sát | Đối thủ vào Bãi giữ xe, vì bất cứ lý do gì, thì nộp cho mình 100. **Người nhà**: mỗi lần chính mình sắp vào Bãi giữ xe thì được chọn Miễn (đứng yên, không mất tiền) hoặc Vào | **Bắt giữ**: đưa một đối thủ vào Bãi giữ xe |
| C22 | Hướng dẫn viên du lịch | Sau mỗi lần qua Hoàng thành, lương tăng thêm 20 | **Dẫn tour**: thay cho tung xúc xắc, đi thẳng về Hoàng thành lĩnh lương; mỗi đối thủ đứng trên đường về mua vé 40. **Đi xích lô** (kỹ năng phụ): thay cho tung xúc xắc, tới một ô tự chọn trong 6 ô phía trước, tiền xe 60 mỗi ô |
| C23 | Kỹ thuật viên | Trả nửa tiền thuê ở Điện lực và Nước sạch | **Tăng ca**: tung và đi thêm một lần trước lượt chính. Hồi 6 lượt (bàn 2 người: 5; bàn 5–8 người: 7; chơi đội: 5, bàn đội 7–8 người: 6) |
| C24 | Tù nhân | Ngồi trong Bãi giữ xe: tiền thuê mọi ô của mình cao hơn 30%, và cuối mỗi lượt ở đó nhận lương 30 | **Tự thú**: thay cho tung xúc xắc, tự vào Bãi giữ xe |
| C25 | Phú thợ điện | Xây được ở Điện lực (bảng dưới). Mua ô này giảm 30%. Ép mua lại từ đối thủ với 150% giá gốc. Nội tại ẩn | **Lắp điện mặt trời**: chọn một ô đã có chủ, đến hết ván hưởng 30% mỗi lần ô đó thu tiền thuê |
| C26 | Thủy Tinh | Như trên, với Nước sạch. Nội tại ẩn | **Dâng nước**: một cạnh bàn ngập trong 2 lượt của mình, tiền thuê trên cạnh đó giảm 50%, riêng đất của mình tăng 50% |
| C27 | MC danh hài | Đối thủ rút thẻ thì ngân hàng trả cát-xê 10 | **Nâng đỡ**: kéo đối thủ sắp trả tiền thuê cho người khác về ô của mình |
| C28 | Thuyền trưởng | Xây được trên bến xe, ga, sân bay của mình (bảng dưới) | **Ra khơi**: thay cho tung xúc xắc, tới thẳng một ô giao thông bất kỳ (qua Hoàng thành vẫn nhận lương) |
| C29 | J79 | Ai tung đôi, kể cả mình, thì ngân hàng trả tiền bản quyền 15 | **Mở concert**: ở một ô đất của mình đến lượt kế, đối thủ đi qua hoặc dừng lại mua vé bằng 25% tiền thuê ô đó (ít nhất 30) |
| C30 | Tiếp viên hàng không | Giữ Nội Bài thì đối thủ dừng ở ô sát bên được đưa ngay về sân bay. Tiền thuê sân bay cao hơn 50%. Mua ô này giảm 30%, ép mua lại với 150% giá gốc | **Bay nhanh**: tung xong thì tung thêm một viên, cộng vào số bước |
| C31 | Trưởng đoàn đi bão | — | **Đi bão**: tung 1 xúc xắc (bàn 2 người: 2 xúc xắc), đoàn chạy từ ô mình đứng tới chỗ dừng (không quá Hoàng thành), cuốn theo đối thủ trên đường; mỗi người bị cuốn thì ngân hàng trả 40 (bàn 2 người: 80). Dừng ở đất mình thì họ trả tiền thuê, ô khác không mất gì |
| C32 | Thánh Nhọ | Mỗi lần phải trả từ 10 trở lên hoặc bị bắt thì được 1 vía xui, giữ tối đa 5 | **Đốt vía**: mỗi vía được 25 và tiền thuê đất mình tăng 10% đến lượt kế |
| C33 | Bà trà đá | Quán mở sẵn ở Văn Miếu: đối thủ dừng trong 2 ô quanh quán thì nhận 30 (thêm 5 mỗi ghế nhựa, tối đa 3 ghế), khách được 5; tối đa 3 khách mỗi vòng. Cảnh sát dừng đúng ô có quán thì dẹp quán tới lượt kế | **Dọn hàng**: dời quán tới ô bất kỳ, ghế đếm lại |
| C34 | Bà trùm chợ | Mỗi ô bán được ở chợ, ngân hàng trả 20 | **Mở phiên chợ**: ai có đất lẻ phải bán 1 ô cho chợ theo giá niêm yết, người kế tiếp chọn ô nào; rồi mọi người lần lượt mua |
| C35 | Dân độ xe | Xe lăn (vòng 1: 1 xúc xắc, trả nửa tiền thuê) → xe máy (vòng 5: 2) → xe hơi (vòng 10: 3, bỏ con thấp nhất) → xe đua (vòng 15: 3) | **Về số**: lượt này đi bằng xe đời cũ hơn |

**Công trình** (giá mỗi cấp; tiền thuê điện, nước tính theo tổng xúc xắc)

| Cấp | Phú thợ điện | Thủy Tinh | Giá | Tiền thuê, bàn 40 ô | Bàn 48 và 56 ô |
| --- | --- | --- | --- | --- | --- |
| 1 | Hạ áp | Giếng khoan | 60 | ×10 | ×8 |
| 2 | Trung áp | Trạm bơm | 80 | ×18 | ×13 |
| 3 | Cao áp | Nhà máy nước | 100 | ×28 | ×19 |
| 4 | Siêu cao áp | Thủy cung | 120 | ×40 | ×26 |

| Cấp | Thuyền trưởng | Giá | Cộng vào tiền thuê | Bàn 7–8 người | Chơi đội |
| --- | --- | --- | --- | --- | --- |
| 1 | Bến đậu | 80 | +30 | +20 | +40 |
| 2 | Kho hàng | 120 | +70 | +50 | +90 |
| 3 | Sào huyệt | 160 | +130 | +100 | +160 |

**Quy tắc và làm rõ:**

- **Công trình** theo luật của nhà: chỉ xây và bán trong lượt của mình, bán lại được nửa giá, ô đang có công trình thì không thế chấp, không giao dịch được. Không lấy nhà từ kho ngân hàng.
- **Nội tại ẩn của Phú thợ điện và Thủy Tinh**: hai người cùng đội (hoặc một người chơi cả hai ở Song nhân vật) thì tiền thuê Điện lực và Nước sạch của họ nhân đôi. Bình thường trong game chỉ ghi "Nội tại ẩn: ???". Khi hai nhân vật đã về cùng một phe thì nội tại tên là **Điện nước hợp bích** hiện ra cho cả bàn: ở màn chọn, lúc bắt đầu ván, trong mục Đang hiệu lực, trên ô điện nước và ở bảng nhân vật.
- **Ép mua lại**: trong lượt của mình, khi không còn gì đang chờ. Chủ cũ không từ chối được. Ô có công trình thì chủ cũ được trả thêm nửa giá công trình; ô đang thế chấp thì ngân hàng thu tiền chuộc trước.
- **Tăng ca**: ở ô dừng giữa chừng chỉ được mua đất trống (hoặc đấu giá) và nhận Quỹ ở Văn Miếu. Không trả tiền thuê, không nộp thuế, không rút thẻ, không bị vào Bãi giữ xe. Sau đó tung lượt chính như thường.
- **Nâng đỡ**: bấm trước, kỹ năng chờ sẵn. Đối thủ sắp trả tiền thuê cho người khác bị chuyển sang ô đắt nhất của mình mà vẫn rẻ hơn ô đó, rồi trả cho mình thay vì cho chủ cũ. Chỉ còn hai phe thì không có "người khác" nữa: khi đó đối thủ dừng ở một ô của mình bị chuyển lên ô đắt hơn kế tiếp của mình.
- **Đưa đón** chỉ chạy khi sân bay thuộc phe của Tiếp viên và không thế chấp. Không nhận lương trên đường bay. Ô sát bên đã có nhà thì không đưa đón, để chủ ô vẫn thu được tiền. Ô sát bên: bàn 40 ô là Hồ Tây và ô Hanoi Event; bàn 48 ô là ô 40 và 42; bàn 56 ô là ô 29 và 31.
- **Điện mặt trời**: ô của đối thủ thì trích từ tiền thuê họ thu; ô của phe mình thì ngân hàng trả thêm phần đó. Mỗi ô một tấm.
- **Dâng nước** và **Mở concert** hết hạn khi người dùng bắt đầu lượt (concert: lượt kế; ngập: sau đủ số lượt). Bàn cờ hiện dấu 🌊, 🎤, ☀️ trên ô.
- **Dẫn tour, Tự thú, Ra khơi, Tăng ca** dùng trước khi tung và không dùng được khi đang ở Bãi giữ xe. Bắt giữ, Lắp điện mặt trời, Dâng nước, Nâng đỡ, Mở concert dùng lúc nào cũng được trong lượt của mình.

## 7. Online multiplayer & kỹ thuật

Kiến trúc server-authoritative: React client chỉ gửi hành động và hiển thị; Colyseus server giữ trạng thái, chạy luật, tung xúc xắc, xáo bài.

### 7.1 Cấu hình phòng

| Tham số | Giá trị | Mặc định |
| --- | --- | --- |
| characters | bật / tắt | bật |
| dual (Song nhân vật) | bật / tắt, chỉ có tác dụng ở bàn tối đa 3 người | tắt |
| landRush (Sốt đất) | bật / tắt | bật |
| scholarshipFund (Quỹ khuyến học) | bật / tắt | bật |
| buildingLimit | bật / tắt | bật |
| maxPlayers | 2–8 | 8 |
| allowSpectators | bật / tắt | bật |
| Vào phòng | Mã phòng 6 ký tự hoặc link mời (trang itch.io, xem `docs/deploy-itch.md`) | — |
| Người chơi máy | Chủ phòng thêm / bỏ ở phòng chờ; **Chơi với máy** ở trang chủ mở phòng có sẵn 3 máy | 0 |

### 7.2 Đồng hồ và kết nối

| Tình huống | Giới hạn | Hết giờ thì |
| --- | --- | --- |
| Tung xúc xắc | 15 giây | Tự tung |
| Quyết định mua | 20 giây | Từ chối → đấu giá |
| Cả lượt | 90 giây | Tự kết thúc lượt |
| Đấu giá | 10 giây, đặt lại 5 giây mỗi lần trả giá; 1,5 giây khi không còn ai khác trả giá | Chốt người trả cao nhất |
| Đề nghị giao dịch | 30 giây | Tự hủy |
| Thanh lý khi thiếu tiền | 60 giây | Hệ thống tự bán nhà rồi thế chấp từ nhóm rẻ nhất |
| Chọn nhân vật | 10 phút mỗi người | Gán ngẫu nhiên |
| Mất kết nối giữa ván | 60 giây | Bot chơi thay, người chơi quay lại được bất cứ lúc nào |
| Mất kết nối ở phòng chờ | 10 phút | Mất ghế (vào lại phòng được nếu ván chưa bắt đầu) |
| Chủ phòng mất kết nối ở phòng chờ | 20 giây | Người khác điều khiển phòng, chủ phòng quay lại thì nhận lại |
| Vừa để hết giờ mà chưa chạm gì | 5 giây | Tự kết thúc lượt, cả bàn không phải chờ đủ 90 giây |
| Treo máy | 2 lượt liên tiếp không có dấu hiệu nào | Bot chơi thay đến khi người chơi bấm bất cứ gì |
| Mở Giao dịch | Dừng đồng hồ của mình, tối đa 5 phút mỗi quyết định | Đồng hồ chạy tiếp |
| Một người chơi với toàn máy | Không tính giờ (trừ đấu giá) | — |
| Trang đang mở là bản cũ (nhân vật, thẻ hoặc giao thức khác máy chủ) | Ngay khi vào phòng | Không cho vào, báo tải lại trang |

### 7.3 Thành phần hệ thống

1. **Client (React + Vite hoặc Next.js)**: màn hình mục 8, nhận state từ server, gửi action. Không chứa luật.
2. **Game server (Colyseus, TypeScript)**: mỗi phòng một `GameRoom`; state gồm players, board ownership, decks, activeEffects, fund, turn, phase, log.
3. **Rules engine (thuần TypeScript, không phụ thuộc mạng)**: hàm `applyAction(state, action) → state` và các hook nhân vật/thẻ (`onPassGo`, `onLand`, `onPayRent`, `onDrawCard`, `onTurnStart`, `onBankrupt`). Dùng chung cho server, bot và mô phỏng.
4. **Dữ liệu JSON** (mục 9): board, properties, cards, characters, config. Engine đọc, không hard-code.
5. **RNG có seed** trên server, ghi seed vào log để phát lại ván khi debug.

**Danh sách action từ client:** `roll`, `buy`, `declineBuy`, `bid`, `build`, `sellBuilding`, `mortgage`, `unmortgage`, `proposeTrade`, `respondTrade`, `payJailFine`, `useJailCard`, `useSkill`, `chooseCard` (Nghện Tarot), `adjustStep` (Tài xế Grab), `endTurn`, `pass` (thôi trả giá ô đang đấu), `forceBuy` (ép mua lại ô của nghề mình), `chat`, `emote`.

### 7.4 Bot và cân bằng

- Bot cơ bản: luôn mua nếu còn ≥ 200 sau khi mua; xây đến 3 nhà khi đủ nhóm, dư tiền (còn ≥ 1.000 sau khi xây) thì xây tiếp lên khách sạn; đấu giá đến tối đa giá in, mỗi lần nâng khoảng 10% giá ô (`economy.auction.botStepRate`); từ chối giao dịch trừ khi giúp hoàn thành nhóm, và luôn từ chối đề nghị không còn thực hiện được; được xây sớm thì xây; chuộc ô sắp hết hạn trước, và mua đất thế chấp của đối thủ khi ô đó cùng nhóm đang giữ và còn ≥ 300.
- Bot cũng là người chơi máy ở phòng chờ, có tên riêng và luôn sẵn sàng. Người thật vào phòng đã đầy thì lấy ghế của một máy. Mọi người thật phá sản thì ván kết thúc.
- Máy đi cùng nhịp với màn hình: chờ xúc xắc, quân cờ và thẻ diễn xong (`config.animation`) rồi mới đi nước kế. Có đề nghị giao dịch gửi cho máy thì máy trả lời trước khi chơi tiếp.
- Công cụ mô phỏng CLI: chạy N ván bot vs bot, xuất tỉ lệ thắng theo nhân vật, độ dài ván, tần suất dừng từng ô, lợi nhuận theo nhóm màu. Mục tiêu: 10.000 ván mỗi lần chạy.

## 8. Giao diện, đồ họa, âm thanh

Phong cách Đông Hồ hiện đại: nét khắc gỗ, nền giấy dó, màu đất, vẽ cả địa danh cổ lẫn đồ vật hiện đại (tòa tháp, xe Grab, điện thoại livestream).

### 8.1 Màn hình

| ID | Màn hình | Nội dung |
| --- | --- | --- |
| S1 | Trang chủ | Tạo phòng, Chơi với máy, vào bằng mã, hướng dẫn chơi. Lần đầu tới: tranh tứ bình bốn nhân vật dễ chơi và một nút vào ván ngay |
| S2 | Phòng chờ | Người chơi và máy, gửi lời mời, cấu hình phòng, sẵn sàng, chat |
| S3 | Chọn nhân vật | Lưới nhân vật, mỗi người một dòng tóm tắt; bấm vào để đọc đủ rồi chọn; đếm ngược, thứ tự chọn |
| S4 | Bàn cờ | 40 ô, quân = avatar nhân vật; giữa bàn: Quỹ khuyến học, thẻ và kỹ năng ⏳ đang hiệu lực (màn hình nhỏ: nằm dưới khung quyết định), xúc xắc; bên cạnh: bảng người chơi, nhật ký, chat |
| S5 | Chi tiết ô | Giá, bảng thuê, chủ, số nhà, trạng thái thế chấp. Ô không mua được (góc, thuế, thẻ): nói chuyện gì xảy ra khi dừng, theo đúng con số của người xem |
| S6 | Cửa sổ quyết định | Mua và đấu giá (kèm tiền thuê sẽ thu, ai đang giữ các ô cùng nhóm; đấu giá có nút Không trả giá), rút thẻ (hoạt ảnh lật), Bãi giữ xe, dùng kỹ năng |
| S7 | Giao dịch | Hai cột đất + tiền, gửi / chấp nhận / từ chối / trả giá |
| S8 | Quản lý tài sản | Xây, bán, thế chấp, chuộc theo nhóm màu |
| S9 | Kết thúc ván | Xếp hạng, thống kê (ô sinh lời nhất, tổng thuê đã trả), chơi lại |

Bố cục: desktop trước (bàn cờ vuông bên trái, panel bên phải); mobile web: bàn cờ phóng to/thu nhỏ, panel thành ngăn kéo dưới; tiền của mọi người, 3 dòng nhật ký mới nhất và nút trả lời nhanh luôn hiện dưới bàn cờ; khi cần bấm mà nút nằm dưới mép màn hình thì trang tự cuộn vừa đủ, bấm xong cuộn về. Tới lượt, có đề nghị giao dịch hoặc có chat thì báo tiếng và rung (rung chỉ có trên Android).

### 8.2 Bảng màu

| Vai trò | Màu | Hex |
| --- | --- | --- |
| Nền giấy dó | Kem điệp | #F3E9D2 |
| Nét khắc, chữ | Đen than | #2B2522 |
| Nhấn chính | Đỏ son | #B8312F |
| Nhấn phụ | Vàng nghệ | #E3A72F |
| Nhóm Nâu | Nâu đất | #8A5A3B |
| Nhóm Xanh nhạt | Xanh tro | #8FB3C9 |
| Nhóm Hồng | Hồng điệp | #E7A6A1 |
| Nhóm Cam | Cam gạch | #D9822B |
| Nhóm Đỏ | Đỏ son | #B8312F |
| Nhóm Vàng | Vàng nghệ | #E3A72F |
| Nhóm Xanh lá | Xanh lá cây chàm | #5F7F3A |
| Nhóm Xanh đậm | Xanh chàm | #2E4A7D |

### 8.3 Chữ, minh họa, âm thanh

- Font nội dung: Be Vietnam Pro. Font tiêu đề: một font có chân hỗ trợ đủ dấu tiếng Việt, nét gợi thư pháp (chọn khi làm UI).
- Minh họa: mỗi BĐS một tranh nhỏ kiểu Đông Hồ; mỗi nhân vật một chân dung + avatar tròn làm quân cờ; mặt sau thẻ theo bộ (Cơ hội: đỏ son, Cộng đồng: vàng nghệ, Event: xanh chàm với họa tiết trống đồng). Nhà = nhà ống mái ngói; khách sạn = tòa cao tầng.
- Âm thanh: xúc xắc trong bát (tung), còi CSGT (vào Bãi giữ xe), chuông xe đạp (qua Hoàng thành), "ting ting" chuyển khoản (mua đất), trống hội (Hanoi Event), pháo hoa (chiến thắng). Có nút tắt tiếng.

## 9. Phụ lục: dữ liệu và việc còn mở

Toàn bộ số liệu trong tài liệu này đã được xuất thành 5 file JSON gửi kèm. Khi lệch nhau, file JSON là nguồn dữ liệu cho code; tài liệu này là nguồn cho ý đồ thiết kế.

| File | Nội dung |
| --- | --- |
| board.json | 40 ô, 8 nhóm màu (tên, màu), 22 BĐS, 4 giao thông, 2 tiện ích |
| economy.json | Tiền khởi đầu, lương, thuế, phạt, thế chấp, bảng thuê giao thông/tiện ích, đấu giá |
| cards.json | 38 Cơ hội, 32 Cộng đồng, 100 Hanoi Event, mỗi thẻ có `effect.type` có cấu trúc, thẻ nhân vật có `needsCharacter` |
| characters.json | 35 nhân vật với passives, drawbacks, skill dạng dữ liệu, số riêng theo cỡ bàn (`byTableSize`) và cách chơi (`byMode`) |
| config.json | Cấu hình phòng, đồng hồ, Quỹ khuyến học |

**Lộ trình gợi ý cho Claude Code:**

1. Rules engine thuần TypeScript + unit test cho từng loại `effect.type`.
2. Công cụ mô phỏng bot, chạy cân bằng nhân vật trước khi làm giao diện.
3. Colyseus server: phòng, đồng hồ, mất kết nối, bot thay thế.
4. React client: S4 Bàn cờ trước, rồi S6, S7, S8, sau cùng S1–S3, S9.
5. Đồ họa Đông Hồ và âm thanh.

**Việc còn mở:**

- [ ] Chọn font tiêu đề có chân hỗ trợ tiếng Việt
- [ ] Chỉnh số liệu nhân vật theo kết quả mô phỏng
- [x] Có chế độ chơi với bot: **Chơi với máy** ở trang chủ, và thêm máy ở phòng chờ
- [ ] Quyết định có tài khoản người dùng/bảng xếp hạng hay chỉ chơi theo phòng
- [ ] Nếu phát hành công khai: rà lại tên thương hiệu (Monopoly, Vinhomes, Grab…) và các nhân vật gợi nhớ người hoặc hãng có thật (Thiếu gia Vin, Tài xế Grab, J79)
