# Đặc Tả UI/UX & Luồng Nghiệp Vụ: Quản Lý Đóng / Mở Tài Khoản & Thông Báo Khi Đăng Nhập

**Dự án:** JobFlash (`lechung2k5/JobFlash`)
**Phạm vi đồng bộ:**

1. **Web Admin (`web-admin/`):** Thiết kế nút hành động độc lập **Khóa / Mở khóa** ngay trên cột `THAO TÁC` của bảng quản lý tài khoản hiện tại (tông nền dark glass đồng bộ với nút `Xem chi tiết`), kèm Modal xác nhận chọn thời hạn & lý do.
2. **Mobile App (`mobile-app/`):** Màn hình Đăng nhập kiểm tra trạng thái tài khoản tức thì và bật **Popup thông báo khóa tài khoản** ngay khi người dùng bấm nút **Đăng nhập** (hoặc tự động đăng xuất về màn hình Đăng nhập nếu bị khóa ngang khi đang sử dụng).

---

## 1. Thiết Kế Nút Đóng / Mở Tài Khoản Trên Bảng Quản Lý Tài Khoản (Web Admin)

Dựa trên cấu trúc bảng hiện tại của hệ thống với 7 cột:
`TÀI KHOẢN & ĐỊNH DANH` | `SĐT ĐĂNG NHẬP APP` | `VAI TRÒ` | `ĐƠN HÀNG` | `ĐÁNH GIÁ` | `TRẠNG THÁI` | `THAO TÁC`

### 1.1. Bố Trí Nút Độc Lập Tại Cột `THAO TÁC`

Trong cột `THAO TÁC` của từng dòng tài khoản, bố trí **2 nút pill độc lập** nằm ngang cạnh nhau (`display: flex`, `gap: 8px`, chiều cao đồng bộ ~`34px–36px`, bo góc `9999px` hoặc `12px` khớp với nút `Xem chi tiết` hiện tại):

1. **Nút 1 — Nút Đóng / Mở Tài Khoản (Đặt bên trái, đứng độc lập):**
   * **Khi tài khoản đang bình thường (`ACTIVE` — đang hiển thị `● Đang hoạt động` hoặc `● Ngoại tuyến`):**
     * Hiển thị nút pill **`Khóa`** (hoặc **`Khóa TK`**) kèm icon ổ khóa đóng (`🔒`).
     * **Màu sắc (Dark Glass):** Nền đỏ mờ `rgba(239, 68, 68, 0.14)`, viền mảnh `1px solid rgba(248, 113, 113, 0.35)`, chữ và icon màu đỏ sáng `#F87171` (hover chuyển nền `rgba(239, 68, 68, 0.24)`).
   * **Khi tài khoản đang bị khóa (`LOCKED`):**
     * Nút pill đổi thành **`Mở khóa`** kèm icon ổ khóa mở (`🔓`).
     * **Màu sắc (Dark Glass):** Nền xanh lá mờ `rgba(16, 185, 129, 0.14)`, viền mảnh `1px solid rgba(52, 211, 153, 0.35)`, chữ và icon màu xanh ngọc `#34D399` (hover chuyển nền `rgba(16, 185, 129, 0.24)`).

2. **Nút 2 — Nút Xem Chi Tiết (Giữ nguyên bên phải):**
   * Giữ nguyên nút pill tím mờ **`👁 Xem chi tiết`** hiện tại để mở giao diện xem lịch sử & trạng thái đơn hàng theo từng vai trò (`THỢ JOBFLASH` / `NGƯỜI THUÊ`).

### 1.2. Đồng Bộ Hiển Thị Tại Cột `TRẠNG THÁI` & Cột `TÀI KHOẢN & ĐỊNH DANH`

