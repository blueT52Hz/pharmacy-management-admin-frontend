import type { DrugWithUnits } from '@/api/contract'
import type { CartLine } from '@/stores/cart-store'

/**
 * Giá của một dòng: `listPrice` = giá chung của đơn vị, `price` là giá bán thực (người bán sửa tay thì lấy `salePrice`).
 * Đơn vị không còn trong danh mục → 0.
 */
export function linePrice(drug: DrugWithUnits | undefined, line: CartLine) {
  const listPrice = drug?.conversions.find((c) => c.unitId === line.unitId)?.sellPrice ?? 0
  return { listPrice, price: line.salePrice ?? listPrice }
}

/** Tổng tiền hàng của giỏ = tổng (số lượng × giá dòng). */
export function computeCartSubtotal(lines: CartLine[], drugById: Map<string, DrugWithUnits>): number {
  return lines.reduce((sum, l) => sum + l.qty * linePrice(drugById.get(l.drugId), l).price, 0)
}
