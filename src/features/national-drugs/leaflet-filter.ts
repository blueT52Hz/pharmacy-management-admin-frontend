import type { LeafletLevel } from '@/api/contract'

/** Nhãn cấp độ HDSD (cột "HDSD" và ô chọn lọc). */
export const LEAFLET_LEVEL_LABELS: Record<LeafletLevel, string> = {
  EXTRACTED: 'Đã trích trường',
  ATTACHED: 'Đã gắn HDSD',
  NONE: 'Chưa có HDSD',
}

/** Màu badge cột HDSD: xanh lá = đã trích, xanh dương = đã gắn, xám = chưa có. */
export const LEAFLET_LEVEL_BADGE_CLASS: Record<LeafletLevel, string> = {
  EXTRACTED:
    'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  ATTACHED: 'border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  NONE: 'border-border bg-muted text-muted-foreground',
}

export type LeafletUrlState = {
  /** Trên URL chỉ ghi `false` (công tắc tắt); bật là mặc định nên không ghi. */
  leafletPriority?: boolean
  /** Trên URL chỉ ghi khi chọn một cấp; "Tất cả" = không ghi. */
  leafletLevel?: LeafletLevel
}

/** URL → tham số truy vấn: công tắc mặc định BẬT, cấp độ mặc định Tất cả. */
export function leafletQueryFromUrl(s: LeafletUrlState) {
  return {
    leafletPriority: s.leafletPriority !== false,
    leafletLevels: s.leafletLevel ? [s.leafletLevel] : undefined,
  }
}

/** Số bộ lọc HDSD đang khác mặc định (để hiện nút "Bỏ lọc"). */
export const isLeafletFilterActive = (s: LeafletUrlState) =>
  s.leafletPriority === false || !!s.leafletLevel

/** Giá trị search URL khi bỏ lọc HDSD về mặc định. */
export const LEAFLET_URL_RESET: LeafletUrlState = {
  leafletPriority: undefined,
  leafletLevel: undefined,
}
