# Map field liên thông CSDL Dược Quốc gia

Tài liệu này viết **trước** code của Plan 10. Lý do: map sai thì sửa code là phần nhỏ; dữ liệu đã gửi lên hệ thống quốc gia thì **không có API nào xoá hay sửa** (v1.1 không có endpoint PUT/DELETE/huỷ cho 3 loại phiếu — xem mục 4).

## 1. Nguồn và cách trích dẫn

| Ký hiệu | Tài liệu | File trích xuất |
|---|---|---|
| **v1.1** | Phụ lục 1 kèm Quyết định thay thế QĐ 522/QĐ-TTYQG, "Tài liệu kỹ thuật đặc tả API" **phiên bản 1.1** (ký 17/07/2026) | `plans/reports/raw-qd522-api-spec-v1.1-text.txt` |
| **v1.0** | QĐ 522/QĐ-TTYQG ngày 18/12/2025, phiên bản **1.0** | `plans/reports/raw-qd522-api-spec-v1.0-text.txt` |

**"tr.N" = số trang theo dấu `=== TRANG N ===` trong file trích xuất**, không phải số in ở chân trang PDF gốc. Với v1.1, hai số thường trùng nhau nhưng chưa đối chiếu bằng mắt với PDF.

**Mọi tên field bên dưới (cột "Field DQG") chép nguyên văn từ v1.1.** Dòng nào không có nguồn trong spec được đánh dấu **[GIẢ ĐỊNH #n]** và trỏ tới mục 11. Hệ thống ta dùng v1.1 làm chuẩn: v1.1 thay thế v1.0 (v1.1 tr.2, Điều 3) và là bản có hiệu lực.

## 2. Spec có đủ thông tin không

**Đủ** cho: danh sách endpoint, payload 3 loại chứng từ (nhập/xuất/kiểm kho), enum trạng thái, enum `reason`, kiểu date/datetime, auth, định dạng lỗi.

**Thiếu** (đã đối chiếu từng chỗ, không tìm thấy trong cả hai file):
- Idempotency / chống trùng — không có header, không có khoá, không nói `reference_number` có duy nhất không.
- Thời hạn phải gửi sau khi phát sinh giao dịch.
- Đơn vị nhỏ nhất của DQG và cách quy đổi (v1.1 **đã bỏ** `conversion_rate_to_base`, `is_basic_unit` — v1.1 tr.3).
- Định dạng thật của `id` thuốc/đơn vị (chỉ ghi "string", `drug_id` tối đa 20 ký tự).
- Nội dung thật của `messages` khi `rejected` (chỉ ghi `array[string]`, v1.1 tr.28).
- Hạn mức rate limit (chỉ có mã HTTP 429), thời hạn `expires_in` (chỉ có kiểu integer).
- Thời gian xử lý bất đồng bộ (accepted → completed mất bao lâu).
- API nào để huỷ/sửa phiếu đã gửi — giao diện web có "Huỷ phiếu" và "Xóa phiếu" (v1.1 tr.92, 94, 96) nhưng **không có endpoint tương ứng** trong danh sách API (v1.1 tr.7-8).

## 3. Môi trường, xác thực, giới hạn

| Mục | Giá trị | Nguồn |
|---|---|---|
| Kiểu API | RESTful, HTTPS, JSON UTF-8 | v1.1 tr.6 |
| Phiên bản | `v2`, **bắt buộc từ 01/01/2026** | v1.1 tr.6 |
| Base URL production | `https://api.csdlduoc.com.vn/v2` | v1.1 tr.6 |
| Base URL sandbox | `https://api-sandbox.csdlduoc.com.vn/v2` | v1.1 tr.6 |
| Xin sandbox | ĐT 19008255 nhánh 2, `nhic.hotro@moh.gov.vn`, hoặc công văn về Trung tâm Thông tin Y tế Quốc gia (ngõ 135 Núi Trúc, Giảng Võ, Hà Nội) | v1.1 tr.6-7 |
| TLS | TLS 1.3 bắt buộc cho mọi call | v1.1 tr.5-6 |
| Xác thực | OAuth2 + Bearer token | v1.1 tr.6 |
| Login | `POST /auth/login`, `Content-Type: application/x-www-form-urlencoded`, body `username` (string, 200), `password` (string, 200) | v1.1 tr.8 |
| Mật khẩu | **Base64** của mật khẩu gốc (ví dụ `123456a@` → `MTIzNDU2YUA=`). Base64 là mã hoá hình thức, **không phải bảo mật** — bảo mật dựa vào TLS | v1.1 tr.8 |
| Response login | `access_token` (JWT), `token_type` (`Bearer`), `expires_in` (integer, giây) | v1.1 tr.9 |
| Tên đăng nhập | Mã số thuế của cơ sở (được cấp khi duyệt tài khoản); mỗi đơn vị 1 tài khoản | v1.1 tr.44, 85 |
| Lỗi HTTP | 400, 401, 403, 404, 429, 500. Body lỗi: `error` (mã), `error_description` | v1.1 tr.9, 40-41 |
| Phân trang master | query `page` (mặc định 1), `page_size` (mặc định 20, **tối đa 50**); response `page`, `total`, `data` | v1.1 tr.9-10 |
| Mục đích | "không dành cho ứng dụng người dùng cuối" → adapter phải nằm ở backend | v1.1 tr.5 |

Hệ quả cho frontend: **không bao giờ gọi `csdlduoc.com.vn`**. Credential (mã số thuế + mật khẩu) và token chỉ ở backend. Frontend chỉ gọi `/api/integrations/dqg/*`.

## 4. Endpoint

| Việc | Method + đường dẫn (theo phần mô tả chi tiết) | Nguồn |
|---|---|---|
| Đăng nhập | `POST /auth/login` | v1.1 tr.8 |
| Danh mục đơn vị tính | `GET /master/units` → `id`, `name` | v1.1 tr.9-10 |
| Danh sách thuốc | `GET /master/drugs` (lọc `last_update_from`, `last_update_to`, kiểu date) | v1.1 tr.17-20 |
| Chi tiết thuốc | `GET /master/drugs/{drug_id}` | v1.1 tr.20-22 |
| Tạo phiếu nhập | `POST /transactions/stock-in` | v1.1 tr.22-25 |
| Chi tiết phiếu nhập | `GET /transactions/stock-in/{transaction_id}` | v1.1 tr.25-27 |
| Trạng thái phiếu nhập | `GET /transactions/stock-in/{transaction_id}/status` | v1.1 tr.27-28 |
| Tạo phiếu xuất | `POST /transactions/stock-out` | v1.1 tr.28-31 |
| Chi tiết phiếu xuất | `GET /transactions/stock-out/{transaction_id}` | v1.1 tr.31-34 |
| Trạng thái phiếu xuất | `GET /transactions/stock-out/{transaction_id}/status` | v1.1 tr.34-35 |
| Tạo phiếu kiểm kho | `POST /transactions/stock-taking` | v1.1 tr.35-37 |
| Chi tiết phiếu kiểm kho | `GET /transactions/stock-taking/{transaction_id}` | v1.1 tr.37-39 |
| Trạng thái phiếu kiểm kho | `GET /transactions/stock-taking/{transaction_id}/status` | v1.1 tr.39-40 |

**Không có** API sửa, xoá, huỷ cho phiếu đã tạo (liệt kê đủ ở v1.1 tr.7-8: chỉ có POST tạo và GET xem).

**Bất nhất trong tài liệu** (xem điểm #3):
- Bảng danh sách API v1.1 tr.7 ghi chi tiết và trạng thái phiếu nhập là `/transaction/stock-in/...` (**số ít**), trong khi các phiếu xuất/kiểm kho và cả phần mô tả chi tiết (tr.25, 27) ghi `/transactions/...` (**số nhiều**).
- v1.0 tr.33: mục "Xem chi tiết Phiếu xuất kho" ghi URL là `/transactions/stock-in/{transaction_id}` — lỗi sao chép; v1.1 đã sửa thành `stock-out` (tr.31).
- v1.1 **đã bỏ** nhóm báo cáo xuất nhập tồn (`/inventory-reports/*`) và nhóm hoá đơn bán lẻ (`/invoices`, v1.0 tr.55-60) — v1.1 tr.3: "Xóa mục 5.2.1, 5.5, 5.6". Do đó **bán lẻ chỉ báo được qua phiếu xuất `sale-retail`**, và phiếu xuất không có trường mã đơn thuốc hay thông tin khách.

## 5. Trạng thái giao dịch

Nguyên văn v1.1 tr.41 (mục 6.2), giống v1.0 tr.61:

| Giá trị | Mô tả trong spec |
|---|---|
| `accepted` | Dữ liệu đã được hệ thống tiếp nhận để xử lý |
| `processing` | Dữ liệu đang được hệ thống xử lý |
| `completed` | Dữ liệu đã được xử lý xong |
| `error` | Có lỗi xảy ra trong quá trình xử lý dữ liệu (lỗi hệ thống) |
| `rejected` | Hệ thống từ chối xử lý do dữ liệu gửi lên không tuân thủ các ràng buộc, logic yêu cầu |

`not_sent` là trạng thái **nội bộ của ta**, không thuộc spec (chứng từ đã xác nhận nhưng chưa gửi).

Response của API trạng thái (v1.1 tr.28, 34, 40): `transaction_id` (string), `status` (string), `messages` (`array[string]`, "danh sách các thông báo lỗi nếu có"), `submitted_at` (datetime, "thời gian hệ thống tiếp nhận").

Response của API tạo phiếu: phiếu nhập trả `transaction_id` + `status` (tr.25); phiếu kiểm kho trả `transaction_id` + `status` (tr.37); **phiếu xuất chỉ trả `transaction_id`, không có `status`** (tr.31) — điểm #7.

Phân biệt hai tầng lỗi: HTTP 400 "định dạng dữ liệu không hợp lệ" (đồng bộ, ngay khi gọi) khác với trạng thái `rejected` (bất đồng bộ, lúc xử lý) — v1.1 tr.25 và tr.41.

## 6. Enum `reason`

Nhà thuốc là **cơ sở bán lẻ** nên dùng mục dành cho cơ sở bán lẻ.

Phiếu nhập — v1.1 tr.42 (mục 6.4.1.1): `supplier` (nhập từ nhà cung cấp), `return` (nhập trả lại từ khách hàng), `opening-balance` (nhập tồn đầu kỳ), `other` (nhập khác). Cơ sở bán lẻ **không có** `transfer-in`.

Phiếu xuất — v1.1 tr.42 (mục 6.4.2.1): `sale-retail` (xuất bán lẻ), `return` (xuất trả hàng nhà cung cấp), `destroy` (xuất huỷ), `other` (xuất khác). Cơ sở bán lẻ **không có** `transfer-out`, `sale-wholesale`, `recall`.

Phiếu kiểm kho: **không có trường `reason`** (v1.1 tr.35-37).

Plan 10 chỉ dùng `supplier` (nhập) và `sale-retail` (xuất); xuất dùng nội bộ dùng `other` (mục 7.4), xuất hủy dùng `destroy` (mục 7.5). Điều chuyển giữa chi nhánh, trả hàng NCC, nhập đầu kỳ nằm ngoài phạm vi.

## 7. Bảng map 3 loại chứng từ

Quy ước: **"không gửi"** = cố ý bỏ qua (trường tuỳ chọn trong spec). Cột "Nguồn" là trang v1.1.

### 7.1 Phiếu nhập — `stock_in` → `POST /transactions/stock-in` (tr.22-25)

| Field nội bộ | Field DQG | Kiểu / độ dài / bắt buộc | Ghi chú | Nguồn |
|---|---|---|---|---|
| `GoodsReceipt.receiptDate` | `transaction_date` | datetime, **bắt buộc** | Nội bộ chỉ có ngày → ghép `T00:00:00`. **[GIẢ ĐỊNH #15]** | tr.23, 41 |
| (cố định `supplier`) | `reason` | string(20), **bắt buộc** | Mục 6.4.1.1 | tr.23, 42 |
| — | `supplier_id` | string(50) | Không gửi: ta không có mã NCC quốc gia, và spec cho phép bỏ trống. **[GIẢ ĐỊNH #12]** | tr.23, 91 |
| — | `source_store_id`, `source_warehouse_id`, `target_store_id`, `target_warehouse_id` | string(50) | Chỉ dùng khi `reason = transfer-in`; bán lẻ không có `transfer-in` | tr.23 |
| `GoodsReceipt.code` | `reference_number` | string(50), **bắt buộc** | Dùng mã phiếu nội bộ (duy nhất) để đối chiếu trên cổng. **[GIẢ ĐỊNH #16]** | tr.24 |
| — | `practice_license_code` | string(50) | Không gửi: chỉ cần khi dùng tài khoản cơ sở chính đẩy dữ liệu cho chi nhánh. **[GIẢ ĐỊNH #13]** | tr.24 |
| `GoodsReceipt.note` | `note` | string(500) | Cắt 500 ký tự | tr.24 |
| các `GoodsReceiptLine` | `items[]` | array, **bắt buộc** | Mỗi dòng phiếu = 1 phần tử | tr.24 |
| `Drug.nationalDrugId` | `items[].drug_id` | string(20), **bắt buộc** | Chặn gửi nếu chưa ghép (`UNMAPPED_DRUGS`). **[GIẢ ĐỊNH #5, #6]** | tr.24 |
| `DrugUnitConversion.nationalUnitId` (đơn vị của dòng) | `items[].unit_id` | string(20), **bắt buộc** | Chặn gửi nếu chưa ghép | tr.24 |
| `GoodsReceiptLine.qty` | `items[].quantity` | integer, **bắt buộc** | Số lượng theo **đơn vị của dòng**. Không nguyên → chặn gửi (`INVALID_PAYLOAD`) | tr.24 |
| `GoodsReceiptLine.lotNumber` | `items[].batch_no` | string(50), **bắt buộc** | | tr.24 |
| `GoodsReceiptLine.expDate` | `items[].expiry_date` | date, **bắt buộc** | `YYYY-MM-DD` | tr.24, 41 |
| `GoodsReceiptLine.unitCost` | `items[].price` | float, 2 chữ số thập phân | Đơn giá nhập theo đơn vị của dòng | tr.25 |
| `GoodsReceiptLine.mfgDate` | — | — | **Spec không có trường ngày sản xuất** → không gửi | tr.24-25 |
| — | `items[].packaging_specifications`, `items[].gtin` | string(500) / string(50) | Không gửi (tuỳ chọn, ta không có dữ liệu) | tr.24-25 |
| `Drug.manufacturer`, `Drug.countryOfOrigin` | `items[].manufacturer.{id,name,country}` | object tuỳ chọn; `country` là **mã quốc gia** string(5) | Không gửi: nội bộ lưu tên nhà SX và tên nước dạng chữ tự do, không có mã. **[GIẢ ĐỊNH #14]** | tr.24-25 |

### 7.2 Phiếu xuất (bán lẻ) — `stock_out` → `POST /transactions/stock-out` (tr.28-31)

| Field nội bộ | Field DQG | Kiểu / độ dài / bắt buộc | Ghi chú | Nguồn |
|---|---|---|---|---|
| `SalesOrder.soldAt` | `transaction_date` | datetime, **bắt buộc** | Đổi sang giờ Hà Nội (GMT+7) | tr.29, 41 |
| (cố định `sale-retail`) | `reason` | string(20), **bắt buộc** | Mục 6.4.2.1 | tr.29, 42 |
| — | `source_*`, `target_*` | string(50) | Chỉ khi `transfer-out`; bán lẻ không có | tr.29-30 |
| — | `supplier_id` | string(50) | Chỉ khi `reason = return` | tr.30 |
| `SalesOrder.code` | `reference_number` | string(50), **bắt buộc** | **[GIẢ ĐỊNH #16]** | tr.30 |
| — | `practice_license_code` | string(50) | Không gửi. **[GIẢ ĐỊNH #13]** | tr.30 |
| **KHÔNG map** `SalesOrder.note` | `note` | string(500) | **Không gửi.** Ghi chú hoá đơn do người bán gõ tự do, có thể chứa tên/SĐT khách | tr.30 |
| các `SalesOrderAllocation` | `items[]` | array, **bắt buộc** | **Mỗi lô FEFO = 1 phần tử** (vì `batch_no` bắt buộc và 1 dòng bán có thể rút từ nhiều lô) | tr.30 |
| `Drug.nationalDrugId` | `items[].drug_id` | string(20), **bắt buộc** | | tr.30 |
| `DrugUnitConversion.nationalUnitId` | `items[].unit_id` | string(20), **bắt buộc** | Đơn vị của dòng bán nếu số lượng lô chia hết hệ số quy đổi; ngược lại dùng **đơn vị gốc**. **[GIẢ ĐỊNH #4]** | tr.30 |
| `allocation.qtyInBase` ÷ hệ số | `items[].quantity` | integer, **bắt buộc** | | tr.30 |
| `Lot.lotNumber` | `items[].batch_no` | string(**20**), **bắt buộc** | **Độ dài tối đa 20, ngắn hơn phiếu nhập (50).** Dài hơn → chặn (`INVALID_PAYLOAD`), không cắt. **[GIẢ ĐỊNH #11]** | tr.30 |
| `Lot.expDate` | `items[].expiry_date` | date, **bắt buộc** | | tr.31 |
| `SalesOrderLine.unitPrice` | `items[].price` | float, 2 chữ số | "Đơn giá xuất thuốc" — hiểu là **giá bán**. Khi đổi sang đơn vị gốc thì chia hệ số, làm tròn 2 số. **[GIẢ ĐỊNH #24]** | tr.31 |
| — | `items[].packaging_specifications`, `items[].gtin`, `items[].manufacturer.*` | | Không gửi. **[GIẢ ĐỊNH #14]** | tr.30-31 |

**Các field hoá đơn cố ý KHÔNG đưa vào payload** (ràng buộc quyền riêng tư, mục 9):
`customerId` (và mọi tên/SĐT/địa chỉ/mã bệnh nhân suy ra từ nó), `note`, `interactionOverride`, `paymentMethod`, `discount`, `subtotal`/`total`, `createdBy`, `branchId`.

### 7.3 Phiếu kiểm kho — `stock_taking` → `POST /transactions/stock-taking` (tr.35-37)

| Field nội bộ | Field DQG | Kiểu / độ dài / bắt buộc | Ghi chú | Nguồn |
|---|---|---|---|---|
| `StockCount.countDate` | `transaction_date` | datetime, **bắt buộc** | Nội bộ chỉ có ngày → `T00:00:00`. **[GIẢ ĐỊNH #15]** | tr.35, 41 |
| — | `store_id`, `warehouse_id` | string(50) | Không gửi: không có API lấy mã chi nhánh/kho quốc gia. **[GIẢ ĐỊNH #13]** (Response chi tiết gọi là `facility_id`, tr.38 — **[GIẢ ĐỊNH #9]**) | tr.35-36, 38 |
| `StockCount.code` | `reference_number` | string(50), **bắt buộc** | **[GIẢ ĐỊNH #16]** | tr.36 |
| — | `practice_license_code` | string(50) | Không gửi | tr.36 |
| `StockCount.note` | `note` | string(500) | Cắt 500 | tr.36 |
| các `StockCountLine` | `items[]` | array, **bắt buộc** | Mỗi dòng (lô × chi nhánh) = 1 phần tử | tr.36 |
| `Drug.nationalDrugId` | `items[].drug_id` | string(20), **bắt buộc** | | tr.36 |
| `Drug.baseUnitId` → `nationalUnitId` | `items[].unit_id` | string(20), **bắt buộc** | Số đếm nội bộ lưu theo **đơn vị gốc** nên gửi đơn vị gốc. **[GIẢ ĐỊNH #4]** | tr.36 |
| `StockCountLine.countedQty` | `items[].quantity` | integer, **bắt buộc** | Spec có CẢ `quantity` lẫn `actual_quantity` (cùng bắt buộc) mà không phân biệt → đặt `quantity = actual_quantity`. **[GIẢ ĐỊNH #8]** | tr.36 |
| `Lot.lotNumber` | `items[].batch_no` | string(50), **bắt buộc** | | tr.36 |
| `Lot.expDate` | `items[].expiry_date` | date, **bắt buộc** | | tr.36 |
| `StockCountLine.systemQty` | `items[].system_quantity` | int, **bắt buộc** | Tồn hệ thống **chụp lúc tạo phiếu** | tr.37 |
| `StockCountLine.countedQty` | `items[].actual_quantity` | int, **bắt buộc** | Tồn thực tế | tr.37 |
| — | `items[].price`, `items[].gtin`, `items[].packaging_specifications`, `items[].manufacturer.*` | | Không gửi | tr.36-37 |

### 7.4 Phiếu xuất dùng nội bộ — `stock_out` → `POST /transactions/stock-out` (tr.28-31)

| Field nội bộ | Field DQG | Kiểu / độ dài / bắt buộc | Ghi chú | Nguồn |
|---|---|---|---|---|
| `InternalUse.usedAt` | `transaction_date` | datetime, **bắt buộc** | Đổi sang giờ Hà Nội (GMT+7), giữ giờ phút | tr.29, 41 |
| (cố định `other`) | `reason` | string(20), **bắt buộc** | "Xuất khác" — spec không có mã riêng cho dùng nội bộ. **[GIẢ ĐỊNH #31]** | tr.42 |
| `InternalUse.code` | `reference_number` | string(50), **bắt buộc** | Mã XNB… nội bộ. **[GIẢ ĐỊNH #16]** | tr.30 |
| **KHÔNG map** `InternalUse.note` | `note` | string(500) | Không gửi: ghi chú tự do có thể chứa tên người nhận | tr.30 |
| các `InternalUseLine` | `items[]` | array, **bắt buộc** | Mỗi lô = 1 phần tử; bỏ hàng `type = goods` | tr.30 |
| `Drug.baseUnitId` → `nationalUnitId` | `items[].unit_id` | string(20), **bắt buộc** | SL nội bộ theo đơn vị gốc. **[GIẢ ĐỊNH #4]** | tr.30 |
| `InternalUseLine.qty` | `items[].quantity` | integer, **bắt buộc** | | tr.30 |
| `Lot.lotNumber` / `Lot.expDate` | `items[].batch_no` / `expiry_date` | string(20) / date, **bắt buộc** | Giới hạn 20 ký tự như phiếu xuất. **[GIẢ ĐỊNH #11]** | tr.30-31 |
| `InternalUseLine.unitCost` | `items[].price` | float, 2 chữ số | Giá vốn chụp lúc Hoàn thành (không có giá bán). **[GIẢ ĐỊNH #32]** | tr.31 |

Mã chứng từ nội bộ dùng lại `docType = stock_out` (cùng endpoint với hoá đơn bán lẻ; id phiếu `iu-…` khác id hoá đơn nên không trùng bản ghi). Hủy phiếu đã Hoàn thành: chỉ khi giao dịch `not_sent | skipped | rejected` (DQG chưa ghi nhận); giao dịch chuyển `skipped`, không xoá. Đã gửi → người dùng hủy trên cổng DQG (xem #18).

### 7.5 Phiếu xuất hủy — `stock_out` → `POST /transactions/stock-out` (tr.28-31)

| Field nội bộ | Field DQG | Kiểu / độ dài / bắt buộc | Ghi chú | Nguồn |
|---|---|---|---|---|
| `Disposal.disposedAt` | `transaction_date` | datetime, **bắt buộc** | Đổi sang giờ Hà Nội (GMT+7), giữ giờ phút | tr.29, 41 |
| (cố định `destroy`) | `reason` | string(20), **bắt buộc** | "Xuất huỷ" — mục 6.4.2.1 | tr.42 |
| `Disposal.code` | `reference_number` | string(50), **bắt buộc** | Mã XH… nội bộ. **[GIẢ ĐỊNH #16]** | tr.30 |
| **KHÔNG map** `Disposal.note` | `note` | string(500) | Không gửi: ghi chú tự do | tr.30 |
| các `DisposalLine` | `items[]` | array, **bắt buộc** | Mỗi lô = 1 phần tử (kể cả lô đã hết hạn); bỏ hàng `type = goods` | tr.30 |
| `Drug.baseUnitId` → `nationalUnitId` | `items[].unit_id` | string(20), **bắt buộc** | SL nội bộ theo đơn vị gốc. **[GIẢ ĐỊNH #4]** | tr.30 |
| `DisposalLine.qty` | `items[].quantity` | integer, **bắt buộc** | | tr.30 |
| `Lot.lotNumber` / `Lot.expDate` | `items[].batch_no` / `expiry_date` | string(20) / date, **bắt buộc** | Giới hạn 20 ký tự như phiếu xuất. **[GIẢ ĐỊNH #11]** | tr.30-31 |
| `DisposalLine.unitCost` | `items[].price` | float, 2 chữ số | Giá vốn chụp lúc Hoàn thành (như #32) | tr.31 |

Id phiếu `dp-…` không trùng hoá đơn / `iu-…` nên dùng chung `docType = stock_out`. Hủy phiếu đã Hoàn thành: cùng luật mục 7.4.

## 8. Danh mục quốc gia dùng để ghép mã

Danh mục mô phỏng phản chiếu một phần response `GET /master/drugs` (v1.1 tr.17-20) và `GET /master/units` (tr.9-10):

| Trường mô phỏng (`DqgNationalDrug`) | Field DQG | Nguồn |
|---|---|---|
| `nationalDrugId` | `id` — "Mã định danh thuốc" | tr.18 |
| `name` | `name` | tr.18 |
| `registrationNumber` | `registration_number` — số giấy phép lưu hành | tr.18 |
| `activeIngredient` | `active_pharmaceutical_ingredient` (string) | tr.18 |
| `strength` | `strength` | tr.18 |
| `manufacturerName` | `manufacturer.name` | tr.19 |

| Trường mô phỏng (`DqgNationalUnit`) | Field DQG | Nguồn |
|---|---|---|
| `nationalUnitId` | `id` — "Mã đơn vị tính" | tr.10 |
| `name` | `name` | tr.10 |

Trường spec **có nhưng ta chưa phản chiếu** (không cần cho gợi ý ghép mã): `drug_group_id`, `old_registration_number` (v1.1 mới thêm, tr.3), `routes[]`, `prescription_status` (0/1, tr.43), `special_control_type` (0-6, tr.43), `packagings[]` (`unit_id`, `unit_name`, `gtin`), `last_update_time`, `manufacturer.id/country/address`, `approval_date`, `expiry_date`.

Gợi ý: `old_registration_number` là cách thật sự giải thích vì sao số đăng ký của ta lệch số hiện hành — backend thật nên so khớp thêm số cũ. **Chưa làm trong mô phỏng** (plan chỉ định 4 luật so khớp).

Quan trọng: theo spec, đơn vị hợp lệ của **một thuốc** là `packagings[].unit_id` (tr.19), không phải toàn bộ `/master/units`. Bản mô phỏng cho chọn mọi đơn vị quốc gia cho mọi thuốc. **[GIẢ ĐỊNH #27]**

## 9. Ràng buộc quyền riêng tư

1. Payload xuất kho **không chứa dữ liệu cá nhân khách hàng**: không `customerId`, tên, số điện thoại, địa chỉ.
2. Cơ sở: spec v1.1 phiếu xuất không có trường nào cho thông tin khách (tr.29-31). v1.0 từng có `customer_name`, `customer_phone` ở API `/invoices` (v1.0 tr.55-56, 58) — đã bị xoá ở v1.1 (tr.3). Nếu sau này spec thêm lại, **vẫn không gửi** trừ khi có quyết định pháp lý riêng.
3. `note` của hoá đơn cũng không gửi (có thể chứa thông tin khách).
4. Trong code (`enqueueStockOut`), hàm dựng nháp phiếu xuất chỉ lấy **bốn trường** của hoá đơn (id, mã, giờ bán, chi nhánh) và các dòng/lô; kiểu `DqgDraft` không có chỗ cho dữ liệu khách, nên "tiện tay thêm `customerId`" phải sửa kiểu dữ liệu chứ không chỉ gõ thêm một dòng. Comment cảnh báo nằm ngay đầu hàm.
5. `payloadSnapshot` (ảnh chụp payload đã gửi) chứa giá và thuốc kiểm soát → chỉ `manager`/`owner` xem.

## 10. Phần mô phỏng KHÔNG thuộc spec

Những thứ dưới đây do **ta tự đặt** để demo vòng đời, **không** phản ánh hành vi thật của DQG:

- Độ trễ: `< 3s` → `accepted`, `3–9s` → `processing`, `> 9s` → kết thúc. Spec không nêu thời gian xử lý.
- Tỷ lệ kết thúc 90% `completed` / 10% `rejected`, quyết định **tiền định** theo mã giao dịch (không random).
- Nội dung `messages` mẫu (`Thiếu số lô tại dòng 2`, ...). Spec chỉ nói `array[string]`.
- Mã `DQG-00001...`, `DQG-U01...`, `DQG-TX-<timestamp>`: **không phải định dạng thật**.
- Trạng thái `error` không được mô phỏng ra (spec có định nghĩa, nhưng chưa có kịch bản).
- Mode `disabled` / `simulated` / `live` do backend quyết định bằng env; là khái niệm của ta, không thuộc spec.

## 11. Điểm chưa xác minh

Cách kiểm = việc cần làm khi có sandbox (hoặc hỏi Trung tâm Thông tin Y tế Quốc gia). Điểm **in đậm** là điểm ảnh hưởng dữ liệu không rút lại được.

| # | Điểm chưa xác minh | Vì sao quan trọng / đang giả định gì | Cách kiểm |
|---|---|---|---|
| 1 | **Idempotency.** Không có header/khoá chống trùng ở bất kỳ request tạo phiếu nào (tr.22-25, 28-31, 35-37); không nói `reference_number` có duy nhất không | Gửi hai lần có thể thành hai chứng từ không rút lại được. Đang giả định **không** có idempotency → "một chứng từ gửi đúng một lần, nghi ngờ thì tra trạng thái" | Gửi 2 lần cùng `reference_number` trên sandbox, xem trả cùng hay khác `transaction_id`, có `rejected` không |
| 2 | **Thời hạn gửi** sau khi phát sinh giao dịch: spec không nêu | Đang chọn gửi ngay khi xác nhận chứng từ | Hỏi cơ quan quản lý / đối chiếu Nghị định 163/2025 và TT 11/2025 |
| 3 | **Đường dẫn số ít/số nhiều** `/transaction/` (tr.7, phiếu nhập: chi tiết + trạng thái) vs `/transactions/` (tr.25, 27) | Gọi sai = 404 | Thử cả hai trên sandbox, chốt một |
| 4 | **Đơn vị nhỏ nhất và quy đổi.** v1.1 bỏ `conversion_rate_to_base`, `is_basic_unit` (tr.3-4). Ta bán theo Viên/Vỉ/Hộp | Nếu DQG chỉ chấp nhận đơn vị "hộp" mà ta bán 3 viên → số lượng 0,03 hộp không nguyên → không gửi được. Đang giả định gửi theo đơn vị ta có và quy về đơn vị gốc khi không chia hết | Xem `packagings[]` thực tế của vài thuốc; thử gửi phiếu xuất với đơn vị nhỏ hơn đơn vị đóng gói |
| 5 | **`drug_id` là `id` hay `registration_number`?** Path của chi tiết thuốc ghi "Mã định danh thuốc/**Số giấy phép lưu hành**" (tr.20), còn `drug_id` trong phiếu ghi "Mã định danh thuốc" (tr.24) | Nếu hai thứ là một, bước ghép mã tự nhiên biến mất; nếu khác, phải lưu đúng loại. Đang giả định là `id` | Gọi `GET /master/drugs/{drug_id}` bằng cả hai giá trị; gửi phiếu thử với từng loại |
| 6 | Định dạng thật của `id` thuốc/đơn vị (chỉ ghi string, tối đa 20) | Mã mô phỏng `DQG-00001` chỉ để demo | Lấy mẫu từ `GET /master/drugs`, `/master/units` |
| 7 | Tạo phiếu xuất trả về **chỉ** `transaction_id`, không có `status` (tr.31), khác nhập/kiểm kho (tr.25, 37) | Sau khi gửi, trạng thái ban đầu phải suy ra hay phải tra. Đang giả định `accepted` | Gọi thử, đối chiếu |
| 8 | Phiếu kiểm kho có cả `quantity` và `system_quantity`/`actual_quantity`, cùng bắt buộc, không giải thích (tr.36-37) | Gửi sai nghĩa `quantity` sẽ ghi sai tồn. Đang đặt `quantity = actual_quantity` | Hỏi cơ quan quản lý; gửi thử và xem phiếu chi tiết (tr.39) |
| 9 | Phiếu kiểm kho: request dùng `store_id`, response chi tiết lại là `facility_id` (tr.35 vs tr.38) | Có thể là lỗi chính tả của tài liệu | Gọi thử, xem field trả về |
| 10 | Phiếu nhập: mô tả `source_*`/`target_*` ở response chi tiết bị **đảo nhãn** so với request (tr.26: "source_store_id = chi nhánh nhập hàng"; request tr.23 thì ngược lại) | Chỉ ảnh hưởng `transfer-in`, ta không dùng | Bỏ qua cho Plan 10 |
| 11 | `batch_no` phiếu xuất tối đa **20** ký tự, phiếu nhập/kiểm kho **50** (tr.30 vs tr.24, 36) | Số lô nhận 30 ký tự nhưng xuất 20 ký tự sẽ không gửi được. Đang chặn chứ không cắt (cắt = sai số lô) | Xác nhận có phải lỗi tài liệu |
| 12 | `supplier_id`: không có API danh mục nhà cung cấp trong v1.1 (chỉ `/master/manufacturers`, tr.13-15). Giao diện cho phép bỏ trống (tr.91) | Đang không gửi | Kiểm trên sandbox có từ chối phiếu `supplier` thiếu `supplier_id` không |
| 13 | Mã chi nhánh/kho (`store_id`, `warehouse_id`), `practice_license_code`: không rõ lấy ở đâu; chi nhánh bán lẻ cần khai "Mã địa điểm kinh doanh" (tr.85) | Với 1 nhà thuốc có nhiều chi nhánh, phiếu có thể bị quy về sai cơ sở | Xem tài khoản chi nhánh trên sandbox; hỏi cách một tài khoản đẩy dữ liệu cho nhiều chi nhánh |
| 14 | `manufacturer` trong dòng phiếu là tuỳ chọn; `country` là mã (tối đa 5 ký tự) còn ta lưu tên nước chữ tự do | Đang không gửi `manufacturer` | Kiểm DQG có tự suy ra nhà SX từ `drug_id` không |
| 15 | `transaction_date` cần cả giờ; nội bộ phiếu nhập/kiểm kê chỉ có ngày. Múi giờ mặc định giờ Hà Nội (tr.41) | Đang ghép `T00:00:00` | Kiểm DQG có từ chối ngày giờ trong quá khứ/giờ 00:00 không |
| 16 | `reference_number` dùng mã nội bộ (`PN...`, `HD...`, `KK...`) làm "số chứng từ" | Với phiếu nhập, "số chứng từ" có thể là số hoá đơn NCC (`invoiceNo`). Đang chọn mã nội bộ vì duy nhất | Hỏi cơ quan quản lý ý nghĩa; xem cổng web hiển thị cột nào |
| 17 | **Nhập tồn đầu kỳ**: hướng dẫn web nói lần đăng nhập đầu "hệ thống yêu cầu khai báo phiếu nhập tồn đầu kỳ để có thể sử dụng các tính năng khác" (tr.89) | Nếu API cũng chặn xuất khi chưa có đầu kỳ, mọi phiếu xuất đầu tiên sẽ `rejected`. Plan 10 **không** làm nhập đầu kỳ | Thử gửi phiếu xuất trên tài khoản sandbox mới |
| 18 | **Huỷ/xoá phiếu trên cổng web** có ("Huỷ phiếu" nhập lý do, rồi "Xóa phiếu": tr.92, 94, 96) nhưng không có API | Nghĩa là "không thể rút lại" có thể chưa đúng ở mức vận hành (người dùng có thể huỷ thủ công trên cổng) — nhưng chưa biết có áp dụng được cho phiếu do API đẩy lên không. Chưa đủ cơ sở nới nguyên tắc "gửi đúng một lần" | Thử huỷ một phiếu API trên cổng sandbox |
| 19 | Hạn mức rate limit (chỉ có HTTP 429, tr.9) và `expires_in` | Backend cần chính sách retry/refresh token | Đo trên sandbox |
| 20 | Thời gian xử lý bất đồng bộ và nội dung `messages` khi `rejected` (tr.28) | Mô phỏng 3s/9s và 3 câu thông báo mẫu là **bịa để demo** | Ghi nhận mẫu thật rồi cập nhật mô phỏng |
| 21 | HTTP 400 (đồng bộ) vs `rejected` (bất đồng bộ): phạm vi lỗi nào ở tầng nào | Ảnh hưởng thông điệp hiện cho người dùng và việc có cần gửi lại không | Gửi thử dữ liệu sai nhiều kiểu |
| 22 | Mật khẩu chỉ Base64 (tr.8) | Hoàn toàn dựa vào TLS 1.3 (tr.5-6). Là việc của backend, nhưng nhớ **không log** body login | Review khi viết adapter thật |
| 23 | Hoá đơn bán lẻ không còn API riêng: v1.1 xoá `/invoices` (tr.3) kèm trường `prescription_code` (mã đơn thuốc quốc gia, v1.0 tr.55-56). Phiếu xuất `sale-retail` không có chỗ ghi đơn thuốc | Không biết cơ quan quản lý có yêu cầu liên kết đơn thuốc cho thuốc kê đơn hay không (`prescription_status = 1`, tr.43) | Hỏi cơ quan quản lý; kiểm trên sandbox |
| 24 | Ý nghĩa `price` của phiếu xuất ("Đơn giá xuất thuốc", tr.31): giá bán hay giá vốn | Đang dùng giá bán | Hỏi cơ quan quản lý |
| 25 | Hoá đơn **bị huỷ sau khi đã tạo/gửi liên thông** (tồn được trả về): DQG không có API huỷ | Phiếu xuất đã `completed` sẽ lệch với tồn thật. Plan 10 chưa xử lý, chỉ ghi nhận | Quy trình bù bằng phiếu nhập `return` hoặc huỷ trên cổng — cần hỏi |
| 26 | Quy mô đồng bộ danh mục: `page_size` tối đa 50 (tr.9-10, 17); có lọc `last_update_from/to` (tr.17-18) | Danh mục quốc gia lớn → đồng bộ toàn bộ chậm; nên đồng bộ gia tăng. Mô phỏng chỉ là nút bấm | Đếm `total` trên sandbox |
| 27 | Mã `drug_id`/`unit_id` cho phiếu có bắt buộc `unit_id` nằm trong `packagings[]` của thuốc đó không (tr.19) | Mục 8 cuối. Mô phỏng cho chọn tự do | Gửi thử một `unit_id` ngoài `packagings[]` |
| 28 | `store_id` của chi nhánh chuỗi do cơ sở tự đặt hay DQG cấp; có API tra không | Mục 12. Mô phỏng để người dùng tự nhập | Hỏi TTYQG / kiểm trên sandbox |
| 29 | Phiếu `opening-balance` có cần `practice_license_code` khi là chuỗi không; có cần `price` không | Mục 12. Mô phỏng gửi như phiếu nhập thường (có `practice_license_code`, không `price`) | Gửi thử trên sandbox |
| 30 | Ngưỡng 429 của `/auth/login` và giá trị `expires_in` thật | Mô phỏng giả định 5 lần sai / 60s và 3600s | Ghi nhận trên sandbox |
| 31 | Xuất dùng nội bộ gửi `reason = other` (mục 7.4) | Cơ quan quản lý có thể muốn phân loại khác | Hỏi DQG mã nào cho "xuất dùng nội bộ" |
| 32 | `price` của phiếu xuất dùng nội bộ = giá vốn bình quân (mục 7.4) | Spec ghi "đơn giá xuất" — chưa rõ giá vốn hay để trống | Thử gửi trên sandbox, xem cổng hiển thị |

Tổng cộng **32 điểm chưa xác minh**. Số thứ tự #1-#32 là số dùng trong các ô **[GIẢ ĐỊNH #n]** ở các mục trên và trong comment code.

## 12. Chuỗi nhà thuốc và liên kết tài khoản (2026-10-12)

Spec: `docs/superpowers/specs/2026-10-12-dqg-branch-connection-design.md` (thư mục `do-an/`).

Dùng tài khoản cơ sở chính đẩy dữ liệu cho chi nhánh thành viên — chỉ thêm trường trong payload, `/auth/login` không đổi:

| Chứng từ | Trường thêm | Trang spec v1.1 |
|---|---|---|
| stock-in | `practice_license_code` | tr.24 mục 9 |
| stock-out | `practice_license_code` | tr.30 mục 9 |
| stock-taking | `store_id`, `practice_license_code` | tr.35 mục 2, tr.36 mục 5 |

Tồn đầu kỳ khi kết nối: `stock-in` `reason = opening-balance` (tr.42), đơn vị gốc, không `price`. **[GIẢ ĐỊNH #28-#30]**

Chi nhánh chưa kết nối → không gửi được (`BRANCH_NOT_CONNECTED`). Chứng từ `not_sent` tồn tại lúc kết nối → `skipped` ("Ngoài phạm vi liên thông"), không gửi bổ sung — theo hướng dẫn KiotViet.
