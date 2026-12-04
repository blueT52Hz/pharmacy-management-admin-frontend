import { useMemo, useState } from 'react'
import type {
  CreateStockCountInput,
  StockCountDetail,
  UpdateStockCountInput,
} from '@/api/contract'
import { useDocStockRows } from '@/api/hooks/use-doc-stock-rows'
import { isRealDomain } from '@/api/real-domains'
import { DEFAULT_ADJUSTMENT_REASON } from '@/api/adapters/be-adjustment-adapter'
import { toLocalInput } from '@/lib/local-datetime-input'
import { EMPTY_DRAFT, parseCounted, type EditorLine, type LotDraft } from './count-editor-groups'
import { isoToVnLocalInput, vnLocalInputToIso } from '@/lib/vn-time'

const savedDraftOf = (l: StockCountDetail['lines'][number]): LotDraft => ({
  counted: l.countedQty === null ? '' : String(l.countedQty),
  reason: l.reason ?? '',
})
const sameDraft = (a: LotDraft, b: LotDraft) => a.counted.trim() === b.counted.trim() && a.reason.trim() === b.reason.trim()
const toInput = (lotId: string, d: LotDraft) => ({
  lotId,
  countedQty: parseCounted(d.counted),
  reason: d.reason.trim() || undefined,
})

export type StockCountDraftSnapshot = {
  added: string[]
  removed: string[]
  drafts: Record<string, LotDraft>
  note: string | null
  code: string | null
  countDate: string | null
  /** Chế độ BE: lý do lập phiếu (null = mặc định). */
  reason?: string | null
}

export type RecentItem = { drugId: string; drugName: string }

/**
 * Bản nháp phía client của trang kiểm kho (phiếu mới hoặc phiếu tạm đã lưu).
 *
 * - `added`: thuốc thêm mới chưa lưu. Thuốc đã bỏ rồi thêm lại cũng vào đây (và vẫn nằm trong
 *   `removed`) → khi lưu server bỏ dòng cũ, chụp tồn MỚI; số đếm cũ của nó bị xoá.
 * - `drafts`: số đếm / lý do đang gõ theo lotId; thiếu = lấy theo bản server.
 */
