# Cổng Quản Trị Hệ Thống JobFlash (Web Admin Portal - Frosted Glassmorphism Edition)

Ứng dụng Web Quản trị độc lập được xây dựng trên nền tảng **React 18 + Vite + TypeScript + Tailwind CSS + Recharts**, sở hữu phong cách thiết kế **Frosted Glassmorphism Blur (Kính mờ khí sắc cao cấp)** đồng bộ 100% tài nguyên hình ảnh, danh mục ngành nghề, mã voucher, banner và dữ liệu tài khoản từ **Mobile App (`mobile-app`)**.

---

## 🔐 Tài Khoản Quản Trị Viên (Admin Credentials)

Hệ thống đã được cấu hình cấp sẵn quyền Quản trị cao nhất (`ROLE_ADMIN`):

| Thuộc tính | Giá trị đăng nhập |
| :--- | :--- |
| **Tài khoản (Username)** | `admin` |
| **Mật khẩu (Password)** | `admin123` |
| **Quyền hạn (Role)** | `ROLE_ADMIN` (Toàn quyền quản trị) |
| **Giao diện đăng nhập** | Có nút **"Tự động điền"** nhanh tiện lợi cho thao tác test |

---

## 💎 Phong Cách Thiết Kế Frosted Glassmorphism Blur

* **Nền không gian chiều sâu:** Sử dụng các đốm sáng dạ quang chuyển sắc (`blur-[140px]`, `bg-blue-600/15`, `bg-indigo-600/15`, `bg-purple-600/15`) tạo cảm giác chiều sâu hiện đại.
* **Tấm kính mờ tương tác (Frosted Glass Panels):** `backdrop-blur-2xl`, `bg-slate-900/40`, viền sáng tinh tế `border-white/10`, đổ bóng mềm mại `shadow-[0_8px_32px_0_rgba(0,0,0,0.37)]`.
* **Sidebar & TopHeader:** Nổi trên nền kính mờ (`backdrop-blur-2xl bg-slate-950/40`), Live Clock thời gian thực giờ Việt Nam kèm chỉ báo socket realtime.
* **Drawer & Modal:** Slide-over Drawer `960px` cùng Modal Hủy đơn khẩn cấp với lớp nền làm mờ sâu `backdrop-blur-3xl`, viền sáng kim cương `border-white/15`.

---

## 🔄 Dữ Liệu Đồng Bộ Khớp 100% Với Mobile App

### 1. Banner Giới Thiệu Dịch Vụ (Carousel Banner Khám Phá)
Đồng bộ từ thư mục `assets/banner-introduce/`:
* **#1 - Thợ nhanh JobFlash:** `Có mặt ngay trong 30 - 60 phút • Tìm nhân sự phục vụ hỏa tốc` (`banner-1.png`)
* **#2 - Bảo hiểm FlashCare:** `Thợ xác minh NFC - Đổi thợ trong 15p nếu không hài lòng` (`banner-2.png`)
* **#3 - Đa dạng ngành nghề:** `8 nhóm dịch vụ phục vụ mọi nhu cầu gia đình và công việc` (`banner-3.png`)
* **#4 - Kết nối tức thì:** `Đăng việc 30 giây - Hàng ngàn thợ sẵn sàng nhận việc` (`banner-4.png`)

### 2. Ưu Đãi & Khuyến Mãi (Bottom-Sheet Chi Tiết Ưu Đãi)
Đồng bộ từ thư mục `assets/banner-khuyenmai/`:
* `FLASH20K`: **Ưu đãi người thuê mới** - Giảm 20.000đ cho yêu cầu đầu tiên (`ng-thue-moi.png`)
* `BANMOI50K`: **Giới thiệu bạn bè** - Tặng voucher 50.000đ khi mời người thân (`gioi-thieu.png`)
* `GIAM10`: **Quà chào bạn mới** - Giảm 10% tối đa 50.000đ cho đơn từ 150.000đ (`ng-moi.png`)
* `VIP50K`: **Tích điểm thợ ruột** - Hoàn tiền 50.000đ khi hoàn tất từ 3 ca trong tháng (`lam-du.png`)
* `TAIAPP`: **Đặc quyền ứng dụng** - Nhận trọn bộ mã giảm giá dịch vụ sửa chữa và dọn nhà (`tai-app.png`)

### 3. Danh Mục Ngành Nghề Chuẩn App (8 Nhóm)
Đồng bộ từ `assets/icon-cate/`:
1. **Vận chuyển** (`van-chuyen.png`) - 28%
2. **Sửa chữa & Cứu hộ** (`sua-chua.png`) - 26%
3. **Vệ sinh dọn dẹp** (`ve-sinh-don-dep.png`) - 18%
4. **Bốc vác & Việc nặng** (`viec-nang.png`) - 12%
5. **Phục vụ sự kiện** (`phuc-vu.png`) - 8%
6. **Chăm sóc** (`cham-soc.png`) - 5%
7. **Chuyên môn** (`chuyen-mon.png`) - 2%
8. **Việc khác** (`khac.png`) - 1%

### 4. Tài Khoản Thợ & Khách Thuê Khớp Với App
* **Thợ (Workers):**
  * `Lê Chung` (0912 345 678, Trưởng nhóm đơn sự kiện White Palace, 5.0★)
  * `Trần Nam` (0987 654 321, 4.9★, đội bốc vác & sự kiện)
  * `Hoàng Huy` (0901 234 567, 5.0★, setup sự kiện)
  * `Thợ Demo Web` (0988888888, 4.95★, tài khoản thợ thử nghiệm hệ thống)
  * `Nguyễn Thị Mai` (0945678901, 4.92★, vệ sinh dọn dẹp cao cấp)
  * `Phạm Văn Tuấn` (0966554433, tài khoản vi phạm bị khóa)
* **Khách thuê (Customers):**
  * `Nguyễn Văn An` (0912345678, Khách đặt đơn #JF-2048 tại White Palace)
  * `Trần Minh Anh` (0912345679, Khách đặt đơn #JF-1982 tại Vinhomes Central Park)
  * `Vũ Thu Trang` (0934112233, Khách đặt đơn #JF-1854 tại Đa Kao, Q.1)
  * `Lê Hoàng Long` (0988776655, Khách đặt đơn #JF-20261127-01 tại Phú Nhuận)

### 5. Đơn Hàng Hoạt Động (Orders)
* `#JF-2048`: Đơn đang chạy trực tiếp trên App tại White Palace (3 thợ: Lê Chung, Trần Nam, Hoàng Huy - giá trị 1.050.000đ - Ví JobFlash tạm giữ - **Có hỗ trợ nút Hủy đơn khẩn cấp `Admin Force Cancel`**).
* `#JF-20261127-02`: Đơn vận chuyển hàng sang Điểm B (Trần Nam - 600.000đ - Đang di chuyển).
* `#JF-20261127-01`: Đơn hỏa tốc sửa bồn cầu nghẹt (250.000đ - Đang quét radar).
* `#JF-1982` & `#JF-1854`: Lịch sử đơn hoàn tất nghiệm thu từ App.

---

## 🚀 Hướng Dẫn Khởi Chạy

```bash
cd web-admin
npm install
npm run dev
```

Mở trình duyệt: `http://localhost:5173`
Đăng nhập: `admin` / `admin123`
