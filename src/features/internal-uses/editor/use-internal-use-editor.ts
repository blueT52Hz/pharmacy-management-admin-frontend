import { useMemo, useState } from 'react'
import type { CreateInternalUseInput, InternalUseDetail, UpdateInternalUseInput } from '@/api/contract'
import { useInternalUseCosts } from '@/api/hooks/use-internal-uses'
import { useDocStockRows } from '@/api/hooks/use-doc-stock-rows'
import { isRealDomain } from '@/api/real-domains'
import { DEFAULT_ADJUSTMENT_REASON } from '@/api/adapters/be-adjustment-adapter'
import { toLocalInput } from '@/lib/local-datetime-input'
import { buildGroups, countAddedLotLines, spreadFefo, toQty, usableLots, type LotRules } from '@/components/stock-doc/stock-doc-lot-groups'
import { isoToVnLocalInput, vnLocalInputToIso } from '@/lib/vn-time'

export type Header = {
  code: string; usedAt: string; typeId: string; issuerId: string; receiverId: string; note: string
  /** Chế độ BE: lý do xuất (bắt buộc ≤1000). Mock: '' và không gửi. */
  reason: string
}
export const REASON_MAX = 1000

/** Phiếu nội bộ KHÔNG được xuất lô hết hạn. */
const RULES: LotRules = { allowExpired: false }

export type InternalUseDraftSnapshot = { headerPatch: Partial<Header>; localQty: Record<string, string> | null; localIds: string[] | null }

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
 * Bản nháp phía client của phiếu xuất dùng nội bộ. Mọi giá trị local `null` = lấy theo bản server;
 * lưu xong gọi `resetLocal()` để bản server mới là chuẩn. Lưu = gửi TOÀN BỘ (PUT thay hết).
 */
export function useInternalUseEditor(doc: InternalUseDetail | undefined, branchId: string | null, meId: string, readOnly: boolean) {
  const real = isRealDomain('internal-use')
  // BE (R3): lô BE khả dụng (trừ phần giữ), bỏ lô khoá/thu hồi; giá vốn tạm tính = bình quân importPrice của lô.
  const { data: stockRows, costs: beCosts, isLoading: stockLoading } = useDocStockRows({ branchId, domain: 'internal-use', basis: 'available', includeBlocked: false })
  const { data: mockCosts = {} } = useInternalUseCosts(branchId)
  const costs = beCosts ?? mockCosts
  // Giờ mở trang — phiếu mới lấy làm thời gian xuất mặc định.
  const [openedAt] = useState(() => isoToVnLocalInput(new Date()))

  const server = useMemo(() => {
    const header: Header = {
      code: doc?.code ?? '',
      usedAt: doc ? toLocalInput(doc.usedAt) : openedAt,
      typeId: doc?.typeId ?? '',
      issuerId: doc?.issuerId ?? meId,
      receiverId: doc?.receiverId ?? '',
      note: doc?.note ?? '',
      reason: real ? (doc?.reason ?? DEFAULT_ADJUSTMENT_REASON.OTHER) : '',
    }
    return {
      header,
      qty: Object.fromEntries((doc?.lines ?? []).map((l) => [l.lotId, String(l.qty)])) as Record<string, string>,
      drugIds: unique((doc?.lines ?? []).map((l) => l.drugId)),
    }
  }, [doc, meId, openedAt, real])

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

  /** Tổng SL của một thuốc → rải FEFO vào các lô (ghi đè số từng lô). */
  const setTotal = (drugId: string, total: number) => {
    const lots = groupOf(drugId)?.lots ?? usableLots(stockRows, drugId, RULES)
    patchQty(spreadFefo(lots, total))
  }
  const setLotQty = (lotId: string, value: string) => patchQty({ [lotId]: value })

  /**
   * Thêm thuốc với SL `totals[id]` (KiotViet mặc định 1). Thuốc đã có → CỘNG thêm (quét mã lần nữa = +1).
   * Trả id thuốc không còn lô xuất được (hết tồn / chỉ còn lô hết hạn).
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

  /** Nhập Excel: CỘNG thêm SL theo lô (`add`: lotId → SL) và thêm các thuốc chưa có vào phiếu. Ghi bằng updater để không phụ thuộc state cũ. */
  const addLotQty = (add: Record<string, number>, ids: string[]) => {
    setLocalQty((q) => {
      const base = q ?? server.qty
      const next = { ...base }
      for (const [lotId, n] of Object.entries(add)) next[lotId] = String(toQty(base[lotId]) + n)
      return next
    })
    setLocalIds((cur) => {
      const base = cur ?? server.drugIds
      return [...base, ...ids.filter((id) => !base.includes(id))]
    })
  }

  const removeDrug = (drugId: string) => {
    const lotIds = new Set(groupOf(drugId)?.lots.map((l) => l.lotId))
    setLocalIds(drugIds.filter((x) => x !== drugId))
    setLocalQty(Object.fromEntries(Object.entries(qty).filter(([lotId]) => !lotIds.has(lotId))))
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
    usedAt: vnLocalInputToIso(header.usedAt),
    typeId: header.typeId || undefined,
    issuerId: header.issuerId,
    receiverId: header.receiverId || undefined,
    note: header.note.trim() || undefined,
    lines,
  }
  // BE chỉ nhận branchId/reason/note/lines (payload adapter lọc phần còn lại); mock không có `reason`.
  const reasonInvalid = real && (header.reason.trim() === '' || header.reason.length > REASON_MAX)
  const toCreateInput = (forBranch: string): CreateInternalUseInput => ({
    ...body,
    code: header.code.trim() || undefined,
    reason: real ? header.reason.trim() : undefined,
    branchId: forBranch,
  })
  const toUpdateInput = (): UpdateInternalUseInput => ({ ...body, code: codeChanged ? header.code.trim() : undefined })

  /** Sau khi lưu: bản server mới là chuẩn, bỏ mọi thay đổi cục bộ. */
  const resetLocal = () => {
    setHeaderPatch({})
    setLocalQty(null)
    setLocalIds(null)
  }

  /** Bản nháp tự lưu (useDocDraft): chỉ các bản vá cục bộ trên dữ liệu server. */
  const draftSnapshot: InternalUseDraftSnapshot = { headerPatch, localQty, localIds }
  const restoreDraft = (s: InternalUseDraftSnapshot) => {
    setHeaderPatch(s.headerPatch ?? {})
    setLocalQty(s.localQty ?? null)
    setLocalIds(s.localIds ?? null)
  }

  return {
    header, setHeader, groups, stockRows, stockLoading, setTotal, setLotQty, addDrugs, addLotQty, removeDrug,
    hasDrug: (id: string) => drugIds.includes(id),
    lines, projectedAddLines: (totals: Record<string, number>) => countAddedLotLines(groups, stockRows, RULES, totals), totalValue, over, dirty, reasonInvalid, toCreateInput, toUpdateInput, resetLocal, draftSnapshot, restoreDraft,
  }
}
export type InternalUseEditor = ReturnType<typeof useInternalUseEditor>
