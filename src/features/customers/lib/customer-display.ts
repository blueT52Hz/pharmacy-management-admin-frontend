import { formatDateTime, formatIsoDate } from '@/lib/format-display'

/** Địa chỉ ghép "số nhà, phường/xã, tỉnh/thành" — bỏ phần rỗng. */
export const fullAddress = (a: { address: string; ward: string; province: string }) =>
  [a.address, a.ward, a.province].filter(Boolean).join(', ')

/** ISO datetime → "dd/MM/yyyy" (giờ máy). */
export const dateOnly = (iso: string) => formatDateTime(iso).slice(0, 10)

/** Ngày sinh YYYY-MM-DD → "dd/MM/yyyy"; null → ''. */
export const birthdayText = (ymd: string | null) => (ymd ? formatIsoDate(ymd) : '')
