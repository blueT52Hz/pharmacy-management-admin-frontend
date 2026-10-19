import type { DrugWithUnits } from '@/api/contract'
import { resolveBookPrice, type PriceBookRef } from '@/lib/pricing'
import type { CartLine } from '@/stores/cart-store'

/** Dòng bị bảng giá chặn: bảng 'block' và hàng không có trong bảng. */
export function lineBlockedByBook(drug: DrugWithUnits | undefined, line: CartLine, book?: PriceBookRef): boolean {
  const r = resolveBookPrice(drug?.conversions ?? [], line.drugId, line.unitId, book)
  return !!r && r.price === null
}

/**
 * Giá của một dòng: `listPrice` theo bảng giá, `price` là giá bán thực (đã trừ
 * giảm giá dòng nếu người bán sửa). Cùng cách server tính trong computeSalesLine.
 */
export function linePrice(drug: DrugWithUnits | undefined, line: CartLine, book?: PriceBookRef) {
  const r = resolveBookPrice(drug?.conversions ?? [], line.drugId, line.unitId, book)
  const listPrice = r?.price ?? 0
  return {
    listPrice,
    price: r?.price === null ? 0 : (line.salePrice ?? listPrice),
    blocked: !!r && r.price === null,
    outOfBook: !!r?.outOfBook,
  }
}

/** Tổng tiền hàng của giỏ (giống cách server tính lineAmount). Dòng bị chặn tính 0. */
export function computeCartSubtotal(
  lines: CartLine[],
  drugById: Map<string, DrugWithUnits>,
  book?: PriceBookRef
): number {
  return lines.reduce((sum, l) => sum + l.qty * linePrice(drugById.get(l.drugId), l, book).price, 0)
}
