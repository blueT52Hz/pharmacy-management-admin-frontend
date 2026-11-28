import { MAX_STOCK_DEFAULT, type DrugListItem } from '@/api/contract'
import { isBeMissing } from '@/api/contract/be-missing-fields'
import { productListSource } from '@/api/hooks/use-product-list'
import { formatDateTime } from '@/lib/format-display'

/**
 * Ngày "dd/MM/yyyy". BE trả ngày thuần YYYY-MM-DD (giờ VN) — đọc thẳng, không qua `Date` (tránh lệch múi giờ);
 * mock trả ISO đầy đủ.
 */
export function formatStockoutDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : formatDateTime(value).slice(0, 10)
}

/** Số lượng kiểu VN (1.200). */
export const formatQty = (n: number) => n.toLocaleString('vi-VN')

/**
 * Định mức tồn hiển thị của một dòng: dòng BE màn chi nhánh → định mức CHI NHÁNH (`branchStock`, BE đã rơi về ngưỡng
 * chung); còn lại → ngưỡng chung của hàng. `null` = Toàn chuỗi (định mức là của từng chi nhánh, xem dòng con ▸).
 * `max` = MAX_STOCK_DEFAULT nghĩa là không giới hạn.
 */
export function stockLimitsOf(d: Pick<DrugListItem, 'minStock' | 'maxStock' | 'branchStock'>): { min: number; max: number } | null {
  const b = d.branchStock
  if (!b) return { min: d.minStock, max: d.maxStock }
  if (b.minStock === null) return null
  return { min: b.minStock, max: b.maxStock ?? MAX_STOCK_DEFAULT }
}

/**
 * Khoá sắp xếp cột kho chỉ có ở màn chi nhánh (Giá nhập cuối, Dự kiến hết): đọc BE `/stock/branch-products` thì số
 * thật, sắp ở SQL; chỉ khoá khi màn chạy mock `/drugs` mà trường đó là minh hoạ.
 */
export const branchSortLocked = (field: 'lastPurchaseCost' | 'stockoutDate') =>
  productListSource('branch') !== 'be' && isBeMissing(field)
