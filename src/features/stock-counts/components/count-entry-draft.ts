import type { StockCountLine } from '@/api/contract'

/** Giá trị đang gõ của một dòng — chuỗi, vì input chưa chắc đã là số hợp lệ. */
export type EntryDraft = { counted: string; reason: string }

/**
 * Giá trị ban đầu của dòng lấy từ phiếu đã lưu.
 * Dòng chưa đếm thì ô số đếm để TRỐNG — tuyệt đối không điền sẵn tồn hệ thống,
 * nếu không người đếm sẽ bấm qua và phiếu kiểm kê thành vô nghĩa.
 */
export const savedDraft = (l: StockCountLine): EntryDraft => ({
  counted: l.countedQty === null ? '' : String(l.countedQty),
  reason: l.reason ?? '',
})

/** '' → null (chưa đếm); số nguyên ≥ 0 → số; còn lại → 'invalid'. */
export function parseCounted(s: string): number | null | 'invalid' {
  const t = s.trim()
  if (t === '') return null
  return /^\d+$/.test(t) ? Number(t) : 'invalid'
}

/** Chênh lệch của dòng theo giá trị đang gõ; null nếu chưa đếm hoặc nhập sai. */
export function draftDiff(l: StockCountLine, d: EntryDraft): number | null {
  const n = parseCounted(d.counted)
  return n === null || n === 'invalid' ? null : n - l.systemQty
}

export const sameDraft = (a: EntryDraft, b: EntryDraft) =>
  a.counted.trim() === b.counted.trim() && a.reason.trim() === b.reason.trim()
