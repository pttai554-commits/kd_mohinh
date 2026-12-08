# Đồng bộ tự động lên Google Sheet — hướng dẫn dựng 1 lần (~10 phút)

## Vì sao bản cũ không tự lên Sheet được?

Bản cũ chỉ lưu dữ liệu trong trình duyệt (`localStorage`) và chỉ có nút
**Xuất CSV rồi import tay vào Sheet**. Trong app không hề có đoạn code nào
ghi lên Sheet, nên bán hàng xong Sheet không tự đổi là đúng — không phải
bạn bấm thiếu nút nào.

File HTML tĩnh không thể tự ghi vào Google Sheet (cần đăng nhập tài khoản
Google của bạn). Cách làm đúng, miễn phí: dựng một **cầu nối Google Apps
Script** chạy ngay trong Sheet của bạn. App gửi đơn tới cầu nối, cầu nối
ghi dòng vào Sheet. Làm 1 lần, dùng mãi.

## Tính năng sau khi nối xong

- Bán 1 đơn → app tự gửi ngay đơn đó vào tab **Bán hàng ngày**, đồng thời
  cập nhật tổng ngày đó trong tab **Doanh thu** (số đơn, kg, doanh thu,
  tiền mặt / chuyển khoản, tại nhà / tại chợ).
- Nhập lợn → tự vào tab **Nhập lợn**. Chấm công → tự vào tab **Chấm công**.
- Mất mạng / đóng trình duyệt: đơn xếp hàng chờ trong app, mở app lại
  (hoặc có mạng lại) là tự gửi nốt, không mất đơn.
- Gửi trùng không bị nhân đôi: mỗi đơn có Mã đơn riêng, Apps Script bỏ qua
  đơn đã có trong Sheet; tổng ngày thì ghi đè theo ngày, không tạo dòng mới.
- Trong app, tab **Tổng quan** có thẻ "Đồng bộ Google Sheet tự động" hiện
  trạng thái, số mục đang chờ, lần đồng bộ gần nhất. Bảng "Đơn hôm nay" có
  thêm cột **Sheet**: ✓ Đã lên Sheet / ⏳ Chờ gửi.
- Nếu chưa nối, nút **Xuất CSV** cũ vẫn dùng được như trước.

## Lưu ý quan trọng

- **App phải đang mở** (trên máy / điện thoại dùng bán hàng) thì đơn mới
  gửi lên được. Đóng app cả ngày thì tối mở app lại, nó tự gửi nốt các đơn
  trong ngày — Sheet vẫn đủ, chỉ không phải "từng giây" lúc app đóng.
- Muốn Sheet cập nhật cả khi không ai mở app thì phải có máy chủ chạy
  24/7 — mô hình này không làm vậy, vì dữ liệu gốc chỉ nằm trong trình
  duyệt của bạn.
- Đơn đã **xóa trong app** không tự xóa dòng tương ứng trong Sheet (tránh
  xóa nhầm). Xóa dòng đó trực tiếp trong Sheet nếu cần.

## Bước 1 — Dán code cầu nối vào Sheet (5 phút)

1. Mở Sheet:
   https://docs.google.com/spreadsheets/d/1-ydy6XpKqlyhJojJN73k-lgsyzZgWP1ihfTdHRvhH00/edit?gid=0#gid=0
2. Menu **Extensions → Apps Script** (Tiện ích mở rộng → Apps Script).
3. Xóa hết code mẫu trong file `Code.gs` mặc định, dán toàn bộ nội dung
   file **`apps-script/Code.gs`** trong ZIP này vào, bấm **Save** (💾).
4. Kiểm tra tên 4 tab trong Sheet phải đúng: **Bán hàng ngày, Doanh thu,
   Nhập lợn, Chấm công**. Thiếu tab nào, Apps Script sẽ tự tạo tab đó
   (kèm dòng tiêu đề) khi có dữ liệu đầu tiên.

