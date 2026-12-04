import { store } from '@/mocks/store'
import {
  LEDGER_DQG_REASON_LABELS,
  STOCK_LEDGER_TYPE_LABELS,
  type LedgerDocScreen,
  type LedgerDqgStatus,
  type StockLedgerType,
  type StockMovement,
} from '@/api/contract'

/**
 * Mô phỏng sổ kho BE (`/stock/movements*`) từ `store.stockMovements` của mock: gắn tồn lô/tồn thuốc chạy, loại hiển
 * thị, chứng từ gốc và trạng thái liên thông, rồi gom theo (chi nhánh, loại chứng từ, mã chứng từ, loại hiển thị).
 * Chỉ để chạy màn Sổ kho khi `stock` KHÔNG thật — xấp xỉ, không sao chép từng chi tiết của BE.
 */

export interface LedgerEntry {
  m: StockMovement
  ledgerType: StockLedgerType
  beRefType: string
  screen: LedgerDocScreen | null
  code: string | null
  /** Tồn lô / tồn thuốc (chi nhánh) ngay sau bút toán. */
  balanceAfter: number
  productBalanceAfter: number
  unitCost: number | null
  /** Mã nhóm chứng từ: tồn mẫu (`seed`/`opening`) được tách theo cụm hàng để không gom thành một phiếu khổng lồ. */
  groupRefId: string
  /** Dòng kiểm kho khớp hoàn toàn: đọc từ phiếu kiểm, KHÔNG có bút toán (không vào thẻ kho). */
  virtual?: boolean
  /** Chỉ phiếu kiểm kho. */
  systemQuantity?: number
  actualQuantity?: number
}

/** Loại chứng từ mock (có cả biến thể cầu nối BE: `be-order-hold`, `goods-receipt-cancel`…) → màn mở chứng từ. */
function screenOf(refType: string): LedgerDocScreen | null {
  if (refType.includes('goods')) return 'goods_receipt'
  if (refType.includes('order')) return 'sales_order'
  if (refType.includes('transfer')) return 'stock_transfer'
  if (refType.includes('disposal')) return 'disposal'
  if (refType.includes('internal')) return 'internal_use'
  if (refType.includes('purchase_return')) return 'purchase_return'
  if (refType.includes('stock_count') || refType.includes('adjustment'))
    return 'stock_count'
  return null
}

function beRefTypeOf(refType: string, screen: LedgerDocScreen | null): string {
  if (refType === 'opening' || refType === 'seed') return 'OPENING_STOCK'
  if (screen === 'goods_receipt') return 'GOODS_RECEIPT'
  if (screen === 'sales_order') return 'ORDER'
  if (screen === 'stock_transfer') return 'STOCK_TRANSFER'
  return 'STOCK_ADJUSTMENT'
}

function ledgerTypeOf(
  m: StockMovement,
  screen: LedgerDocScreen | null
): StockLedgerType {
  switch (m.type) {
    case 'receipt':
    case 'opening':
      return 'IMPORT'
    case 'sale':
      return 'SALE'
    case 'return':
      return 'RETURN_IN'
    case 'transfer_out':
      return 'TRANSFER_OUT'
    case 'transfer_in':
      return 'TRANSFER_IN'
    case 'disposal':
      return 'DISPOSE'
    case 'purchase_return':
      return 'RETURN_OUT'
    case 'internal_use':
      return 'INTERNAL_USE'
    case 'adjustment':
      return screen === 'internal_use' ? 'INTERNAL_USE' : 'STOCK_TAKE'
  }
}

function docCodeOf(
  screen: LedgerDocScreen | null,
  refId: string
): string | null {
  const lists: Record<LedgerDocScreen, { id: string; code: string }[]> = {
    goods_receipt: store.goodsReceipts,
    sales_order: store.salesOrders,
    stock_transfer: store.stockTransfers,
    stock_count: store.stockCounts,
    purchase_return: store.purchaseReturns,
    disposal: store.disposals,
    internal_use: store.internalUses,
  }
  return (screen && lists[screen].find((d) => d.id === refId)?.code) || null
}

const LABEL_PREFIX: Partial<Record<string, string>> = {
  goods_receipt: 'Phiếu nhập',
  sales_order: 'Hoá đơn',
  stock_transfer: 'Phiếu chuyển hàng',
  stock_count: 'Phiếu kiểm kho',
  disposal: 'Phiếu xuất huỷ',
  internal_use: 'Phiếu xuất dùng nội bộ',
  purchase_return: 'Phiếu trả hàng nhà cung cấp',
}

