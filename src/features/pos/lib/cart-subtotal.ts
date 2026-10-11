import type { DrugWithUnits } from '@/api/contract'
import { resolveSellPrice } from '@/lib/pricing'
import type { CartLine } from '@/stores/cart-store'

/** Tạm tính của giỏ, giá qua resolveSellPrice (giống cách server tính lineAmount). */
export function computeCartSubtotal(
  lines: CartLine[],
  drugById: Map<string, DrugWithUnits>
): number {
  return lines.reduce((sum, l) => {
    const price = resolveSellPrice(drugById.get(l.drugId)?.conversions ?? [], l.unitId)
    return sum + l.qty * (price ?? 0)
  }, 0)
}