## Bước 2 — Deploy thành Web App (3 phút)

1. Trong Apps Script, bấm **Deploy → New deployment**.
2. Bấm biểu tượng bánh răng ⚙️ cạnh "Select type" → chọn **Web app**.
3. Điền:
   - **Description:** `Thit lon sync` (tùy ý)
   - **Execute as:** `Me` (chính bạn)
   - **Who has access:** **`Anyone`** (Bất kỳ ai) — bắt buộc, nếu không
     app ở trình duyệt sẽ không gọi được.
4. Bấm **Deploy** → cấp quyền tài khoản Google khi được hỏi (chọn tài
   khoản → Advanced → Go to … → Allow).
5. Copy **Web app URL** — dạng
   `https://script.google.com/macros/s/AKfy.../exec`
   (phải kết thúc bằng `/exec`, không phải `/dev`).

> Sau này nếu sửa `Code.gs`, phải Deploy lại: **Deploy → Manage
> deployments → ✏️ Edit → Version: New version → Deploy**, rồi URL vẫn
> giữ nguyên.

## Bước 3 — Dán URL vào app (1 phút)

1. Giải nén ZIP mới, mở `index.html` (khuyên dùng Chrome; nếu trình duyệt
   chặn, chạy `npx serve .` trong thư mục rồi mở `http://localhost:3000`).
2. Tab **Tổng quan** → thẻ "🔄 Đồng bộ Google Sheet tự động" → dán URL
   ở Bước 2 vào ô **URL Web App** → bấm **💾 Lưu URL**.
3. Bấm **🔗 Kiểm tra kết nối** — báo "Kết nối OK" là xong.
4. Bấm **📅 Gửi lại đơn hôm nay** để đẩy các đơn cũ trong ngày lên Sheet,
   rồi mở tab **Bán hàng ngày** và **Doanh thu** trong Sheet kiểm tra.

## Kiểm tra hằng ngày

- Sáng bán đơn đầu tiên: xem tab **Bán hàng ngày** trong Sheet có dòng
  mới không, tab **Doanh thu** có dòng của ngày hôm đó không.
- Thẻ đồng bộ trong app hiện "Đã đồng bộ lên Sheet" + "Đang chờ gửi: 0".
- Nếu hiện lỗi: kiểm tra URL còn đúng không, Deploy còn là **Anyone**
  không, mạng có ổn không, rồi bấm **⬆️ Đồng bộ ngay**.

## Nếu trình duyệt báo "Đã gửi (chưa xác nhận phản hồi)"

Một số trình duyệt chặn đọc phản hồi từ Apps Script dù dữ liệu đã tới
nơi. Khi đó app vẫn xóa đơn khỏi hàng chờ và ghi chú như trên. Cách chắc
chắn nhất: mở Sheet kiểm tra có dòng mới không. Nếu không có, bấm
**Đồng bộ ngay** để gửi lại (không sợ trùng, Apps Script tự bỏ qua đơn
đã có).

## Dữ liệu cũ trong app có mất không?

Không. Bản fix giữ nguyên toàn bộ dữ liệu `localStorage` cũ
(`thitlon_db_v2`), chỉ thêm đồng bộ và sửa lỗi ngày (xem dưới). Trước khi
đổi file, nên vào app cũ → mục **Dữ liệu các năm** → **Sao lưu JSON
(toàn bộ các năm)** để dự phòng.

## Lỗi ngày đã sửa kèm trong bản này

Bản cũ tính ngày bằng giờ UTC (`toISOString()`), nên đơn bán buổi sáng
giờ Việt Nam (02:00–11:00) bị ghi lùi sang ngày hôm trước — doanh thu
"hôm nay" và ngày đồng bộ lên Sheet đều sai. Bản này tính ngày theo giờ
địa phương của máy (`js/utils.js`, `fmtDateLocal`), cả biểu đồ 14 ngày
và khoảng tháng/quý cũng sửa theo.
