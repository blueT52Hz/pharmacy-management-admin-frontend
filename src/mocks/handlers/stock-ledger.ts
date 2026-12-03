import {
  buildLedgerEntries,
  groupEntries,
  matchesFilter,
  toDetailLine,
  toDocumentRow,
  type LedgerFilter,
} from '@/mocks/domain/stock-ledger'
import { beError } from '@/mocks/lib/be-error'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { http, HttpResponse } from 'msw'
import { STOCK_LEDGER_TYPES, type LedgerDqgStatus } from '@/api/contract'
import { canAccessAllBranches, canAccessBranch, canSeeCost } from '@/lib/authz'
import { requireAuth } from './auth'

/**
 * Mock `GET /stock/movements`, `/stock/movements/documents`, `/stock/movements/documents/detail` (sổ kho BE) dựng từ
 * `store.stockMovements`. Chỉ bật khi domain `stock` KHÔNG thật. Cursor = vị trí (số) của phần tử kế tiếp.
 */

const TYPE_FILTERS: string[] = [...STOCK_LEDGER_TYPES, 'ADJUST']

/** Đọc bộ lọc chung + phạm vi chi nhánh. Trả `Response` khi lỗi. */
function readFilter(request: Request) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  const q = new URL(request.url).searchParams
  const branchId = q.get('branchId')
  const all = store.branches.map((b) => b.id)
  if (branchId && !canAccessBranch(auth.session, branchId))
    return beError(1506, 'Không được thao tác dữ liệu của chi nhánh khác')
  const branchIds = branchId
    ? [branchId]
    : canAccessAllBranches(auth.session)
      ? all
      : all.filter((id) => canAccessBranch(auth.session, id))
  const type = q.get('type') ?? undefined
  if (type && !TYPE_FILTERS.includes(type))
    return apiError(400, 'VALIDATION_ERROR', 'type không hợp lệ')
  const rawLimit = Number(q.get('limit') ?? 20)
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 50
      ? rawLimit
      : 20
  const offset = Number(q.get('cursor') ?? 0)
  const filter: LedgerFilter = {
    branchIds,
    type,
    refType: q.get('refType') ?? undefined,
    refId: q.get('refId') ?? undefined,
    productId: q.get('productId') ?? undefined,
    fromDate: q.get('fromDate') ?? undefined,
    toDate: q.get('toDate') ?? undefined,
  }
  return {
    auth,
    filter,
    limit,
    offset: Number.isInteger(offset) && offset >= 0 ? offset : 0,
  }
}

const page = <T>(all: T[], offset: number, limit: number) => ({
  items: all.slice(offset, offset + limit),
  nextCursor: offset + limit < all.length ? String(offset + limit) : null,
})

export const stockLedgerHandlers = [
  // Thẻ kho: từng bút toán, mới nhất trước.
  http.get('/api/stock/movements', ({ request }) => {
    const r = readFilter(request)
    if (r instanceof Response) return r
    const batchId = new URL(request.url).searchParams.get('batchId')
    const cost = canSeeCost(r.auth.session)
    const rows = buildLedgerEntries()
      .filter(
        (e) =>
          !e.virtual &&
          matchesFilter(e, r.filter) &&
          (!batchId || e.m.lotId === batchId)
      )
      .reverse()
    const p = page(rows, r.offset, r.limit)
    return HttpResponse.json({
      nextCursor: p.nextCursor,
      items: p.items.map((e) => {
        const d = toDetailLine(e, false, cost, null)
        const branch = store.branches.find((b) => b.id === e.m.branchId)
        const doc = toDocumentRow(
          { key: '', at: e.m.occurredAt, type: e.ledgerType, entries: [e] },
          cost
        )
        return {
          id: e.m.id,
          createdAt: e.m.occurredAt,
          type:
            e.ledgerType === 'STOCK_TAKE' || e.ledgerType === 'INTERNAL_USE'
              ? 'ADJUST'
              : e.ledgerType,
          ledgerType: e.ledgerType,
          quantity: e.m.qtyDelta,
          balanceAfter: e.balanceAfter,
          productBalanceAfter: e.productBalanceAfter,
          unitCost: d.unitCost,
          refType: e.beRefType,
          refId: e.m.refId,
          refCode: e.code,
          note: null,
          branch: {
            id: e.m.branchId,
            code: branch?.code ?? '',
            name: branch?.name ?? e.m.branchId,
          },
          product: {
            id: d.product.id,
            code: d.product.code,
            name: d.product.name,
          },
          batch: d.batch,
          createdByUser: doc.createdBy,
        }
      }),
    })
  }),

  // Sổ kho gom theo phiếu.
  http.get('/api/stock/movements/documents', ({ request }) => {
    const r = readFilter(request)
    if (r instanceof Response) return r
    const cost = canSeeCost(r.auth.session)
    const groups = groupEntries(
      buildLedgerEntries().filter((e) => matchesFilter(e, r.filter))
    )
    const p = page(groups, r.offset, r.limit)
    return HttpResponse.json({
      items: p.items.map((g) => toDocumentRow(g, cost)),
      nextCursor: p.nextCursor,
    })
  }),

  // Chi tiết một phiếu: cả 4 tham số bắt buộc.
  http.get('/api/stock/movements/documents/detail', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const q = new URL(request.url).searchParams
    const [branchId, refType, refId, group] = [
      'branchId',
      'refType',
      'refId',
      'group',
    ].map((k) => q.get(k))
    if (!branchId || !refType || !refId || !group)
      return apiError(400, 'VALIDATION_ERROR', 'Thiếu tham số')
    if (!canAccessBranch(auth.session, branchId))
      return beError(1506, 'Không được thao tác dữ liệu của chi nhánh khác')
    const cost = canSeeCost(auth.session)
    const entries = buildLedgerEntries().filter(
      (e) =>
        e.m.branchId === branchId &&
        e.beRefType === refType &&
        e.groupRefId === refId &&
        e.ledgerType === group
    )
    if (entries.length === 0) return beError(1600, 'Không có nhóm sổ kho này')
    const g = groupEntries(entries)[0]
    const doc = toDocumentRow(g, cost)
    const stockTake = group === 'STOCK_TAKE'
    return HttpResponse.json({
      document: doc,
      lines: entries.map((e) =>
        toDetailLine(
          e,
          stockTake,
          cost,
          (doc.dqg?.status as LedgerDqgStatus | undefined) ?? null
        )
      ),
    })
  }),
]
