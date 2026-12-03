import { useMemo, useState } from 'react'
import type { CreateStockTransferInput, StockRow, StockTransferDetail } from '@/api/contract'
import { useDocStockRows } from '@/api/hooks/use-doc-stock-rows'
import { usableLots, type LotRules } from '@/components/stock-doc/stock-doc-lot-groups'
import { useTransferLineInfo } from '../components/use-transfer-line-info'

/** Phiếu điều chuyển KHÔNG chuyển lô hết hạn (BE `assertBatchShippable`); lô khoá/thu hồi đã bị loại ở nguồn tồn. */
const RULES: LotRules = { allowExpired: false }

/** Một dòng phiếu = một lô. Mỗi lô chỉ xuất hiện MỘT lần (BE từ chối trùng lô). */
export type EditorLine = { drugId: string; lotId: string; qty: number }

export type Header = { toBranchId: string; note: string }

/** Dòng đã dựng sẵn để vẽ bảng. `onHand` null = chưa tra được lô (tồn chưa tải / lô không còn khả dụng). */
export type ViewLine = EditorLine & {
  index: number
  drugCode: string
  drugName: string
  unitName: string
  lotNumber: string
  expDate: string
  onHand: number | null
  /** Vượt tồn lô, hoặc lô không còn khả dụng (hết tồn / hết hạn / bị khoá). */
  over: boolean
  /** Lô khác của cùng hàng còn chọn được (để đổi lô). */
  options: { lotId: string; lotNumber: string; expDate: string; onHand: number }[]
}

export type TransferDraftSnapshot = { headerPatch: Partial<Header>; localLines: EditorLine[] | null }

const lineKey = (l: EditorLine) => `${l.drugId}|${l.lotId}`

/** Cộng `qty` vào dòng cùng lô, chưa có thì chèn ngay sau dòng cuối của cùng hàng (không có thì cuối phiếu). */
function put(lines: EditorLine[], drugId: string, lotId: string, qty: number): EditorLine[] {
  const at = lines.findIndex((l) => l.lotId === lotId)
  if (at >= 0) return lines.map((l, i) => (i === at ? { ...l, qty: l.qty + qty } : l))
  let last = -1
  lines.forEach((l, i) => { if (l.drugId === drugId) last = i })
  const next = [...lines]
  next.splice(last >= 0 ? last + 1 : next.length, 0, { drugId, lotId, qty })
  return next
}

/**
 * FEFO tự động: rải `n` vào các lô còn xuất được của hàng theo HSD tăng dần, trên phần tồn CÒN LẠI sau các dòng đang có
 * (tách nhiều dòng lô khi vượt tồn một lô). `left` = phần không còn lô nào nhận (hết tồn).
 */
export function allocateFefo(lines: EditorLine[], stockRows: StockRow[], drugId: string, n: number) {
  const lots = usableLots(stockRows, drugId, RULES)
  const used = new Map<string, number>()
  for (const l of lines) used.set(l.lotId, (used.get(l.lotId) ?? 0) + l.qty)
  let next = lines
  let rest = n
  for (const lot of lots) {
    if (rest <= 0) break
    const take = Math.min(Math.max(0, (lot.onHand ?? 0) - (used.get(lot.lotId) ?? 0)), rest)
    if (take <= 0) continue
    next = put(next, drugId, lot.lotId, take)
    rest -= take
  }
  return { lines: next, left: rest, hasLot: lots.length > 0 }
}

/**
 * Tách lô khi một dòng vượt tồn lô của nó (gọi khi gõ xong): dòng giữ tối đa `onHand`, phần dư rải FEFO sang lô khác
 * của cùng hàng; còn dư sau khi hết lô thì dồn lại dòng cuối của hàng (vẫn vượt tồn → tô đỏ, chặn lưu).
 */
export function splitOverflow(lines: EditorLine[], stockRows: StockRow[], index: number): EditorLine[] {
  const line = lines[index]
  const onHand = line ? stockRows.find((r) => r.lot.id === line.lotId)?.qtyOnHand : undefined
  if (!line || !onHand || line.qty <= onHand) return lines
  const clamped = lines.map((l, i) => (i === index ? { ...l, qty: onHand } : l))
  const r = allocateFefo(clamped, stockRows, line.drugId, line.qty - onHand)
  if (r.left <= 0) return r.lines
  let last = -1
  r.lines.forEach((l, i) => { if (l.drugId === line.drugId) last = i })
  return r.lines.map((l, i) => (i === last ? { ...l, qty: l.qty + r.left } : l))
}

/**
 * Bản nháp phía client của phiếu điều chuyển. `localLines` null = lấy theo phiếu server; lưu xong gọi `resetLocal()`.
 * Chi nhánh gửi cố định (chi nhánh đang chọn lúc mở trang / chi nhánh của phiếu).
 */
