# Đặc Tả UI/UX: Phân Hệ Quản Lý Hóa Đơn Dịch Vụ (Web Admin)

**Dự án:** JobFlash (`lechung2k5/JobFlash`)
**Vị trí trên Sidebar:** Đặt ngay bên dưới mục **Quản lý Tài khoản** trong menu điều hướng chính của Web Admin.
**Phong cách giao diện:** Đồng bộ tuyệt đối với hệ thống bảng quản trị hiện tại của JobFlash (nền dark glass dịu mắt, viền mảnh bán trong suốt, badge trạng thái bo tròn và nút hành động pill tím mờ `👁 Xem chi tiết`).

---

## 1. Thanh Tìm Kiếm & Bộ Lọc Nhanh (Phía Trên Bảng)

Đặt trong một thanh công cụ ngang (`display: flex`, `justify-content: space-between`, `gap: 12px`) ngay phía trên bảng dữ liệu:

### 1.1. Ô Tìm Kiếm Chính (`Search Input`)
* **Kích thước:** Rộng khoảng `380px – 440px`, bo góc `12px`, nền kính tối mờ (`rgba(15, 23, 42, 0.6)`), viền mảnh `1px solid rgba(148, 163, 184, 0.2)`.
* **Placeholder:** *"Tìm theo mã hóa đơn (#33EDE888...), dịch vụ, SĐT khách hoặc thợ..."*
* **Phạm vi tìm kiếm tức thì:**
  * Mã hóa đơn đầy đủ hoặc mã rút gọn (VD: `33EDE888-C093-4794-90BB-7500799604A3` hoặc `#33EDE888`).
  * Tên hoặc số điện thoại **Khách đặt việc** (VD: `Lê Hoài Phước Mãi`, `0912 345 678`).
  * Tên hoặc số điện thoại **Thợ nhận việc** (VD: `Nguyễn Trần Dân Quân`, `0988888888`).
  * Tên công việc / nhóm dịch vụ.

### 1.2. Cụm Bộ Lọc Gọn (Tối đa 3 Dropdown)
1. **Trạng thái hóa đơn:** `Tất cả trạng thái` | `Đã hoàn thành` | `Đang thực hiện` | `Đang quét thợ` | `Đã hủy`.
2. **Nhóm dịch vụ:** `Tất cả nhóm ngành` *(Bốc vác & Việc nặng, Vệ sinh, Vận chuyển, Sửa chữa, Phục vụ, Chăm sóc, Chuyên môn, Khác)*.
3. **Phương thức thanh toán:** `Tất cả thanh toán` | `Tiền mặt` | `Ví JobFlash` | `Thẻ / Ví liên kết`.

---

## 2. Bảng Danh Sách Hóa Đơn Dịch Vụ (6 Cột Cốt Lõi)

Chắt lọc các trường thông tin quan trọng nhất từ thẻ dữ liệu đơn hàng để hiển thị thoáng, dễ quét bằng mắt trên một hàng:

| Cột hiển thị | Dữ liệu hiển thị & Định dạng | Ví dụ trực quan |
| :--- | :--- | :--- |
| **1. MÃ HÓA ĐƠN & DỊCH VỤ** | • **Dòng trên:** Mã đơn rút gọn màu xanh dương nhạt (`#60A5FA`, font monospace) kèm nút copy nhanh mã UUID đầy đủ.<br>• **Dòng dưới:** Tên công việc in đậm trắng + Tag nhóm ngành nhỏ màu xám nhạt. | `#33EDE888...` 📋<br>**Bốc xếp & Việc nặng**<br>`[Bốc vác & Việc nặng]` |
| **2. KHÁCH ĐẶT & THỢ NHẬN VIỆC** | • **Dòng trên:** `Khách:` Tên khách in đậm + SĐT.<br>• **Dòng dưới:** `Thợ:` Tên thợ nhận việc + SĐT *(nếu đơn có nhiều nhân sự, hiển thị tên thợ chính kèm pill `+2 thợ`)*. | `Khách:` **Lê Hoài Phước Mãi** (`0912 345 678`)<br>`Thợ:` **Nguyễn Trần Dân Quân** (`0988888888`) |
| **3. THỜI GIAN THỰC HIỆN** | • **Dòng trên:** Khung giờ ca làm việc.<br>• **Dòng dưới:** Ngày/tháng/năm thực hiện. | `15:00 - 17:00`<br>`28/11/2026` |
| **4. TỔNG THANH TOÁN** | • **Dòng trên:** Tổng giá trị hóa đơn in đậm trắng (`font-weight: 700`).<br>• **Dòng dưới:** Badge phương thức thanh toán viền mảnh (`TIỀN MẶT` / `VÍ JOBFLASH`). | **90.000 đ**<br>`[TIỀN MẶT]` |
| **5. TRẠNG THÁI** | Pill trạng thái bo tròn đồng bộ hệ thống:<br>• **`● Đã hoàn thành`**: Nền xanh lá mờ, chữ `#34D399`.<br>• **`● Đang thực hiện`**: Nền xanh dương/cam mờ.<br>• **`● Đã hủy`**: Nền đỏ mờ, chữ `#F87171`. | `● Đã hoàn thành` |
| **6. THAO TÁC** | Nút pill tím mờ đồng bộ y hệt cột Thao tác bên Quản lý Tài khoản. | **`👁 Xem chi tiết`** |