/** Số hàng tối đa mỗi phiếu "tồn mẫu" (seed/opening). */
const SEED_CHUNK = 8

/** Mọi bút toán đã làm giàu, CŨ → MỚI (tồn chạy tính theo thứ tự này), kèm dòng kiểm kho khớp (ảo). */
export function buildLedgerEntries(): LedgerEntry[] {
  const sorted = [...store.stockMovements].sort((a, b) =>
    a.occurredAt === b.occurredAt
      ? a.id.localeCompare(b.id)
      : a.occurredAt < b.occurredAt
        ? -1
        : 1
  )
  const drugOrder = new Map<string, number>()
  for (const m of sorted)
    if (!drugOrder.has(m.drugId)) drugOrder.set(m.drugId, drugOrder.size)
  const costOf = (branchId: string, drugId: string) =>
    store.drugCosts.find((c) => c.branchId === branchId && c.drugId === drugId)
      ?.avgCost ?? null
  const countLine = (countId: string, lotId: string, drugId: string) =>
    store.stockCountLines.find(
      (l) => l.countId === countId && l.lotId === lotId && l.drugId === drugId
    )

  const lotBalance = new Map<string, number>()
  const productBalance = new Map<string, number>()
  const real: LedgerEntry[] = sorted.map((m) => {
    const screen = screenOf(m.refType)
    const lotKey = `${m.branchId}|${m.lotId}`
    const prodKey = `${m.branchId}|${m.drugId}`
    const balanceAfter = (lotBalance.get(lotKey) ?? 0) + m.qtyDelta
    const productBalanceAfter = (productBalance.get(prodKey) ?? 0) + m.qtyDelta
    lotBalance.set(lotKey, balanceAfter)
    productBalance.set(prodKey, productBalanceAfter)
    const seed = m.refType === 'seed' || m.refType === 'opening'
    const line =
      screen === 'stock_count'
        ? countLine(m.refId, m.lotId, m.drugId)
        : undefined
    return {
      m,
      ledgerType: ledgerTypeOf(m, screen),
      beRefType: beRefTypeOf(m.refType, screen),
      screen,
      code: docCodeOf(screen, m.refId),
      balanceAfter,
      productBalanceAfter,
      unitCost: costOf(m.branchId, m.drugId),
      groupRefId: seed
        ? `${m.refId}-${Math.floor((drugOrder.get(m.drugId) ?? 0) / SEED_CHUNK)}`
        : m.refId,
      ...(screen === 'stock_count'
        ? {
            systemQuantity: line?.systemQty ?? balanceAfter - m.qtyDelta,
            actualQuantity: line?.countedQty ?? balanceAfter,
          }
        : {}),
    }
  })

  // Kiểm kho khớp hoàn toàn: phiếu đã chốt, dòng đã đếm và bằng tồn hệ thống → dòng ảo (như BE, không ghi bút toán).
  const virtual: LedgerEntry[] = []
  for (const c of store.stockCounts) {
    if (c.status !== 'completed') continue
    for (const l of store.stockCountLines) {
      if (
        l.countId !== c.id ||
        l.countedQty === null ||
        l.countedQty !== l.systemQty
      )
        continue
      virtual.push({
        m: {
          id: `virt-${l.id}`,
          branchId: c.branchId,
          drugId: l.drugId,
          lotId: l.lotId,
          type: 'adjustment',
          qtyDelta: 0,
          refType: 'stock_count',
          refId: c.id,
          occurredAt: c.completedAt ?? c.countDate,
          createdBy: c.completedBy ?? c.createdBy,
        },
        ledgerType: 'STOCK_TAKE',
        beRefType: 'STOCK_ADJUSTMENT',
        screen: 'stock_count',
        code: c.code,
        balanceAfter: l.systemQty,
        productBalanceAfter: l.systemQty,
        unitCost: costOf(c.branchId, l.drugId),
        groupRefId: c.id,
        virtual: true,
        systemQuantity: l.systemQty,
        actualQuantity: l.countedQty,
      })
    }
  }
  return [...real, ...virtual].sort((a, b) =>
    a.m.occurredAt === b.m.occurredAt
      ? 0
      : a.m.occurredAt < b.m.occurredAt
        ? -1
        : 1
  )
}