export function useTransferEditor(doc: StockTransferDetail | undefined, fromBranchId: string | null) {
  const docRows = useDocStockRows({ branchId: fromBranchId, domain: 'stock-transfer', basis: 'available', includeBlocked: false })
  const stockRows = docRows.data
  const infoOf = useTransferLineInfo()

  const server = useMemo(() => ({
    header: { toBranchId: doc?.toBranchId ?? '', note: doc?.note ?? '' } as Header,
    lines: (doc?.lines ?? []).map((l) => ({ drugId: l.drugId, lotId: l.lotId, qty: l.qtyInBase })) as EditorLine[],
  }), [doc])

  const [headerPatch, setHeaderPatch] = useState<Partial<Header>>({})
  const [localLines, setLocalLines] = useState<EditorLine[] | null>(null)
  const header: Header = { ...server.header, ...headerPatch }
  const lines = localLines ?? server.lines
  const setHeader = (patch: Partial<Header>) => setHeaderPatch((h) => ({ ...h, ...patch }))
  const update = (fn: (cur: EditorLine[]) => EditorLine[]) => setLocalLines((cur) => fn(cur ?? server.lines))

  const view: ViewLine[] = lines.map((l, index) => {
    const row = stockRows.find((r) => r.lot.id === l.lotId)
    const saved = doc?.lines.find((s) => s.lotId === l.lotId)
    const info = infoOf({ drugId: l.drugId, lotId: l.lotId, ...(saved ? { drugName: saved.drugName, lotNumber: saved.lotNumber, expDate: saved.expDate } : {}) })
    const onHand = row ? row.qtyOnHand : null
    const options = usableLots(stockRows, l.drugId, RULES).map((o) => ({ lotId: o.lotId, lotNumber: o.lotNumber, expDate: o.expDate, onHand: o.onHand ?? 0 }))
    const usable = options.some((o) => o.lotId === l.lotId)
    return {
      ...l,
      index,
      drugCode: row?.drugCode ?? saved?.drugCode ?? '',
      drugName: row?.drugName ?? info.drugName,
      unitName: row?.baseUnitName ?? '',
      lotNumber: row?.lot.lotNumber ?? info.lotNumber,
      expDate: row?.lot.expDate ?? info.expDate,
      onHand,
      // Tồn đã tải xong mà lô không còn trong danh sách xuất được → lô hết tồn / hết hạn / bị khoá: phải đổi lô.
      over: docRows.isLoading ? false : !usable || l.qty > (onHand ?? 0),
      options,
    }
  })

  /** Thêm `n` (mặc định 1) của hàng, FEFO tự rải. Trả phần không nhận được (`left`) và `hasLot` để báo lỗi. */
  const addDrug = (drugId: string, n = 1) => {
    const r = allocateFefo(lines, stockRows, drugId, n)
    if (r.left < n) setLocalLines(r.lines)
    return { left: r.left, hasLot: r.hasLot }
  }
  /** Số dòng phiếu sau khi thêm — để chặn trần 200 dòng trước khi ghi. */
  const projectedLines = (drugId: string, n = 1) => allocateFefo(lines, stockRows, drugId, n).lines.length

  /** Nhập Excel: CỘNG SL theo lô (`add`: lotId → SL), lô chưa có thì thêm dòng. */
  const addLotQty = (add: Record<string, number>) =>
    update((cur) => Object.entries(add).reduce((acc, [lotId, n]) => {
      const drugId = stockRows.find((r) => r.lot.id === lotId)?.drugId
      return drugId && n > 0 ? put(acc, drugId, lotId, n) : acc
    }, cur))

  const setQty = (index: number, qty: number) => update((cur) => cur.map((l, i) => (i === index ? { ...l, qty } : l)))
  /** Đổi lô một dòng; lô mới đã có dòng khác → gộp SL vào dòng đó (BE không nhận trùng lô). */
  const setLot = (index: number, lotId: string) =>
    update((cur) => {
      const line = cur[index]
      if (!line || line.lotId === lotId) return cur
      const other = cur.findIndex((l, i) => i !== index && l.lotId === lotId)
      if (other < 0) return cur.map((l, i) => (i === index ? { ...l, lotId } : l))
      return cur.flatMap((l, i) => (i === index ? [] : i === other ? [{ ...l, qty: l.qty + line.qty }] : [l]))
    })
  /** Gõ xong SL (rời ô): vượt tồn lô thì tự tách sang lô khác theo FEFO. Không tách lúc đang gõ để khỏi giật. */
  const commitQty = (index: number) => update((cur) => splitOverflow(cur, stockRows, index))
  const removeLine = (index: number) => update((cur) => cur.filter((_, i) => i !== index))

  const totalQty = lines.reduce((s, l) => s + l.qty, 0)
  const over = view.some((l) => l.over)
  const dirty = JSON.stringify(header) !== JSON.stringify(server.header) ||
    JSON.stringify(lines.map((l) => [lineKey(l), l.qty])) !== JSON.stringify(server.lines.map((l) => [lineKey(l), l.qty]))

  const toInput = (fromId: string): CreateStockTransferInput => ({
    fromBranchId: fromId,
    toBranchId: header.toBranchId,
    note: header.note.trim(),
    lines: lines.map((l) => ({ drugId: l.drugId, lotId: l.lotId, qtyInBase: l.qty })),
  })

  const resetLocal = () => {
    setHeaderPatch({})
    setLocalLines(null)
  }
  const draftSnapshot: TransferDraftSnapshot = { headerPatch, localLines }
  const restoreDraft = (s: TransferDraftSnapshot) => {
    setHeaderPatch(s.headerPatch ?? {})
    setLocalLines(s.localLines ?? null)
  }

  return {
    header, setHeader, lines, view, stockRows, stockLoading: docRows.isLoading,
    addDrug, projectedLines, addLotQty, setQty, commitQty, setLot, removeLine,
    totalQty, over, dirty, toInput, resetLocal, draftSnapshot, restoreDraft,
  }
}
export type TransferEditor = ReturnType<typeof useTransferEditor>
