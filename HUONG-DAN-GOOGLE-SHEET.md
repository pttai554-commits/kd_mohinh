# Hướng dẫn nối App với Google Sheet

Sheet: https://docs.google.com/spreadsheets/d/1-ydy6XpKqlyhJojJN73k-lgsyzZgWP1ihfTdHRvhH00/edit?gid=0#gid=0

## Quy trình hằng ngày
1. Bán hàng trong app (mục Bán hàng): nhập giờ khách vào, bấm "Khách ra" để chốt giờ,
   và chọn **Hình thức thanh toán** — Tiền mặt, hoặc Chuyển khoản (khách quét mã VietQR ở thẻ thanh toán).
2. Cuối buổi (sau 11:00): vào mục Báo cáo, chọn đúng **năm** → **Xuất CSV Bán hàng (năm chọn)**.
   File CSV có cột `Hình thức thanh toán` để Sheet tách doanh thu tiền mặt / chuyển khoản.
3. Mở Sheet → tab **Bán hàng ngày** → File → Import → Upload file CSV → Append.
4. Các tab Doanh thu / Bảng lương trong Sheet tự cập nhật bằng công thức
   (định dạng vi_VN, dấu `;` ngăn cách đối số).
5. Định kỳ vào mục **Dữ liệu các năm** trong app để sao lưu JSON từng năm — file này là bản dự phòng
   khi đổi máy / xóa trình duyệt, khôi phục bằng cách chọn lại file trong cùng mục.

## Các tab trong Sheet
Tổng quan · Bán hàng ngày · Doanh thu · Nhân viên · Sản phẩm & Giá ·
Chi phí & Lợi nhuận · Chấm công · Lịch ca làm · Bảng lương · Nhập lợn

## Công thức lương (đã áp dụng cả trong app và Sheet)
```
Lương thực nhận = Ngày công thực tế × 200.000
                + Phụ cấp + Thưởng
                − (Phút đi muộn × 5.000)
                − Tiền ứng
```