* **Tại cột `TRẠNG THÁI`:**
  * Bình thường: Giữ nguyên pill `● Đang hoạt động` (xanh lá) hoặc `● Ngoại tuyến` (xám).
  * Khi bị Admin khóa: Chuyển ngay sang pill **`● Đã khóa`** (nền đỏ mờ `rgba(239, 68, 68, 0.15)`, viền `rgba(248, 113, 113, 0.35)`, chữ `#F87171`) để phân biệt rõ ràng với trạng thái `Ngoại tuyến`.
* **Tối ưu độ rộng hàng bảng:**
  * Chuỗi ID định danh (UUID) bên dưới họ tên ở cột `TÀI KHOẢN & ĐỊNH DANH` có thể rút gọn hoặc áp dụng `truncate` để giữ độ thoáng cho cụm 2 nút ở cột `THAO TÁC` không bị xuống dòng.

### 1.3. Modal Xác Nhận Khóa & Mở Khóa Tài Khoản (Dark Glass Modal)

* **Khi bấm nút `Khóa`:**
  1. **Thông tin đối chiếu:** Hiển thị `Họ tên`, `SĐT đăng nhập App`, `Vai trò` (`THỢ JOBFLASH` / `NGƯỜI THUÊ`) và `Số dư Ví JobFlash` hiện tại.
  2. **Chọn thời hạn khóa:** Các mốc chọn nhanh gồm `Tạm khóa 24 giờ`, `Tạm khóa 7 ngày`, `Tạm khóa 30 ngày`, hoặc **`Khóa vĩnh viễn`**.
  3. **Chọn lý do khóa (Dropdown chuẩn + ô nhập tùy chỉnh):**
     * *Đối với Người thuê (`NGƯỜI THUÊ`):* Đặt đơn ảo / hủy đơn liên tục sau khi thợ đã di chuyển tới điểm hẹn; Ngôn ngữ/hành vi thiếu chuẩn mực; Gian lận khuyến mãi/voucher; Không thanh toán chi phí đã nghiệm thu (đơn tiền mặt).
     * *Đối với Thợ (`THỢ JOBFLASH`):* Nhận việc nhưng không đến điểm hẹn / tự ý bỏ ngang công việc; Thu thêm phụ phí / tiền vật tư sai quy định; Hồ sơ CCCD / tay nghề không hợp lệ; Điểm đánh giá thấp kèm nhiều khiếu nại.
     * *Tùy chọn khác:* Ô nhập nội dung tùy chỉnh (tối đa 200 ký tự).
  4. **Cảnh báo đơn đang chạy (nếu có):** Nhắc nhở nếu tài khoản đang có đơn ở trạng thái `Đang quét`, `Đang di chuyển` hoặc `Đang làm` để Admin xử lý hủy đơn / hoàn tiền tạm giữ trên Ví.
  5. **Nút xác nhận:** `Hủy bỏ` | **`Xác nhận khóa`** (Nền đỏ `#EF4444`, chữ trắng).

* **Khi bấm nút `Mở khóa`:**
  * Mở hộp thoại xác nhận ngắn gọn hiển thị lại **Lý do đã khóa trước đó** và thời điểm khóa để Admin đối chiếu.
  * Bấm **`Xác nhận mở khóa`** (Nền xanh lá `#10B981`, chữ trắng) $\rightarrow$ Chuyển trạng thái tài khoản về `ACTIVE`, mở lại quyền đăng nhập và đặt/nhận đơn trên Mobile App.

---

## 2. Giao Diện & Văn Bản Thông Báo Khóa Tài Khoản Khi Đăng Nhập (Mobile App)

### 2.1. Luồng Xử Lý Ngay Khi Bấm Nút "Đăng Nhập"

1. Tại màn hình **Đăng nhập** trên App (`SĐT + Mật khẩu` hoặc `OTP`), người dùng nhập thông tin và bấm nút **`Đăng nhập`**.
2. Backend kiểm tra trạng thái tài khoản:
   * Nếu trạng thái là `LOCKED`, **từ chối cấp phiên truy cập**, giữ nguyên người dùng ở màn hình Đăng nhập (không chuyển vào Trang chủ).
   * Bật ngay **Popup cảnh báo khóa tài khoản** đè lên màn hình Đăng nhập với đầy đủ lý do, thời hạn và số dư Ví bảo lưu.