export function useStockCountEditor(count: StockCountDetail | undefined, branchId: string | null) {
  // R3: kiểm kê đếm theo tồn sổ sách, hiện cả lô khoá/thu hồi (BE: lô thật /stock/batches; mock: useStock).
  const { data: stockRows, costs, isLoading: stockLoading } = useDocStockRows({ branchId, domain: 'stock-count', basis: 'onHand', includeBlocked: true, includeZero: true })
  const [added, setAdded] = useState<string[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [drafts, setDrafts] = useState<Record<string, LotDraft>>({})
  const [note, setNote] = useState<string | null>(null)
  /** Mã phiếu tự gõ; null = giữ như server (phiếu mới: để trống = tự sinh). */
  const [code, setCode] = useState<string | null>(null)
  const [countDate, setCountDate] = useState<string | null>(null)
  /** Chế độ BE: lý do lập phiếu (bắt buộc ≤1000); null = giữ theo phiếu / mặc định. */
  const [reason, setReason] = useState<string | null>(null)
  const [recent, setRecent] = useState<RecentItem[]>([])
  // Giờ mở trang — phiếu mới lấy làm thời gian kiểm mặc định.
  const [openedAt] = useState(() => isoToVnLocalInput(new Date()))

  const serverLines = useMemo(() => count?.lines ?? [], [count])
  const addedSet = new Set(added)
  const removedSet = new Set(removed)
  // Chỉ dòng server CÒN trong phiếu: thuốc đã bỏ (kể cả bỏ rồi thêm lại) không được mang số đếm cũ —
  // server chụp tồn mới, số cũ gửi kèm sẽ tạo lệch giả.
  const savedByLot = new Map(
    serverLines.filter((l) => !removedSet.has(l.drugId)).map((l) => [l.lotId, savedDraftOf(l)])
  )

  /** Mọi lô của một thuốc tại chi nhánh, kể cả tồn 0 (thuốc vừa thêm; đếm thực tế có thể ra hàng sổ ghi 0). */
  const stockLinesOf = (drugId: string): EditorLine[] =>
    stockRows
      .filter((r) => r.drugId === drugId)
      .map((r) => ({
        lotId: r.lot.id, drugId, drugCode: r.drugCode, drugName: r.drugName, unitName: r.baseUnitName,
        // F20: thuốc vừa thêm chưa có giá vốn chốt — tạm tính theo giá nhập bình quân lô BE để cột "Giá trị lệch"
        // có số (trước luôn "—"). BE chốt giá khi hoàn thành. Mock / không có quyền xem giá: null → "—".
        lotNumber: r.lot.lotNumber, expDate: r.lot.expDate, systemQty: r.qtyOnHand, unitCost: costs?.[drugId] ?? null,
      }))

  const lines: EditorLine[] = [
    ...serverLines.filter((l) => !removedSet.has(l.drugId)),
    ...added.flatMap(stockLinesOf),
  ]
  const drugIds = new Set(lines.map((l) => l.drugId))
  const isServerLot = (l: EditorLine) => !addedSet.has(l.drugId) && savedByLot.has(l.lotId)

  const draftOf = (lotId: string): LotDraft => drafts[lotId] ?? savedByLot.get(lotId) ?? EMPTY_DRAFT
  const clearDrafts = (drugId: string) =>
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([lotId]) => !lines.some((l) => l.lotId === lotId && l.drugId === drugId))))

  const touch = (drugId: string) => {
    const name = lines.find((l) => l.drugId === drugId)?.drugName ?? stockRows.find((r) => r.drugId === drugId)?.drugName
    if (!name) return
    setRecent((r) => [{ drugId, drugName: name }, ...r.filter((x) => x.drugId !== drugId)].slice(0, 20))
  }

  /** Thêm thuốc; bỏ qua thuốc đã có. Trả số đã thêm và id thuốc chưa có lô nào ở chi nhánh (không thêm được). */
  const addDrugs = (ids: string[]) => {
    const fresh: string[] = []
    const noStock: string[] = []
    for (const id of new Set(ids)) {
      if (drugIds.has(id)) continue
      if (stockLinesOf(id).length === 0) {
        noStock.push(id)
        continue
      }
      fresh.push(id)
    }
    if (fresh.length) {
      setAdded((a) => [...a, ...fresh])
      // Thuốc server đã bỏ rồi thêm lại: số đếm cũ không còn nghĩa (sẽ chụp tồn lại).
      setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([lotId]) => !serverLines.some((l) => l.lotId === lotId && fresh.includes(l.drugId)))))
      setRecent((r) => [
        ...fresh.map((id) => ({ drugId: id, drugName: stockRows.find((x) => x.drugId === id)?.drugName ?? id })).reverse(),
        ...r.filter((x) => !fresh.includes(x.drugId)),
      ].slice(0, 20))
    }
    return { added: fresh.length, noStock }
  }

  const removeDrug = (drugId: string) => {
    clearDrafts(drugId)
    if (addedSet.has(drugId)) setAdded((a) => a.filter((x) => x !== drugId))
    else setRemoved((r) => (r.includes(drugId) ? r : [...r, drugId]))
    setRecent((r) => r.filter((x) => x.drugId !== drugId))
  }

  const setLot = (lotId: string, patch: Partial<LotDraft>) => {
    setDrafts((d) => ({ ...d, [lotId]: { ...draftOf(lotId), ...(d[lotId] ?? {}), ...patch } }))
    const drugId = lines.find((l) => l.lotId === lotId)?.drugId
    if (drugId) touch(drugId)
  }

  /**
   * Nhập từ Excel: thêm các thuốc chưa có rồi ghi số đếm + lý do theo lô.
   * Gọi addDrugs trước để bản nháp của thuốc thêm lại bị xoá TRƯỚC khi ghi số mới.
   * Ô Lý do trong file trống → GIỮ lý do người dùng đã có trên phiếu (chỉ với thuốc đã nằm trên phiếu).
   */
  const applyImport = (entries: { drugId: string; lotId: string; counted: number; reason: string }[]) => {
    const keptReason = new Map(entries.filter((e) => drugIds.has(e.drugId)).map((e) => [e.lotId, draftOf(e.lotId).reason]))
    addDrugs(entries.map((e) => e.drugId))
    setDrafts((d) => {
      const next = { ...d }
      for (const e of entries) next[e.lotId] = { counted: String(e.counted), reason: e.reason || (keptReason.get(e.lotId) ?? '') }
      return next
    })
  }

  const serverNote = count?.note ?? ''
  const serverDate = count ? toLocalInput(count.countDate) : openedAt
  const noteValue = note ?? serverNote
  const dateValue = countDate ?? serverDate
  const reasonValue = reason ?? count?.reason ?? DEFAULT_ADJUSTMENT_REASON.STOCK_TAKE
  const serverCode = count?.code ?? ''
  const codeValue = code ?? serverCode
  // Phiếu đã lưu: xoá trắng ô mã = giữ mã cũ (server không nhận mã rỗng).
  const codeChanged = codeValue.trim() !== '' && codeValue.trim() !== serverCode

  /** Lô có số khác bản server (lô server) hoặc đã gõ gì đó (lô thuốc mới). */
  const changedLots = lines.filter((l) => {
    const d = draftOf(l.lotId)
    return isServerLot(l) ? !sameDraft(d, savedByLot.get(l.lotId)!) : d.counted.trim() !== '' || d.reason.trim() !== ''
  })

  const dirty =
    added.length > 0 || removed.length > 0 || changedLots.length > 0 || codeChanged ||
    noteValue.trim() !== serverNote.trim() || dateValue !== serverDate

  const toCreateInput = (forBranch: string): CreateStockCountInput => ({
    code: codeValue.trim() || undefined,
    branchId: forBranch,
    countDate: vnLocalInputToIso(dateValue),
    note: noteValue.trim() || undefined,
    reason: isRealDomain('stock-count') ? reasonValue.trim() || undefined : undefined,
    drugIds: added,
    lines: changedLots.map((l) => toInput(l.lotId, draftOf(l.lotId))),
  })

  const toUpdateInput = (): UpdateStockCountInput => ({
    code: codeChanged ? codeValue.trim() : undefined,
    removeDrugIds: removed.length ? removed : undefined,
    addDrugIds: added.length ? added : undefined,
    lines: changedLots.length ? changedLots.map((l) => toInput(l.lotId, draftOf(l.lotId))) : undefined,
    note: noteValue.trim() !== serverNote.trim() ? noteValue : undefined,
    countDate: dateValue !== serverDate ? vnLocalInputToIso(dateValue) : undefined,
  })

  /** Sau khi lưu: bản server mới là chuẩn, bỏ mọi thay đổi cục bộ (giữ "Kiểm gần đây"). */
  const resetLocal = () => {
    setAdded([])
    setRemoved([])
    setDrafts({})
    setNote(null)
    setCode(null)
    setCountDate(null)
    setReason(null)
  }

  /** Bản nháp tự lưu (useDocDraft): mọi thay đổi cục bộ (không gồm "Kiểm gần đây"). */
  const draftSnapshot: StockCountDraftSnapshot = { added, removed, drafts, note, code, countDate, reason }
  const restoreDraft = (s: StockCountDraftSnapshot) => {
    setAdded(s.added ?? [])
    setRemoved(s.removed ?? [])
    setDrafts(s.drafts ?? {})
    setNote(s.note ?? null)
    setCode(s.code ?? null)
    setCountDate(s.countDate ?? null)
    setReason(s.reason ?? null)
  }

  return {
    lines, draftOf, addDrugs, removeDrug, setLot, applyImport, stockRows, stockLoading, hasDrug: (id: string) => drugIds.has(id),
    note: noteValue, setNote, reason: reasonValue, setReason, code: codeValue, setCode, countDate: dateValue, setCountDate,
    recent, dirty, toCreateInput, toUpdateInput, resetLocal, draftSnapshot, restoreDraft,
  }
}
export type StockCountEditor = ReturnType<typeof useStockCountEditor>
