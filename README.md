# Mô Hình Kinh Doanh Thịt Lợn — Source Code

Quầy thịt lợn tươi bán tại **nhà + chợ**, quy mô nhỏ 4 nhân viên.

## Mô hình thực tế
- Giờ làm: **02:00 – 11:00**, làm full ngày, không ngày nghỉ cố định
- Lương: **200.000đ / ngày / người**, tính theo ngày công thực tế
- Phạt đi muộn: **5.000đ / phút** (giờ vào chuẩn 02:00)
- Nhập: **3–4 con lợn/ngày**, lợn hơi ~60.000đ/kg, tỉ lệ ra thịt ~70%
- Sản lượng tham chiếu: ~230 kg thịt/ngày (tùy cân hơi thực tế)

## Phân công — mỗi người 1 việc
| Nhân viên | Việc phụ trách |
|---|---|
| Hùng | Quản lý + lấy hàng / mổ thịt |
| Đức | Pha lóc thịt |
| Lan | Bán tại chợ |
| Mai | Bán tại nhà + giao hàng |

## Cách chạy
1. Giải nén file ZIP
2. Mở `index.html` bằng trình duyệt (Chrome/Edge/Firefox) — không cần cài server
3. Muốn chạy bằng server: `npx serve .` hoặc mở bằng VS Code Live Server

Dữ liệu lưu ở `localStorage` của trình duyệt, cập nhật realtime ngay khi nhập.

## Đồng bộ tự động lên Google Sheet — MỚI (2026-12-08)
Bản cũ KHÔNG có tính năng này: chỉ lưu local + xuất CSV tay, nên bán xong
Sheet không tự đổi. Bản này thêm đồng bộ tự động qua Google Apps Script:
bán 1 đơn là đơn đó + tổng doanh thu ngày đó tự lên Sheet (tab Bán hàng
ngày + Doanh thu), mất mạng thì xếp hàng chờ, có mạng tự gửi nốt.
Dựng cầu nối 1 lần theo `HUONG-DAN-DONG-BO-TU-DONG.md`
(code cầu nối ở `apps-script/Code.gs`, logic app ở `js/sync.js`).
Chưa nối thì nút **Xuất CSV** cũ vẫn dùng được như trước.
Thẻ trạng thái đồng bộ nằm ở tab Tổng quan trong app.

Sửa kèm: ngày tính theo giờ địa phương thay vì giờ UTC — bản cũ ghi đơn
buổi sáng (02:00–11:00 giờ VN) lùi sang ngày hôm trước.

## Thanh toán — Tiền mặt / Chuyển khoản VietQR
- Mỗi đơn bán có trường **Hình thức thanh toán**: `Tiền mặt` hoặc `Chuyển khoản`.
- Mã VietQR của chủ quầy nằm ở file `assets/ma-vietqr.png` (đúng file ảnh chủ quầy gửi, không vẽ lại):
  **PHUNG TAN TAI · Số tài khoản 0251009927007 · Ngân hàng TMCP Bảo Việt (BAOVIET Bank)**.
- Thẻ QR cho khách hiển thị ở **Tổng quan** và tab **Thanh toán QR**; có nút **In thẻ QR** để in dán tại quầy / sạp chợ.
- Trong form **Ghi đơn**, chọn `Chuyển khoản` là ô QR tự hiện kèm đúng số tiền của đơn để khách quét và tự chuyển khoản.
- Tổng quan và Báo cáo tách riêng doanh thu **Tiền mặt** và **Chuyển khoản** theo ngày / năm.

## Cơ sở dữ liệu các năm — dùng xuyên suốt
- Toàn bộ dữ liệu nằm trong 1 kho `localStorage` tên `thitlon_db_v2`; dữ liệu bản cũ `thitlon_db_v1` được tự chuyển sang, đơn cũ chưa có hình thức thanh toán mặc định là `Tiền mặt`.
- Mỗi bản ghi có ngày (`YYYY-MM-DD`) nên app lọc được theo từng năm: mục **Báo cáo** có ô chọn năm (xem tháng / quý / năm, tiền mặt — chuyển khoản của đúng năm đó), mục **Dữ liệu các năm** có bảng tổng hợp từng năm.
- Sang năm mới không cần làm gì: app tự nhận năm mới, dữ liệu năm cũ vẫn giữ nguyên.
- **Sao lưu / khôi phục:** ở mục Dữ liệu các năm — xuất JSON theo từng năm hoặc toàn bộ, và chọn file JSON để gộp khôi phục (không xóa dữ liệu hiện tại). Nên sao lưu định kỳ vì dữ liệu chỉ nằm trên trình duyệt/máy đang dùng.

## Google Sheet đi kèm
Sheet đã lập (10 tab: Tổng quan, Bán hàng ngày, Doanh thu, Nhân viên,
Sản phẩm & Giá, Chi phí & Lợi nhuận, Chấm công, Lịch ca làm, Bảng lương, Nhập lợn):
https://docs.google.com/spreadsheets/d/1-ydy6XpKqlyhJojJN73k-lgsyzZgWP1ihfTdHRvhH00/edit?gid=0#gid=0

> App này giữ sổ realtime riêng và xuất CSV để import vào Sheet.
> App không ghi thẳng vào Sheet vì Sheet cần đăng nhập tài khoản Google của bạn.

Xem thêm: `HUONG-DAN-GOOGLE-SHEET.md`

## Cấu trúc source
```
index.html            Giao diện chính (responsive PC + mobile)
css/style.css         Toàn bộ style, breakpoint mobile
assets/ma-vietqr.png  Mã VietQR của chủ quầy (BAOVIET Bank) — file ảnh gốc được nhúng
js/data.js            Dữ liệu mẫu + thông tin thanh toán: nhân viên, sản phẩm, đơn bán, nhập lợn
js/utils.js           Format tiền/ngày giờ, tính doanh thu, lọc theo năm, sao lưu, xuất CSV
js/app.js             Logic chính: dashboard, bán hàng + QR, chấm công, lương, báo cáo theo năm
data/mau-du-lieu.json Dữ liệu mẫu dạng JSON (để import / tham khảo)
```
