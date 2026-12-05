import { useMemo, useState } from 'react'
import type { BatchStatus, CreatePurchaseReturnInput, PurchaseReturnDetail, SupplierPaymentMethod, UpdatePurchaseReturnInput } from '@/api/contract'
import { usePurchaseReturnCosts, useReturnableReceipt } from '@/api/hooks/use-purchase-returns'
import type { BeLotDrugResolver } from '@/api/adapters/be-adjustment-payload'
import { DEFAULT_ADJUSTMENT_REASON } from '@/api/adapters/be-adjustment-adapter'
import { useDocStockRows } from '@/api/hooks/use-doc-stock-rows'
import { useStockScreenRows } from '@/api/hooks/use-stock-batches'
import { isRealDomain } from '@/api/real-domains'
import type { AmountValueType } from '@/lib/goods-receipt-amounts'
import { toLocalInput } from '@/lib/local-datetime-input'
import { proRataRefund, purchaseReturnAmounts } from '@/lib/purchase-return-amounts'
import { spreadFefo, toQty, type EditorLot } from '@/components/stock-doc/stock-doc-lot-groups'
import { groupsFromReceipt, groupsFromSaved, groupsFromStock } from './purchase-return-groups'
import { isoToVnLocalInput, vnLocalInputToIso } from '@/lib/vn-time'

export type PrHeader = {
  code: string; returnedAt: string; returnerId: string; supplierId: string; note: string
  itemNotes: Record<string, string>; discountType: AmountValueType; discountValue: number
  supplierPaid: number; payMethod: SupplierPaymentMethod
  /** Chế độ BE: lý do trả hàng (bắt buộc ≤1000). Mock bỏ qua. */
  reason: string
  /** Chi phí hoàn lại người dùng sửa tay: expenseTypeId → VND. Không có = mặc định theo tỷ lệ. */
  refundOverrides: Record<string, number>
}
/** Bản vá cục bộ trên dữ liệu server; null = lấy theo server. Cũng là bản nháp tự lưu. */
export type PrDraftSnapshot = { header: Partial<PrHeader>; qty: Record<string, string> | null; drugIds: string[] | null; prices: Record<string, string> | null }
const EMPTY_LOCAL: PrDraftSnapshot = { header: {}, qty: null, drugIds: null, prices: null }

const unique = (xs: string[]) => [...new Set(xs)]
const normQty = (q: Record<string, string>) =>
  JSON.stringify(Object.entries(q).filter(([, v]) => toQty(v) > 0).map(([k, v]) => [k, toQty(v)]).sort())
const keyOf = (l: { goodsReceiptLineId?: string; lotId: string }) => l.goodsReceiptLineId ?? l.lotId

