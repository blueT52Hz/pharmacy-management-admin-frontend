/**
 * Domain nào đã chuyển sang backend thật. Đọc từ `VITE_REAL_DOMAINS` (phân tách bằng dấu phẩy),
 * ví dụ `VITE_REAL_DOMAINS=auth,branch`. Rỗng = toàn mock như trước.
 *
 * MSW bỏ qua handler của các domain này nên request đi thẳng qua Vite proxy tới BE.
 * Mỗi đợt tích hợp xong thì thêm tên domain vào đây (xem thu-tu-tich-hop.md).
 */
export type MockDomain =
  | 'auth' | 'interactions' | 'branch' | 'unit' | 'drug-category' | 'route-location' | 'drug'
  | 'national-drug' | 'price-book' | 'store-settings' | 'purchase-expense-type' | 'supplier'
  | 'supplier-debt' | 'customer' | 'lot' | 'stock' | 'goods-receipt' | 'purchase-return'
  | 'sales-order' | 'stock-transfer' | 'stock-count' | 'internal-use' | 'disposal' | 'user'
  | 'role' | 'report' | 'audit-log' | 'ai' | 'dqg' | 'manufacturer' | 'product'
  | 'branch-product' | 'report-stock' | 'system-setting' | 'interaction-catalog'
// `system-setting` (Cài đặt → OCR): bản build production PHẢI có trong `VITE_REAL_DOMAINS`, thiếu thì màn OCR ghi
// vào mock, báo "đã lưu" nhưng dịch vụ OCR không đổi gì.
// `product` thật ⇒ `branch`, `unit`, `drug-category`, `manufacturer` cũng phải thật (cầu nối danh mục — đợt 3)
// Đợt 4: `supplier` thật ⇒ `product` (+ phụ thuộc của nó); `goods-receipt` thật ⇒ `supplier` thật;
// `national-drug` thật: màn "Danh sách thuốc" và nút "Thêm vào hàng hóa" đọc danh mục CSDL Dược của BE (`GET /drug`),
// cần cả `product` thật (form tạo hàng gửi `drugId`).
// `branch-product` thật ⇒ `product` thật. Phase 4-missing-fields: nhóm NCC, Tổng mua/Nợ, phiếu chi, điều chỉnh nợ, người nhập/chi phí/giảm giá dòng/sửa meta phiếu nhập đều do BE (`supplier` + `goods-receipt`; danh mục loại chi phí vẫn mock).

// Đợt 5: `stock` thật ⇒ `goods-receipt` thật (cầu nối kho nạp store mock từ lô BE, POS/màn mock cần store đó).
// Lệch → màn BE vẫn chạy nhưng store mock là tồn minh hoạ. `useStock` + handler `/api/stock*` luôn mock (R1).

// Đợt 6: `stock-count` | `disposal` | `purchase-return` | `internal-use` | `stock-transfer` thật ⇒ `stock` thật (R2):
// form chọn lô BE (`useDocStockRows` → `/stock/batches`) và replay vào store mock cần cầu nối kho + `goods-receipt`.
const ADJUSTMENT_DOMAINS: MockDomain[] = ['stock-count', 'disposal', 'purchase-return', 'internal-use', 'stock-transfer']

// Đợt 7: `sales-order` thật ⇒ `stock` thật (⇒ `goods-receipt` …): replay tạo/thu/huỷ đơn vào store mock cần cầu nối
// kho; thiếu thì tồn POS NLU/ô gợi ý là minh hoạ, không khớp BE. Handler mock `sales-orders` tắt theo domain này (R1).

// Đợt 8: `report-stock` (Cận hạn, Sắp hết hàng, Xuất nhập tồn) đọc stock_batches/movements BE — chỉ đúng khi
// nhập/bán/chuyển/điều chỉnh ghi BE (đợt 4–7). `audit-log` thật chỉ thấy thao tác của domain đã thật.

// Đợt 3 BE (2026-11-05): `report` thật = tab Doanh thu + biểu đồ Dashboard đọc `GET /reports/sales` (doanh thu thực giữ
// lại, trễ ≤ 60 giây); từ 06/11 cả tab Tồn kho + thẻ tồn kho Dashboard đọc `GET /reports/inventory` (ảnh chụp lúc gọi,
// cache ≤ 60 giây; giá trị = tồn × giá nhập lô; lô cách ly/thu hồi vẫn tính).
// `report` thật cần `sales-order` thật: doanh thu BE chỉ tính đơn bán ghi ở BE.

const realDomains = new Set(
  String(import.meta.env.VITE_REAL_DOMAINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
)

// `customer` thật ⇒ `sales-order` thật (và `system-setting` thật cho trang Cài đặt AI): POS gửi id khách BE, handler mock
// `sales-orders` không tìm thấy khách trong store mock nên trả 400 CUSTOMER_NOT_FOUND cho mọi đơn có khách.
if (realDomains.has('customer') && !realDomains.has('sales-order')) {
  console.warn('[real-domains] `customer` thật cần `sales-order` thật (và `system-setting` thật cho trang Cài đặt AI): đơn mock từ chối khách BE với CUSTOMER_NOT_FOUND')
}

if (realDomains.has('stock') && !realDomains.has('goods-receipt')) {
  console.warn('[real-domains] `stock` thật nhưng thiếu `goods-receipt`: store mock (POS, editor kho) là tồn minh hoạ, không khớp BE')
}

if (realDomains.has('price-book') && !(realDomains.has('product') && realDomains.has('stock') && realDomains.has('sales-order'))) {
  console.warn('[real-domains] `price-book` thật cần `product`, `stock`, `sales-order` thật: giá vốn/tồn đọc từ BE, đơn POS áp bảng ở BE')
}

if (realDomains.has('report') && !realDomains.has('sales-order')) {
  // eslint-disable-next-line no-console
  console.warn('[real-domains] `report` thật nhưng thiếu `sales-order`: doanh thu BE không tính đơn bán ở store mock')
}

if (realDomains.has('sales-order') && !realDomains.has('stock')) {
  console.warn('[real-domains] `sales-order` thật nhưng thiếu `stock`: replay đơn bán vào store mock không khớp tồn BE')
}

const adjustmentOn = ADJUSTMENT_DOMAINS.filter((d) => realDomains.has(d))
if (adjustmentOn.length && !realDomains.has('stock')) {
  console.warn(`[real-domains] ${adjustmentOn.join(', ')} thật nhưng thiếu \`stock\`: form không có lô BE, replay vào store mock không khớp`)
}

export const isRealDomain = (domain: MockDomain) => realDomains.has(domain)
