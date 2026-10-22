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
  | 'branch-product'
// `product` thật ⇒ `branch`, `unit`, `drug-category`, `manufacturer` cũng phải thật (cầu nối danh mục — đợt 3)
// Đợt 4: `supplier` thật ⇒ `product` (+ phụ thuộc của nó); `goods-receipt` thật ⇒ `supplier` thật;
// `branch-product` thật ⇒ `product` thật. Chỉ `supplier` mà chưa `goods-receipt`: Tổng mua/Nợ hiện BeMissing minh hoạ.

const realDomains = new Set(
  String(import.meta.env.VITE_REAL_DOMAINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
)

export const isRealDomain = (domain: MockDomain) => realDomains.has(domain)
