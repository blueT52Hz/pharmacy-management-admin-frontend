import type { StockCountLine } from '@/api/contract'

/** Chênh lệch của một dòng so với bản chụp tồn; null khi chưa đếm. */
export const lineDiff = (
  l: Pick<StockCountLine, 'systemQty' | 'countedQty'>
): number | null => (l.countedQty === null ? null : l.countedQty - l.systemQty)

export type CountSummary = {
  total: number
  counted: number
  /** Số dòng đã đếm mà lệch khác 0. */
  diffLines: number
  /** Tổng các chênh lệch dương (thừa). */
  positive: number
  /** Tổng các chênh lệch âm, giữ dấu âm (thiếu). */
  negative: number
}

export function summarizeCount(
  lines: Pick<StockCountLine, 'systemQty' | 'countedQty'>[]
): CountSummary {
  const s: CountSummary = { total: lines.length, counted: 0, diffLines: 0, positive: 0, negative: 0 }
  for (const l of lines) {
    const d = lineDiff(l)
    if (d === null) continue
    s.counted++
    if (d === 0) continue
    s.diffLines++
    if (d > 0) s.positive += d
    else s.negative += d
  }
  return s
}

/** Màu chênh lệch: 0 xám, âm đỏ, dương xanh. */
export const diffClass = (d: number | null) =>
  d === null || d === 0
    ? 'text-muted-foreground'
    : d < 0
      ? 'text-destructive font-medium'
      : 'text-emerald-600 font-medium dark:text-emerald-400'

export const formatDiff = (d: number | null) =>
  d === null ? '—' : `${d > 0 ? '+' : ''}${d.toLocaleString('vi-VN')}`