export interface LedgerFilter {
  branchIds: string[]
  type?: string
  refType?: string
  refId?: string
  productId?: string
  fromDate?: string
  toDate?: string
}

/** `type=ADJUST` (cũ) = Kiểm kho + Xuất dùng nội bộ. */
export function matchesFilter(e: LedgerEntry, f: LedgerFilter): boolean {
  if (!f.branchIds.includes(e.m.branchId)) return false
  if (
    f.type &&
    !(f.type === 'ADJUST'
      ? e.ledgerType === 'STOCK_TAKE' || e.ledgerType === 'INTERNAL_USE'
      : e.ledgerType === f.type)
  )
    return false
  if (f.refType && e.beRefType !== f.refType) return false
  if (f.refId && e.groupRefId !== f.refId) return false
  if (f.productId && e.m.drugId !== f.productId) return false
  const day = e.m.occurredAt.slice(0, 10)
  if (f.fromDate && day < f.fromDate) return false
  if (f.toDate && day > f.toDate) return false
  return true
}

export interface LedgerGroup {
  key: string
  at: string
  type: StockLedgerType
  entries: LedgerEntry[]
}

/** Gom theo (chi nhánh, loại chứng từ, mã chứng từ, loại hiển thị); mới nhất trước (phá hoà theo khoá). */
export function groupEntries(entries: LedgerEntry[]): LedgerGroup[] {
  const map = new Map<string, LedgerGroup>()
  for (const e of entries) {
    const key = `${e.m.branchId}|${e.beRefType}|${e.groupRefId}|${e.ledgerType}`
    const g = map.get(key)
    if (g) g.entries.push(e)
    else
      map.set(key, {
        key,
        at: e.m.occurredAt,
        type: e.ledgerType,
        entries: [e],
      })
  }
  return [...map.values()].sort((a, b) =>
    a.at === b.at ? (a.key < b.key ? 1 : -1) : a.at < b.at ? 1 : -1
  )
}

/** Trạng thái minh hoạ khi phiếu chưa có bản ghi liên thông thật (đủ 5 trạng thái + chưa kết nối để demo). */
const DEMO_STATUSES: (LedgerDqgStatus | null)[] = [
  'SENT',
  'SENT',
  'PENDING',
  'ERROR',
  'OUT_OF_SCOPE',
  'BEFORE_CONNECTION',
  null,
]

function hashOf(text: string): number {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}

/**
 * Trạng thái liên thông của phiếu: có bản ghi trong hàng đợi mock (`dqgTransactions`) thì gộp theo thứ tự ERROR >
 * SENDING > PENDING > SENT; không có thì chọn cố định theo khoá phiếu để màn có đủ mọi trạng thái khi demo.
 */
function dqgStateOf(
  g: LedgerGroup
): { status: LedgerDqgStatus; sent: number; total: number } | null {
  const refId = g.entries[0].m.refId
  const txs = store.dqgTransactions.filter((t) => t.docId === refId)
  if (txs.length > 0) {
    const live = txs.filter((t) => t.status !== 'skipped')
    if (live.length === 0) return { status: 'OUT_OF_SCOPE', sent: 0, total: 0 }
    const sent = live.filter((t) => t.status === 'completed').length
    const has = (...s: string[]) => live.some((t) => s.includes(t.status))
    const status: LedgerDqgStatus = has('error', 'rejected')
      ? 'ERROR'
      : has('accepted', 'processing')
        ? 'SENDING'
        : has('not_sent')
          ? 'PENDING'
          : 'SENT'
    return { status, sent, total: live.length }
  }
  const status = DEMO_STATUSES[hashOf(g.key) % DEMO_STATUSES.length]
  if (!status) return null
  if (status === 'OUT_OF_SCOPE' || status === 'BEFORE_CONNECTION')
    return { status, sent: 0, total: 0 }
  return { status, sent: status === 'SENT' ? 1 : 0, total: 1 }
}

/** Bút toán đảo do huỷ phiếu (cầu nối ghi `refType` có "cancel", vd. `goods-receipt-cancel`). */
const isReversalEntry = (e: LedgerEntry) => e.m.refType.includes('cancel')