3. *Trường hợp đang dùng App thì bị Admin khóa ngang:* Hệ thống tự động đăng xuất phiên hiện tại về màn hình Đăng nhập và hiển thị ngay Popup này.

### 2.2. Bố Cục Popup Thông Báo Khóa Tài Khoản

Thiết kế đồng bộ phong cách thẻ bo góc của **JobFlash** (nền trắng `#FFFFFF`, bo góc `20px`, viền mảnh, dễ đọc):

* **Biểu tượng & Tiêu đề:**
  * Icon ổ khóa màu đỏ (`#EF4444`) nằm trong vòng tròn nền đỏ nhạt (`#FEE2E2`).
  * **Tiêu đề chính:** **`Đăng nhập không thành công`**
  * **Dòng cảnh báo đỏ:** **`Tài khoản của bạn hiện đang bị khóa`**

* **Khối thông tin chi tiết (Card xám nhạt `#F8FAFC`, viền mảnh `#E2E8F0`):**
  * **Tài khoản:** `09xx xxx xxx` *(Vai trò: Người thuê / Thợ)*
  * **Lý do khóa:** `[Hiển thị chính xác lý do Admin đã chọn trên Web Admin]`
  * **Thời hạn áp dụng:** `[Tạm khóa đến HH:mm DD/MM/YYYY]` *(hoặc `Khóa vĩnh viễn`)*
  * **Số dư Ví JobFlash:** `XXX.XXX đ` *(Được bảo lưu an toàn trên hệ thống)*

* **Văn bản hướng dẫn bên dưới khối chi tiết:**
  > *"Tài khoản của bạn tạm thời không thể sử dụng tính năng đặt dịch vụ hoặc nhận việc trên JobFlash. Vui lòng liên hệ bộ phận hỗ trợ nếu bạn cần khiếu nại hoặc đối soát rút số dư Ví còn lại."*

* **Cụm 2 nút hành động (CTA):**
  * **Nút chính (Nền xanh dương `#2563EB`, chữ trắng):** **`Liên hệ hỗ trợ`** *(Mở kênh tổng đài / form gửi khiếu nại trực tiếp mà không yêu cầu đăng nhập)*.
  * **Nút phụ (Nền trắng, viền xám mảnh):** **`Đã hiểu`** *(Đóng popup để người dùng quay lại màn hình Đăng nhập hoặc chuyển sang tài khoản khác)*.

---

## 3. Chuẩn Đồng Bộ API Giữa Web Admin & Mobile App

* **Cập nhật trạng thái từ Web Admin:**
  * `POST /api/admin/users/:id/lock` — Payload: `{ durationType, lockedUntil, reason }` $\rightarrow$ Cập nhật `status = "LOCKED"`, lưu lịch sử khóa và bắn sự kiện Socket buộc đăng xuất nếu user đang online.
  * `POST /api/admin/users/:id/unlock` — Cập nhật `status = "ACTIVE"`, xóa cờ khóa và khôi phục quyền truy cập.

* **Phản hồi khi Đăng nhập trên Mobile App:**
  * `POST /api/auth/login` — Khi tài khoản có `status === "LOCKED"`, trả về HTTP `403 Forbidden` kèm dữ liệu chuẩn:
    ```json
    {
      "code": "ACCOUNT_LOCKED",
      "phone": "0988888888",
      "role": "WORKER",
      "reason": "Nhận việc nhưng không đến điểm hẹn, tự ý bỏ ngang công việc",
      "lockedUntil": "2026-12-05T14:30:00+07:00",
      "isPermanent": false,
      "walletBalance": 250000
    }
    ```
  * Mobile App nhận mã lỗi `ACCOUNT_LOCKED` và render trực tiếp toàn bộ thông tin trên lên Popup ngay tại màn hình Đăng nhập.