# Đưa game lên itch.io

itch.io chứa phần hiển thị (client) và cho chơi ngay trong trình duyệt, kể cả trên Android và iOS. Server game vẫn chạy trên Render; người chơi từ itch.io và từ link Render vào chung phòng được.

## Tạo file tải lên

```bash
npx -y pnpm@9.15.0 --filter @hanoi-monopoly/client run build:itch
```

Kết quả: `packages/client/hanoi-monopoly-itch.zip` (có `index.html` ở gốc, đúng yêu cầu của itch.io).

Bản build này khác bản thường ở ba điểm, cấu hình trong `packages/client/.env.itch`:

- đường dẫn file là tương đối, vì itch.io phục vụ game từ tên miền riêng trong một khung nhúng;
- `VITE_SERVER_URL` — địa chỉ server game;
- `VITE_PUBLIC_SERVER` và `VITE_PUBLIC_URL` — phòng ở server nào thì link mời trỏ tới trang itch.io nào.

Đổi server hoặc đổi địa chỉ trang itch.io thì sửa ở đó rồi build lại và tải zip mới lên. Bản chạy trên Render cũng dùng link itch.io: hai dòng cuối phải giống hệt trong `packages/client/.env.production`.

## Link mời

Bấm **Sao chép lời mời** (hoặc **Gửi lời mời** trên điện thoại) sẽ có một dòng gồm link `https://anh-duc-vu.itch.io/co-ty-phu-hn?room=MÃ` và mã phòng.

itch.io chạy game trong một khung nhúng và không chuyển phần `?room=` vào trong. Game đọc mã từ địa chỉ của trang bao ngoài mà trình duyệt cho khung biết (`document.referrer`):

| Trình duyệt | Người bạn bấm link thì |
| --- | --- |
| Chrome, Edge, Cốc Cốc, trình duyệt Android | Mã phòng điền sẵn, chỉ cần nhập tên và bấm Vào phòng |
| Firefox; Safari và iPhone nhiều khả năng cũng vậy (chưa thử trên máy thật) | Mã phòng không sang được: nhập tay 6 ký tự có trong lời mời |

Ảnh và mô tả hiện trong Zalo, Messenger khi gửi link là ảnh bìa và mô tả ngắn của trang itch.io, sửa ở trang quản lý của itch.io.

## Tạo trang trên itch.io

1. Đăng ký tài khoản tại itch.io (miễn phí), vào **Dashboard → Create new project**.
2. **Kind of project**: chọn **HTML**.
3. **Uploads**: tải `hanoi-monopoly-itch.zip` lên, tick **This file will be played in the browser**.
4. **Embed options**:
   - kích thước khung: 1280 × 720 là điểm bắt đầu hợp lý;
   - bật **Fullscreen button**;
   - bật **Mobile friendly**, hướng màn hình để tự do.
5. **Pricing**: chọn **No payments** nếu muốn miễn phí hoàn toàn.
6. Điền tên, mô tả, ảnh bìa, ảnh chụp. Không dùng chữ "Monopoly" (nhãn hiệu của Hasbro).
7. Lưu ở chế độ **Draft**, bấm **View page** để chơi thử, rồi mới đổi sang **Public**.

## Cần thử trên trang itch.io trước khi công khai

- Tạo phòng trên máy tính, vào phòng đó từ điện thoại bằng mã phòng.
- Nút **Sao chép lời mời** và **Gửi lời mời**: trong khung nhúng trình duyệt có thể chặn sao chép; code đã có cách dự phòng nhưng cần thử thật.
- Bấm link mời trên điện thoại Android và iPhone: Android điền sẵn mã phòng, iPhone thì nhập tay.
- Rung khi tới lượt: chỉ có trên Android, sau khi người chơi đã chạm vào màn hình một lần (iPhone không cho trang web rung máy).
- Tải lại trang giữa ván: có lấy lại được chỗ ngồi không (Safari hạn chế lưu trữ trong khung nhúng).
- Bố cục khi cầm điện thoại dọc và khi bấm toàn màn hình.

## Lưu ý về server

Server tự giữ mình không ngủ (xem `docs/deploy-render.md`). Khi Render khởi động lại server thì phải chờ một lát: game gọi server ngay khi mở trang chủ; ai bấm **Tạo phòng** quá sớm sẽ thấy lời giải thích và có thể bấm thôi chờ (khoảng 1 phút).

Mỗi lần đổi luật hoặc số liệu: đẩy code cho Render cập nhật **trước**, rồi mới tải gói itch.io mới lên. Làm ngược lại thì bản mới trên itch.io nói chuyện với server cũ.

Khi danh sách nhân vật hoặc thẻ thay đổi, server **từ chối trang của bản cũ** và báo tải lại trang (bản cũ không biết vẽ nhân vật, thẻ mới). Trong lúc itch.io còn giữ zip cũ thì không ai vào phòng từ itch.io được, tải lại trang cũng vậy. Ngược lại, tải zip mới lên **trước** khi Render chạy bản mới thì trang báo máy chủ chưa cập nhật. Nên tải zip mới lên ngay khi Render cập nhật xong, vào giờ vắng người.