---

## 3. Drawer / Modal "Xem Chi Tiết Hóa Đơn Dịch Vụ"

Khi Admin nhấn vào nút **`👁 Xem chi tiết`** trên một hóa đơn bất kỳ, mở bảng trượt bên phải (**Slide-over Drawer** rộng `580px – 640px`, nền kính tối đồng bộ) hiển thị đầy đủ toàn bộ thông tin hóa đơn:

### 3.1. Khối 1: Định Danh & Lịch Sử Trạng Thái Hóa Đơn
* **Mã hóa đơn đầy đủ:** `#33EDE888-C093-4794-90BB-7500799604A3` (kèm nút sao chép).
* **Trạng thái hiện tại:** Pill **`● Đã hoàn thành`** nổi bật ở góc phải.
* **Mốc thời gian xử lý (Timeline gọn):** Thời điểm tạo đơn $\rightarrow$ Thời điểm thợ nhận việc $\rightarrow$ Thời điểm check-in tại địa điểm $\rightarrow$ Thời điểm nghiệm thu & hoàn thành.

### 3.2. Khối 2: Thông Tin Công Việc & Địa Điểm Thực Hiện
* **Nhóm dịch vụ:** `Bốc vác & Việc nặng`
* **Tên công việc:** `Bốc xếp & Việc nặng`
* **Khung giờ làm việc:** `15:00 - 17:00, 28/11/2026`
* **Địa điểm thực hiện:** `Xã Thạnh Mỹ Tây, Tỉnh An Giang` (kèm nút nhỏ xem tọa độ định vị trên Goong Maps).
* **Mô tả / Ghi chú công việc:** Nội dung ghi chú chi tiết khách hàng đã nhập trên Form đặt dịch vụ (nếu có).

### 3.3. Khối 3: Thông Tin Các Bên Tham Gia
* **Người thuê (Khách đặt việc):**
  * Họ tên: **Lê Hoài Phước Mãi**
  * Số điện thoại: `0912 345 678`
  * Link mở nhanh hồ sơ tài khoản khách hàng.
* **Nhân sự thực hiện (Thợ nhận việc):**
  * Danh sách toàn bộ thợ tham gia đơn (1 hoặc nhiều nhân sự):
  * Họ tên: **Nguyễn Trần Dân Quân** — SĐT: `0988888888`
  * Trạng thái điểm danh (`Đã có mặt` / `Hoàn thành`) và đánh giá sao của khách cho ca làm.

### 3.4. Khối 4: Chi Tiết Tài Chính & Đối Soát Thanh Toán
Hiển thị bảng kê minh bạch từng khoản mục của hóa đơn:
* **Thù lao ca làm / Giá gốc dịch vụ:** `90.000 đ`
* **Chi phí vật tư phát sinh (nếu có):** `0 đ` *(hiển thị số tiền nếu đơn kỹ thuật/sửa chữa có thỏa thuận mua thêm vật tư)*
* **Ưu đãi / Mã giảm giá áp dụng:** `0 đ` *(hiển thị mã voucher như `FLASH20K` nếu đơn có dùng khuyến mãi)*
* **Tổng tiền khách thanh toán:** **`90.000 đ`**
* **Phương thức & Trạng thái giao dịch:** **`TIỀN MẶT`** *(hoặc hiển thị trạng thái `Đã tạm giữ` / `Đã giải ngân` / `Đã hoàn tiền` nếu đơn thanh toán qua **Ví JobFlash**)*
* **Thù lao thực nhận của thợ:** **`90.000 đ`** *(Hiển thị nổi bật màu xanh ngọc `#34D399` khớp với trường `Thù lao ca làm` trên hệ thống)*.
* **Nút hành động bổ sung (theo ngữ cảnh):**
  * Nếu hóa đơn đang ở trạng thái **`Đang thực hiện`** hoặc **`Đang quét thợ`**, hiển thị thêm nút cảnh báo đỏ **`Hủy hóa đơn`** ở chân Drawer để Admin xử lý khẩn cấp và đối soát hoàn tiền khi cần.