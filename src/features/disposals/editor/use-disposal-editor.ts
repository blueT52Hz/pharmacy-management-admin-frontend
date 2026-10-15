import { useMemo, useState } from 'react'
import type { CreateDisposalInput, DisposalDetail, UpdateDisposalInput } from '@/api/contract'
import { useDisposalCosts } from '@/api/hooks/use-disposals'
import { useStock } from '@/api/hooks/use-stock'
import { buildGroups, spreadFefo, toQty, usableLots, type LotRules } from '@/components/stock-doc/stock-doc-lot-groups'
import { toLocalInput } from '@/lib/local-datetime-input'

/** `itemNotes`: ghi chú theo dòng hàng, drugId → ghi chú (nằm trong header để so "có thay đổi" chung). */
export type Header = { code: string; disposedAt: string; issuerId: string; note: string; itemNotes: Record<string, string> }

/** Phiếu hủy ĐƯỢC chọn lô hết hạn; HSD tăng dần nên lô hết hạn lên đầu, được rải trước. */
const RULES: LotRules = { allowExpired: true }

export type DisposalDraftSnapshot = { headerPatch: Partial<Header>; localQty: Record<string, string> | null; localIds: string[] | null }

const unique = (xs: string[]) => [...new Set(xs)]
/** Chỉ lô có SL > 0, khoá sắp xếp — để so "có thay đổi" không phụ thuộc thứ tự / ô '0'. */
const normQty = (q: Record<string, string>) =>
  JSON.stringify(
    Object.entries(q)
      .filter(([, v]) => toQty(v) > 0)
      .map(([k, v]) => [k, toQty(v)])
      .sort()
  )

/**
 * Bản nháp phía client của phiếu xuất hủy. Mọi giá trị local `null` = lấy theo bản server;
 * lưu xong gọi `resetLocal()` để bản server mới là chuẩn. Lưu = gửi TOÀN BỘ (PUT thay hết).
 */
