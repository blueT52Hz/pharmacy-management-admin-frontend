import type { DrugWithUnits } from '@/api/contract'
import { resolveBookPrice, type PriceBookRef } from '@/lib/pricing'
import type { CartLine } from '@/stores/cart-store'

/** Dòng bị bảng giá chặn: bảng 'block' và hàng không có trong bảng. */
export function lineBlockedByBook(drug: DrugWithUnits | undefined, line: CartLine, book?: PriceBookRef): boolean {
  const r = resolveBookPrice(drug?.conversions ?? [], line.drugId, line.unitId, book)
  return !!r && r.price === null
}

/** Tạm tính của giỏ theo bảng giá đang chọn (giống cách server tính lineAmount). Dòng bị chặn tính 0. */
export function computeCartSubtotal(
  lines: CartLine[],
  drugById: Map<string, DrugWithUnits>,
  book?: PriceBookRef
): number {
  return lines.reduce((sum, l) => {
    const r = resolveBookPrice(drugById.get(l.drugId)?.conversions ?? [], l.drugId, l.unitId, book)
    return sum + l.qty * (r?.price ?? 0)
  }, 0)
}
