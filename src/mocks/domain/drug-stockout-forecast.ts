import { store } from '@/mocks/store'

/** Kỳ lấy mẫu tốc độ bán, như cột "Dự kiến hết hàng" của KiotViet. */
const WINDOW_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Ngày dự kiến hết hàng = hôm nay + tồn / lượng bán ròng TB mỗi ngày trong WINDOW_DAYS.
 * Bán ròng = xuất bán trừ khách trả (movement 'sale' âm, 'return' dương).
 * null khi hết tồn hoặc không bán được gì trong kỳ.
 */
export function stockoutDate(branchId: string, drugId: string, qtyOnHand: number, now = Date.now()): string | null {
  if (qtyOnHand <= 0) return null
  const since = now - WINDOW_DAYS * DAY_MS
  const netSold = store.stockMovements.reduce((sum, m) => {
    if (m.branchId !== branchId || m.drugId !== drugId) return sum
    if (m.type !== 'sale' && m.type !== 'return') return sum
    return Date.parse(m.occurredAt) >= since ? sum - m.qtyDelta : sum
  }, 0)
  if (netSold <= 0) return null
  const daysLeft = Math.floor(qtyOnHand / (netSold / WINDOW_DAYS))
  return new Date(now + daysLeft * DAY_MS).toISOString()
}
