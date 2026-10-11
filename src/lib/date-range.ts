/**
 * Khoảng ngày theo GIỜ ĐỊA PHƯƠNG. Không dùng toISOString: nó đổi sang UTC,
 * ở UTC+7 sau 0h–7h sáng sẽ ra ngày hôm trước.
 */
export function toLocalDateKey(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

/** `days` ngày gần nhất tính cả hôm nay: 7 ngày = từ 6 ngày trước đến hôm nay. */
export function lastDaysRange(days: number, today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1))
  return { from: toLocalDateKey(start), to: toLocalDateKey(today) }
}

/** Số ngày giữa hai mốc 'YYYY-MM-DD' (tính cả hai đầu); dùng nhận ra preset đang chọn. */
export function daysBetweenInclusive(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00`).getTime()
  const b = new Date(`${to}T00:00:00`).getTime()
  return Math.round((b - a) / 86_400_000) + 1
}
