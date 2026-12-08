import { isDefaultLotNumber } from '@/lib/default-lot'

/** Một lô trên trang kiểm kho (dòng server hoặc lô của thuốc vừa thêm, chưa lưu). */
export type EditorLine = {
  lotId: string
  drugId: string
  drugCode: string
  drugName: string
  unitName: string
  lotNumber: string
  expDate: string
  /** Tồn chụp (dòng server) hoặc tồn hiện tại (thuốc vừa thêm — server chụp lại lúc lưu). */
  systemQty: number
  /** null khi chưa biết (thuốc vừa thêm, chưa lưu). */
  unitCost: number | null
}

/** Giá trị đang gõ của một lô. counted '' = chưa đếm. */
export type LotDraft = { counted: string; reason: string }
export const EMPTY_DRAFT: LotDraft = { counted: '', reason: '' }

export type CountTab = 'all' | 'match' | 'diff' | 'uncounted'
export const COUNT_TAB_LABELS: Record<CountTab, string> = {
  all: 'Tất cả',
  match: 'Khớp',
  diff: 'Lệch',
  uncounted: 'Chưa kiểm',
}

/**
 * counted/diff: null khi lô chưa đếm (isLotPendingCount) hoặc đã gõ nhưng chưa Enter (`pending`); lô tồn 0 để
 * trống → 0/0. `pending` = lô còn phải chốt (Chưa kiểm), dùng cho tab/bộ đếm/nút Hoàn thành.
 */
export type LotView = {
  line: EditorLine
  draft: LotDraft
  counted: number | null
  diff: number | null
  pending: boolean
}

export type DrugGroup = {
  drugId: string
  drugCode: string
  drugName: string
  unitName: string
  lots: LotView[]
  systemQty: number
  /** Tổng các lô đã đếm; null khi chưa đếm lô nào. */
  counted: number | null
  diff: number | null
  /** null khi có lô lệch chưa biết giá vốn. */
  diffValue: number | null
  /** Mỗi thuốc đúng một tab con: còn lô chưa đếm (isLotPendingCount) → Chưa kiểm; có lô lệch → Lệch; còn lại → Khớp. */
  state: Exclude<CountTab, 'all'>
  /** Hàng không theo lô (chỉ có lô ngầm) → một dòng như KiotViet, nhập thẳng trên dòng hàng. */
  noLot: boolean
}

/** '' → null (chưa đếm); số nguyên ≥ 0 → số. Ô nhập chỉ nhận chữ số nên không có giá trị sai. */
export const parseCounted = (s: string): number | null => (s.trim() === '' ? null : Number(s.trim()))

/**
 * Lô "chưa đếm": ô thực tế còn trống VÀ tồn sổ sách > 0. Lô tồn 0 để trống coi như thực tế = 0 = sổ sách
 * (không chặn Hoàn thành, không chênh lệch, không gửi lên BE). Nguồn duy nhất cho tab/bộ đếm/cảnh báo/nút Hoàn thành.
 */
export const isLotPendingCount = (line: Pick<EditorLine, 'systemQty'>, draft: Pick<LotDraft, 'counted'>): boolean =>
  parseCounted(draft.counted) === null && line.systemQty > 0

/**
 * Gom lô theo thuốc, giữ thứ tự thuốc xuất hiện đầu tiên.
 *
 * `isConfirmed` cho biết lô đã được chốt (Enter / dữ liệu đã lưu / nhập Excel). Lô mới gõ số nhưng chưa chốt vẫn
 * tính là "Chưa kiểm": dòng không nhảy tab khi vừa gõ hoặc bấm ra ngoài, chỉ nhảy khi người dùng Enter.
 */
export function groupByDrug(
  lines: EditorLine[],
  draftOf: (lotId: string) => LotDraft,
  isConfirmed: (lotId: string) => boolean = () => true,
): DrugGroup[] {
  const groups = new Map<string, DrugGroup>()
  for (const line of lines) {
    const draft = draftOf(line.lotId)
    const typed = parseCounted(draft.counted)
    // Chưa chốt: còn chờ Enter nếu đã gõ số; lô tồn 0 để trống vẫn mặc định 0 (không phải Chưa kiểm).
    const pending = isConfirmed(line.lotId)
      ? isLotPendingCount(line, draft)
      : typed !== null || isLotPendingCount(line, draft)
    // Lô tồn 0 để trống → thực tế mặc định 0 (khớp, chênh 0). Chỉ để hiển thị; gửi BE đọc bản nháp, không đọc giá trị này.
    const counted = pending ? null : (typed ?? 0)
    const diff = counted === null ? null : counted - line.systemQty
    let g = groups.get(line.drugId)
    if (!g) {
      g = {
        drugId: line.drugId, drugCode: line.drugCode, drugName: line.drugName, unitName: line.unitName,
        lots: [], systemQty: 0, counted: null, diff: null, diffValue: 0, state: 'match', noLot: false,
      }
      groups.set(line.drugId, g)
    }
    g.lots.push({ line, draft, counted, diff, pending })
    g.systemQty += line.systemQty
    // Tổng dòng thuốc chỉ cộng lô đã chốt số (lô tồn 0 mặc định góp 0 — xử lý ở vòng sau).
    if (!pending && typed !== null) {
      g.counted = (g.counted ?? 0) + typed
      g.diff = (g.diff ?? 0) + diff!
      if (diff !== 0) g.diffValue = line.unitCost === null || g.diffValue === null ? null : g.diffValue + diff! * line.unitCost
    }
  }
  for (const g of groups.values()) {
    // Lô hết hạn trước lên trên (FEFO) — thứ tự ổn định trước/sau khi lưu.
    g.lots.sort((a, b) => a.line.expDate.localeCompare(b.line.expDate) || a.line.lotNumber.localeCompare(b.line.lotNumber))
    g.state = g.lots.some((l) => l.pending) ? 'uncounted' : g.lots.some((l) => l.diff !== 0) ? 'diff' : 'match'
    if (g.counted === null && g.state !== 'uncounted') {
      // Mọi lô đều tồn 0 để trống: thực tế mặc định = sổ sách = 0.
      g.counted = 0
      g.diff = 0
    }
    if (g.counted === null) g.diffValue = null
    g.noLot = g.lots.length === 1 && isDefaultLotNumber(g.lots[0].line.lotNumber)
  }
  return [...groups.values()]
}

export function tabCounts(groups: DrugGroup[]): Record<CountTab, number> {
  const c: Record<CountTab, number> = { all: groups.length, match: 0, diff: 0, uncounted: 0 }
  for (const g of groups) c[g.state]++
  return c
}

/** Lô còn trống / lô lệch chưa có lý do — chặn Hoàn thành. */
export function completionBlockers(groups: DrugGroup[]) {
  let uncounted = 0
  let missingReason = 0
  for (const g of groups) {
    for (const l of g.lots) {
      if (l.pending) uncounted++
      else if (l.diff !== 0 && !l.draft.reason.trim()) missingReason++
    }
  }
  return { uncounted, missingReason }
}
