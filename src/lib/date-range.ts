import { addDaysIso, diffDaysIso, vnDateIso } from './vn-time'

/**
 * Khoảng ngày theo GIỜ VIỆT NAM. Không dùng toISOString: nó đổi sang UTC,
 * nên 0h–7h sáng VN sẽ ra ngày hôm trước.
 */
export function toLocalDateKey(d: Date): string {
  return vnDateIso(d)
}

/** `days` ngày gần nhất tính cả hôm nay (giờ VN): 7 ngày = từ 6 ngày trước đến hôm nay. */
export function lastDaysRange(days: number, today = new Date()) {
  const to = vnDateIso(today)
  return { from: addDaysIso(to, -(days - 1)), to }
}

/** Số ngày giữa hai mốc 'YYYY-MM-DD' (tính cả hai đầu); dùng nhận ra preset đang chọn. */
export function daysBetweenInclusive(from: string, to: string): number {
  return diffDaysIso(from, to) + 1
}
