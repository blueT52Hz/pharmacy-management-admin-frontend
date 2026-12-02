import { formatDistance } from 'date-fns'
import { vi } from 'date-fns/locale'
import { DEFAULT_LOT_MFG, isNoExpiry } from './default-lot'

/**
 * Đổi 'YYYY-MM-DD' thành 'DD/MM/YYYY' bằng cắt chuỗi. Không qua `new Date`
 * vì chuỗi ngày-không-giờ bị hiểu là UTC, ở UTC- sẽ lệch ngày.
 * HSD/NSX canh gác của lô mặc định hiện "—".
 */
export function formatIsoDate(iso: string): string {
  if (isNoExpiry(iso) || iso === DEFAULT_LOT_MFG) return '—'
  const [y, m, d] = iso.split('-')
  return y && m && d ? `${d}/${m}/${y}` : iso
}

/** Ngày hôm nay theo GIỜ ĐỊA PHƯƠNG dạng 'YYYY-MM-DD' (khớp expiry.ts). */
export function todayIso(): string {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

const vnd = new Intl.NumberFormat('vi-VN')

/** 1500000 -> '1.500.000 ₫'. */
export const formatMoney = (amount: number) => `${vnd.format(amount)} ₫`

/** Tiền BE có thể ẩn (`null` khi người xem không có quyền xem giá nhập) → "—", không coi là 0. */
export const formatMoneyOrDash = (amount: number | null | undefined) =>
  amount === null || amount === undefined ? '—' : formatMoney(amount)

/** ISO -> "dd/MM/yyyy HH:mm" theo giờ máy (Asia/Bangkok ở môi trường demo). */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** "Vừa xong" / "5 phút trước"; chưa có lần dùng nào (mới đăng nhập) thì lấy giờ đăng nhập. */
export function formatLastActive(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return '—'
  if (now - t < 60_000) return 'Vừa xong'
  return formatDistance(t, now, { addSuffix: true, locale: vi })
}
