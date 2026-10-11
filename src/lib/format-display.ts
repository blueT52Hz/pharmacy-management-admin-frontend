/**
 * Đổi 'YYYY-MM-DD' thành 'DD/MM/YYYY' bằng cắt chuỗi. Không qua `new Date`
 * vì chuỗi ngày-không-giờ bị hiểu là UTC, ở UTC- sẽ lệch ngày.
 */
export function formatIsoDate(iso: string): string {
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