/** State phiếu trả hàng nhập. `receiptId` có = trả theo phiếu nhập. Lưu = gửi TOÀN BỘ (PUT thay hết). */
export function usePurchaseReturnEditor(opts: { doc?: PurchaseReturnDetail; branchId: string | null; meId: string; readOnly: boolean; receiptId?: string }) {
  const { doc, branchId, meId, readOnly, receiptId } = opts
  // BE: trả nhanh chọn theo lô BE (tồn khả dụng, gồm lô khoá/thu hồi — Q5), giá vốn = bình quân importPrice lô.
  const beMode = isRealDomain('purchase-return')
  const docRows = useDocStockRows({ branchId: receiptId ? null : branchId, domain: 'purchase-return', basis: 'available', includeBlocked: true })
  const stockRows = docRows.data
  const mockCosts = usePurchaseReturnCosts(receiptId ? null : branchId).data
  const costs = docRows.costs ?? mockCosts ?? {}
  // Cùng cache với useDocStockRows (không gọi thêm): lấy trạng thái lô để hiện badge.
  const beBatches = useStockScreenRows({ branchId: beMode && !receiptId ? branchId : null, inStockOnly: true }).data
  const lotStatus = useMemo(() => {
    const out: Record<string, BatchStatus> = {}
    for (const r of beBatches ?? []) if (r.be && r.be.status !== 'AVAILABLE') out[r.lot.id] = r.be.status
    return out
  }, [beBatches])
  const returnable = useReturnableReceipt(readOnly ? undefined : receiptId)
  const [openedAt] = useState(() => isoToVnLocalInput(new Date()))

  const server = useMemo(() => {
    const header: PrHeader = {
      code: doc?.code ?? '', returnedAt: doc ? toLocalInput(doc.returnedAt) : openedAt, returnerId: doc?.returnerId ?? meId,
      supplierId: doc?.supplierId ?? returnable.data?.supplierId ?? '', note: doc?.note ?? '', itemNotes: doc?.itemNotes ?? {},
      discountType: doc?.discountType ?? 'vnd', discountValue: doc?.discountValue ?? 0, supplierPaid: doc?.supplierPaid ?? 0,
      payMethod: doc?.payMethod ?? 'cash',
      reason: doc?.reason ?? (beMode ? DEFAULT_ADJUSTMENT_REASON.RETURN_TO_SUPPLIER : ''),
      refundOverrides: Object.fromEntries((doc?.refundExpenses ?? []).map((e) => [e.expenseTypeId, e.amount])),
    }
    const lines = doc?.lines ?? []
    return {
      header,
      qty: Object.fromEntries(lines.map((l) => [keyOf(l), String(l.qty)])) as Record<string, string>,
      drugIds: unique(lines.map((l) => l.drugId)),
      prices: Object.fromEntries(lines.map((l) => [l.drugId, String(l.returnPrice)])) as Record<string, string>,
    }
  }, [doc, meId, openedAt, returnable.data?.supplierId, beMode])

  const [local, setLocal] = useState<PrDraftSnapshot>(EMPTY_LOCAL)
  const header: PrHeader = { ...server.header, ...local.header }
  const qty = local.qty ?? server.qty
  const drugIds = local.drugIds ?? server.drugIds
  const prices = local.prices ?? server.prices

  const groups = readOnly
    ? groupsFromSaved(doc?.lines ?? [], prices, qty)
    : receiptId
      ? (returnable.data ? groupsFromReceipt(returnable.data, qty, prices) : [])
      : groupsFromStock({ drugIds, saved: doc?.lines ?? [], stockRows, costs, qty, prices, lotStatus })

  const setHeader = (patch: Partial<PrHeader>) => setLocal((s) => ({ ...s, header: { ...s.header, ...patch } }))
  const patchQty = (patch: Record<string, string>) => setLocal((s) => ({ ...s, qty: { ...(s.qty ?? server.qty), ...patch } }))
  const setLotQty = (key: string, value: string) => patchQty({ [key]: value })
  const setPrice = (drugId: string, value: number) =>
    setLocal((s) => ({ ...s, prices: { ...(s.prices ?? server.prices), [drugId]: String(Math.max(0, Math.round(value))) } }))
  const setItemNote = (drugId: string, value: string) => {
    const rest = Object.fromEntries(Object.entries(header.itemNotes).filter(([id]) => id !== drugId))
    setHeader({ itemNotes: value.trim() ? { ...rest, [drugId]: value } : rest })
  }

  /** Lô để rải FEFO của thuốc: theo nhóm đang có trên phiếu, không thì lô tồn > 0 của chi nhánh. spreadFefo chỉ đọc lotId + onHand; khoá ô trả nhanh = id lô. */
  const spreadLotsOf = (drugId: string) => {
    const g = groups.find((x) => x.drugId === drugId)
    const lots = (g
      ? g.lots.map((l) => ({ lotId: l.key, onHand: l.max }))
      : stockRows.filter((r) => r.drugId === drugId && r.qtyOnHand > 0)
        .sort((a, b) => a.lot.expDate.localeCompare(b.lot.expDate))
        .map((r) => ({ lotId: r.lot.id, onHand: r.qtyOnHand }))) as EditorLot[]
    return { g, lots }
  }
  /** Số dòng LÔ MỚI nếu cộng `totals` (drugId → SL) vào phiếu — chặn vượt 200 dòng như Xuất huỷ/Xuất dùng (+1 vào hàng đã có vẫn có thể sang lô mới). */
  const projectedAddLines = (totals: Record<string, number>) => {
    let added = 0
    for (const [id, n] of Object.entries(totals)) {
      const { g, lots } = spreadLotsOf(id)
      if (lots.length === 0) continue
      const after = Object.values(spreadFefo(lots, (g?.total ?? 0) + n)).filter((v) => toQty(v) > 0).length
      added += Math.max(0, after - (g ? g.lots.filter((l) => l.qty > 0).length : 0))
    }
    return added
  }

  /** Trả nhanh: chọn thuốc = +1 rải theo HSD tăng dần (như Xuất huỷ). false = thuốc không còn lô tồn. */
  const addDrug = (drugId: string) => {
    const { g, lots } = spreadLotsOf(drugId)
    if (lots.length === 0) return false
    if (!drugIds.includes(drugId)) setLocal((s) => ({ ...s, drugIds: [...(s.drugIds ?? server.drugIds), drugId] }))
    patchQty(spreadFefo(lots, (g?.total ?? 0) + 1))
    return true
  }
  /**
   * Nhập Excel (trả nhanh): CỘNG thêm SL theo lô (`add`: lotId → SL), thêm các thuốc chưa có vào phiếu, ghi giá trả lại / ghi chú theo hàng.
   * Ghi bằng updater để không phụ thuộc state cũ; khoá ô trả nhanh = id lô.
   */
  const addLotQty = (add: Record<string, number>, ids: string[], extra: { prices?: Record<string, number>; notes?: Record<string, string> } = {}) =>
    setLocal((s) => {
      const base = s.qty ?? server.qty
      const qtyNext = { ...base }
      for (const [lotId, n] of Object.entries(add)) qtyNext[lotId] = String(toQty(base[lotId]) + n)
      const cur = s.drugIds ?? server.drugIds
      // Giá trả lại / ghi chú trong file ghi đè giá / ghi chú cũ của đúng hàng đó.
      const priceNext = { ...(s.prices ?? server.prices), ...Object.fromEntries(Object.entries(extra.prices ?? {}).map(([id, v]) => [id, String(v)])) }
      const notes = extra.notes ?? {}
      const headerNext = Object.keys(notes).length ? { ...s.header, itemNotes: { ...(s.header.itemNotes ?? server.header.itemNotes), ...notes } } : s.header
      return { ...s, header: headerNext, qty: qtyNext, prices: priceNext, drugIds: [...cur, ...ids.filter((id) => !cur.includes(id))] }
    })
  const removeDrug = (drugId: string) => {
    const keys = new Set(groups.find((g) => g.drugId === drugId)?.lots.map((l) => l.key))
    setLocal((s) => ({ ...s, drugIds: drugIds.filter((x) => x !== drugId), qty: Object.fromEntries(Object.entries(qty).filter(([k]) => !keys.has(k))) }))
    if (header.itemNotes[drugId]) setItemNote(drugId, '')
  }

  const goodsAmount = groups.reduce((s, g) => s + g.value, 0)
  // Chi phí hoàn lại: mặc định theo tỷ lệ tiền hàng trả / phiếu gốc, không vượt phần còn hoàn được.
  const refundRows = (returnable.data?.expenses ?? []).map((e) => ({
    ...e,
    amount: header.refundOverrides[e.expenseTypeId]
      ?? Math.min(e.remaining, proRataRefund(e.receivedAmount, goodsAmount, returnable.data?.goodsAmount ?? 0)),
  }))
  const lines = groups.flatMap((g) => g.lots.filter((l) => l.qty > 0).map((l) => ({
    lotId: l.lotId, qty: l.qty, returnPrice: g.returnPrice, goodsReceiptLineId: l.goodsReceiptLineId,
  })))
  const amounts = purchaseReturnAmounts({
    lines, discountType: header.discountType, discountValue: header.discountValue, refundExpenses: refundRows, supplierPaid: header.supplierPaid,
  })

  const codeChanged = header.code.trim() !== '' && header.code.trim() !== server.header.code
  const dirty =
    JSON.stringify({ ...header, code: '' }) !== JSON.stringify({ ...server.header, code: '' }) || codeChanged ||
    normQty(qty) !== normQty(server.qty) || JSON.stringify(drugIds) !== JSON.stringify(server.drugIds) ||
    JSON.stringify(prices) !== JSON.stringify(server.prices)

  const body = {
    supplierId: header.supplierId, goodsReceiptId: receiptId, returnerId: header.returnerId,
    returnedAt: vnLocalInputToIso(header.returnedAt), note: header.note.trim() || undefined,
    itemNotes: Object.keys(header.itemNotes).length ? header.itemNotes : undefined,
    discountType: header.discountType, discountValue: header.discountValue,
    refundExpenses: refundRows.map((e) => ({ expenseTypeId: e.expenseTypeId, amount: e.amount })),
    supplierPaid: header.supplierPaid, payMethod: header.payMethod, lines,
    reason: beMode ? header.reason.trim() || undefined : undefined,
  }
  // BE: lô → thuốc để ghi chú theo thuốc thành `reason` dòng lô (R8).
  const drugOf: BeLotDrugResolver = (lotId) => groups.find((g) => g.lots.some((l) => l.lotId === lotId))?.drugId
  const toCreateInput = (forBranch: string): CreatePurchaseReturnInput & { drugOf: BeLotDrugResolver } =>
    ({ ...body, code: header.code.trim() || undefined, branchId: forBranch, drugOf })
  const toUpdateInput = (): UpdatePurchaseReturnInput => ({ ...body, code: codeChanged ? header.code.trim() : undefined })

  /** Sao chép phiếu khác: điền NCC, giảm giá, ghi chú, SL và giá theo cùng khoá dòng. */
  const applyCopy = (src: PurchaseReturnDetail) => setLocal({
    header: { supplierId: src.supplierId, discountType: src.discountType, discountValue: src.discountValue, note: src.note ?? '', itemNotes: src.itemNotes ?? {} },
    qty: Object.fromEntries(src.lines.map((l) => [keyOf(l), String(l.qty)])),
    drugIds: unique(src.lines.map((l) => l.drugId)),
    prices: Object.fromEntries(src.lines.map((l) => [l.drugId, String(l.returnPrice)])),
  })

  return {
    beMode, drugOf, header, setHeader, groups, stockRows, stockLoading: docRows.isLoading, projectedAddLines, setLotQty, setPrice, setItemNote, addDrug, addLotQty, removeDrug, applyCopy,
    returnable, refundRows, amounts, lines, over: groups.some((g) => g.over), dirty, toCreateInput, toUpdateInput,
    resetLocal: () => setLocal(EMPTY_LOCAL), draftSnapshot: local, restoreDraft: (s: PrDraftSnapshot) => setLocal(s),
  }
}
export type PurchaseReturnEditor = ReturnType<typeof usePurchaseReturnEditor>
