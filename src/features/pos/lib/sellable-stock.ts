import type { StockRow } from '@/api/contract'
import { isExpired } from '@/lib/expiry'

/**
 * Tồn BÁN ĐƯỢC của từng thuốc (đơn vị gốc) = tổng các lô CÒN HẠN.
 *
 * Cố ý không dùng tổng tồn: nó đếm cả lô quá hạn, nên thuốc chỉ còn lô quá hạn
 * sẽ hiện là còn hàng — trong khi FEFO loại lô đó và không bán được.
 */
export function sellableQtyByDrug(rows: StockRow[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const r of rows) {
    if (r.qtyOnHand <= 0 || isExpired(r.lot.expDate)) continue
    map.set(r.drugId, (map.get(r.drugId) ?? 0) + r.qtyOnHand)
  }
  return map
}
