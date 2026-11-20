import { toLocalInput } from './local-datetime-input'

/**
 * BE 19/11 (L9): ngày chứng từ (`documentDate` phiếu điều chỉnh kho, `paidAt` phiếu chi NCC, `adjustedAt` điều chỉnh
 * nợ NCC) không được ở tương lai và không sớm hơn 00:00 của 7 ngày trước — áp cho mọi vai trò (sai → 1002).
 * Giá trị theo ô `datetime-local` (giờ máy, nhà thuốc ở VN).
 */
export const DOC_DATE_BACK_DAYS = 7

const pad = (n: number) => String(n).padStart(2, '0')

/** `min` / `max` cho ô datetime-local: [00:00 của 7 ngày trước, bây giờ]. */
export function docDateBounds(now: Date = new Date()): {
  min: string
  max: string
} {
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - DOC_DATE_BACK_DAYS
  )
  return {
    min: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}T00:00`,
    max: toLocalInput(now.toISOString()),
  }
}

/** Lỗi của ngày chứng từ (giá trị datetime-local), null = hợp lệ / chưa nhập. */
export function docDateIssue(
  value: string,
  now: Date = new Date()
): string | null {
  if (!value) return null
  const { min } = docDateBounds(now)
  const t = new Date(value).getTime()
  if (Number.isNaN(t)) return 'Ngày không hợp lệ'
  // So theo phút: ô datetime-local không có giây.
  if (t > now.getTime() + 60_000) return 'Ngày chứng từ không được ở tương lai'
  if (t < new Date(min).getTime()) {
    const [y, m, d] = min.slice(0, 10).split('-')
    return `Chỉ được lùi ngày chứng từ tối đa ${DOC_DATE_BACK_DAYS} ngày (từ ${d}/${m}/${y})`
  }
  return null
}
