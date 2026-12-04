import { toLocalInput } from './local-datetime-input'
import { addDaysIso, vnDateIso, vnLocalInputToIso } from './vn-time'

/**
 * BE 19/11 (L9): ngày chứng từ (`documentDate` phiếu điều chỉnh kho, `paidAt` phiếu chi NCC, `adjustedAt` điều chỉnh
 * nợ NCC) không được ở tương lai và không sớm hơn 00:00 của 7 ngày trước — áp cho mọi vai trò (sai → 1002).
 * Giá trị theo ô `datetime-local` hiểu là GIỜ VIỆT NAM (không phụ thuộc múi giờ máy).
 */
export const DOC_DATE_BACK_DAYS = 7

/** `min` / `max` cho ô datetime-local: [00:00 (giờ VN) của 7 ngày trước, bây giờ]. */
export function docDateBounds(now: Date = new Date()): {
  min: string
  max: string
} {
  return {
    min: `${addDaysIso(vnDateIso(now), -DOC_DATE_BACK_DAYS)}T00:00`,
    max: toLocalInput(now.toISOString()),
  }
}

/** Lỗi của ngày chứng từ (giá trị datetime-local, giờ VN), null = hợp lệ / chưa nhập. */
export function docDateIssue(
  value: string,
  now: Date = new Date()
): string | null {
  if (!value) return null
  const { min } = docDateBounds(now)
  const iso = vnLocalInputToIso(value)
  if (!iso) return 'Ngày không hợp lệ'
  const t = new Date(iso).getTime()
  // So theo phút: ô datetime-local không có giây.
  if (t > now.getTime() + 60_000) return 'Ngày chứng từ không được ở tương lai'
  if (t < new Date(vnLocalInputToIso(min)).getTime()) {
    const [y, m, d] = min.slice(0, 10).split('-')
    return `Chỉ được lùi ngày chứng từ tối đa ${DOC_DATE_BACK_DAYS} ngày (từ ${d}/${m}/${y})`
  }
  return null
}