export function toDocumentRow(g: LedgerGroup, canSeeCost: boolean) {
  const first = g.entries[0]
  const branch = store.branches.find((b) => b.id === first.m.branchId)
  const user = store.users.find((u) => u.id === first.m.createdBy)
  const code = first.code
  const prefix = LABEL_PREFIX[first.screen ?? ''] ?? 'Chứng từ'
  const cancels = store.stockMovements.filter(
    (m) =>
      m.branchId === first.m.branchId &&
      m.refId === first.m.refId &&
      m.refType.includes('cancel')
  )
  const items = new Set(g.entries.map((e) => e.m.drugId))
  // Như BE: null khi thiếu giá vốn ở bất kỳ dòng nào, nhóm kiểm kho toàn dòng ảo, hoặc không có quyền xem giá vốn.
  const value =
    canSeeCost &&
    g.entries.every((e) => e.unitCost !== null) &&
    !g.entries.every((e) => e.virtual)
      ? g.entries.reduce((s, e) => s + e.m.qtyDelta * (e.unitCost ?? 0), 0)
      : null
  return {
    key: g.key,
    at: g.at,
    type: g.type,
    typeLabel: STOCK_LEDGER_TYPE_LABELS[g.type],
    document: {
      refType: first.beRefType,
      refId: first.groupRefId,
      code,
      label: code
        ? `${prefix} ${code}`
        : first.beRefType === 'OPENING_STOCK'
          ? 'Tồn đầu hàng'
          : prefix,
      screen: code ? first.screen : null,
      date: code ? first.m.occurredAt.slice(0, 10) : null,
      // Đã huỷ = chứng từ có bút toán đảo (xét toàn bộ bút toán của chứng từ, không chỉ nhóm đang lọc).
      cancelled: cancels.length > 0,
      cancelledAt:
        cancels
          .map((m) => m.occurredAt)
          .sort()
          .pop() ?? null,
    },
    branch: {
      id: first.m.branchId,
      code: branch?.code ?? '',
      name: branch?.name ?? first.m.branchId,
    },
    itemCount: items.size,
    totalQuantity: g.entries.reduce((s, e) => s + e.m.qtyDelta, 0),
    totalValue: value,
    createdBy: user ? { id: user.id, fullName: user.fullName } : null,
    dqg: dqgStateOf(g),
  }
}

/** Dòng chi tiết; `status` = trạng thái liên thông của phiếu (null = chưa kết nối → `dqgLine` null). */
export function toDetailLine(
  e: LedgerEntry,
  stockTake: boolean,
  canSeeCost: boolean,
  status: LedgerDqgStatus | null
) {
  const drug = store.drugs.find((d) => d.id === e.m.drugId)
  const lot = store.lots.find((l) => l.id === e.m.lotId)
  const isDrug = drug?.type === 'drug'
  // Hàng hoá → NOT_DRUG; lô mặc định → NO_LOT; còn lại gửi lên được.
  const base = !isDrug ? 'NOT_DRUG' : lot?.isDefault ? 'NO_LOT' : null
  let dqgLine = null
  if (status) {
    const reason =
      status === 'BEFORE_CONNECTION'
        ? 'BEFORE_CONNECTION'
        : e.virtual || status === 'OUT_OF_SCOPE'
          ? (base ?? 'NET_ZERO')
          : base
    const sent = reason === null && status !== 'BEFORE_CONNECTION'
    dqgLine = {
      sent,
      reason,
      reasonText: reason ? LEDGER_DQG_REASON_LABELS[reason] : null,
      basis: status === 'SENT' ? 'SENT' : 'CURRENT',
    }
  }
  return {
    id: e.m.id,
    at: e.virtual ? null : e.m.occurredAt,
    product: {
      id: e.m.drugId,
      code: drug?.code ?? '',
      name: drug?.name ?? e.m.drugId,
      type: isDrug ? 'DRUG' : 'GOODS',
    },
    batch: {
      id: e.m.lotId,
      batchNumber: lot?.lotNumber ?? '',
      expiryDate: lot?.expDate ?? null,
    },
    quantity: e.m.qtyDelta,
    balanceAfter: e.balanceAfter,
    unitCost: canSeeCost ? e.unitCost : null,
    systemQuantity: stockTake
      ? (e.systemQuantity ?? e.balanceAfter - e.m.qtyDelta)
      : null,
    actualQuantity: stockTake ? (e.actualQuantity ?? e.balanceAfter) : null,
    isReversal: isReversalEntry(e),
    dqgLine,
  }
}