export function useDisposalEditor(doc: DisposalDetail | undefined, branchId: string | null, meId: string, readOnly: boolean) {
  const { data: stockRows = [] } = useStock({ branchId })
  const { data: costs = {} } = useDisposalCosts(branchId)
  // Giờ mở trang — phiếu mới lấy làm thời gian xuất hủy mặc định.
  const [openedAt] = useState(() => toLocalInput(new Date().toISOString()))

  const server = useMemo(() => {
    const header: Header = {
      code: doc?.code ?? '',
      disposedAt: doc ? toLocalInput(doc.disposedAt) : openedAt,
      issuerId: doc?.issuerId ?? meId,
      note: doc?.note ?? '',
      itemNotes: doc?.itemNotes ?? {},
    }
    return {
      header,
      qty: Object.fromEntries((doc?.lines ?? []).map((l) => [l.lotId, String(l.qty)])) as Record<string, string>,
      drugIds: unique((doc?.lines ?? []).map((l) => l.drugId)),
    }
  }, [doc, meId, openedAt])

  const [headerPatch, setHeaderPatch] = useState<Partial<Header>>({})
  const [localQty, setLocalQty] = useState<Record<string, string> | null>(null)
  const [localIds, setLocalIds] = useState<string[] | null>(null)
  const header: Header = { ...server.header, ...headerPatch }
  const qty = localQty ?? server.qty
  const drugIds = localIds ?? server.drugIds

  const groups = buildGroups({ drugIds, savedLines: doc?.lines ?? [], stockRows, qty, costs, editable: !readOnly }, RULES)
  const groupOf = (drugId: string) => groups.find((g) => g.drugId === drugId)

  const setHeader = (patch: Partial<Header>) => setHeaderPatch((h) => ({ ...h, ...patch }))
  const patchQty = (patch: Record<string, string>) => setLocalQty((q) => ({ ...(q ?? server.qty), ...patch }))

  /** Tổng SL của một thuốc → rải vào các lô theo HSD tăng dần (ghi đè số từng lô). */
  const setTotal = (drugId: string, total: number) => {
    const lots = groupOf(drugId)?.lots ?? usableLots(stockRows, drugId, RULES)
    patchQty(spreadFefo(lots, total))
  }
  const setLotQty = (lotId: string, value: string) => patchQty({ [lotId]: value })
  /** Ghi chú dòng hàng; chuỗi rỗng = xoá ghi chú. */
  const setItemNote = (drugId: string, value: string) => {
    const rest = Object.fromEntries(Object.entries(header.itemNotes).filter(([id]) => id !== drugId))
    setHeader({ itemNotes: value.trim() ? { ...rest, [drugId]: value } : rest })
  }

  /**
   * Thêm thuốc với SL `totals[id]` (KiotViet mặc định 1). Thuốc đã có → CỘNG thêm (quét mã lần nữa = +1).
   * Trả id thuốc không còn lô tồn nào (kể cả lô hết hạn).
   */
  const addDrugs = (totals: Record<string, number>) => {
    const noStock: string[] = []
    const add: string[] = []
    const nextQty: Record<string, string> = {}
    for (const [id, n] of Object.entries(totals)) {
      const existing = groupOf(id)
      const lots = existing?.lots ?? usableLots(stockRows, id, RULES)
      if (lots.length === 0) {
        noStock.push(id)
        continue
      }
      if (!existing && !drugIds.includes(id)) add.push(id)
      Object.assign(nextQty, spreadFefo(lots, (existing?.total ?? 0) + n))
    }
    if (add.length) setLocalIds([...drugIds, ...add])
    if (Object.keys(nextQty).length) patchQty(nextQty)
    return { added: add.length, noStock }
  }

  const removeDrug = (drugId: string) => {
    const lotIds = new Set(groupOf(drugId)?.lots.map((l) => l.lotId))
    setLocalIds(drugIds.filter((x) => x !== drugId))
    setLocalQty(Object.fromEntries(Object.entries(qty).filter(([lotId]) => !lotIds.has(lotId))))
    if (header.itemNotes[drugId]) setItemNote(drugId, '')
  }

  const lines = groups.flatMap((g) => g.lots.filter((l) => l.qty > 0).map((l) => ({ lotId: l.lotId, qty: l.qty })))
  const totalValue = groups.reduce((s, g) => s + g.value, 0)
  const over = groups.some((g) => g.over)
  // Phiếu đã lưu: xoá trắng ô mã = giữ mã cũ.
  const codeChanged = header.code.trim() !== '' && header.code.trim() !== server.header.code
  const dirty =
    JSON.stringify({ ...header, code: '' }) !== JSON.stringify({ ...server.header, code: '' }) ||
    codeChanged ||
    normQty(qty) !== normQty(server.qty) ||
    JSON.stringify(drugIds) !== JSON.stringify(server.drugIds)

  const body = {
    disposedAt: new Date(header.disposedAt).toISOString(),
    issuerId: header.issuerId,
    note: header.note.trim() || undefined,
    // Server cũng lọc lại theo dòng còn trong phiếu; gửi cả object cho đơn giản.
    itemNotes: Object.keys(header.itemNotes).length ? header.itemNotes : undefined,
    lines,
  }
  const toCreateInput = (forBranch: string): CreateDisposalInput => ({
    ...body,
    code: header.code.trim() || undefined,
    branchId: forBranch,
  })
  const toUpdateInput = (): UpdateDisposalInput => ({ ...body, code: codeChanged ? header.code.trim() : undefined })

  /** Sau khi lưu: bản server mới là chuẩn, bỏ mọi thay đổi cục bộ. */
  const resetLocal = () => {
    setHeaderPatch({})
    setLocalQty(null)
    setLocalIds(null)
  }

  /** Bản nháp tự lưu (useDocDraft): chỉ các bản vá cục bộ trên dữ liệu server. */
  const draftSnapshot: DisposalDraftSnapshot = { headerPatch, localQty, localIds }
  const restoreDraft = (s: DisposalDraftSnapshot) => {
    setHeaderPatch(s.headerPatch ?? {})
    setLocalQty(s.localQty ?? null)
    setLocalIds(s.localIds ?? null)
  }

  return {
    header, setHeader, groups, stockRows, setTotal, setLotQty, setItemNote, addDrugs, removeDrug,
    hasDrug: (id: string) => drugIds.includes(id),
    lines, totalValue, over, dirty, toCreateInput, toUpdateInput, resetLocal, draftSnapshot, restoreDraft,
  }
}
export type DisposalEditor = ReturnType<typeof useDisposalEditor>
