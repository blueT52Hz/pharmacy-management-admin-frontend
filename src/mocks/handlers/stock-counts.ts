import { http, HttpResponse } from 'msw'
import {
  createStockCountSchema,
  updateCountLinesSchema,
  STOCK_COUNT_STATUS_LABELS,
  type StockCount,
  type User,
} from '@/api/contract'
import { canAccessBranch } from '@/lib/authz'
import { canCompleteCount, canCount } from '@/lib/stock-count-permissions'
import { recordAudit } from '@/mocks/domain/audit'
import { enqueueStockTaking } from '@/mocks/domain/dqg-draft-builders'
import {
  buildCountLines,
  completeStockCount,
  computeCountWarnings,
} from '@/mocks/domain/stock-count'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let countSeq = 10000

const linesOf = (countId: string) =>
  store.stockCountLines.filter((l) => l.countId === countId)
const withLines = (c: StockCount) => ({ ...c, lines: linesOf(c.id) })

/** Mã phiếu KK + ngày + số thứ tự trong ngày, ví dụ KK20261002-001. */
function nextCode(): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const prefix = `KK${ymd}-`
  const maxSeq = store.stockCounts
    .filter((c) => c.code.startsWith(prefix))
    .reduce((m, c) => Math.max(m, Number(c.code.slice(prefix.length)) || 0), 0)
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

/** Chỉ ghi chuyển trạng thái; điều chỉnh tồn đã có StockMovement 'adjustment'. */
const auditCount = (actor: User, c: StockCount, summary: string) =>
  recordAudit({
    actor,
    action: 'status_change',
    entityType: 'stock_count',
    entityId: c.id,
    entityLabel: `Phiếu kiểm kê ${c.code}`,
    summary,
    branchId: c.branchId,
  })

const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu kiểm kê')

export const stockCountHandlers = [
  http.get('/api/stock-counts', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const url = new URL(request.url)
    const branchId = url.searchParams.get('branchId')
    const status = url.searchParams.get('status')
    if (branchId && !canAccessBranch(auth.session, branchId)) {
      return FORBIDDEN('Bạn không có quyền xem chi nhánh này')
    }

    const items = store.stockCounts
      .filter((c) => (branchId ? c.branchId === branchId : canAccessBranch(auth.session, c.branchId)))
      .filter((c) => !status || c.status === status)
      .sort((a, b) => b.countDate.localeCompare(a.countDate) || b.code.localeCompare(a.code))
      .map(withLines)
    return HttpResponse.json(items)
  }),

  http.get('/api/stock-counts/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canAccessBranch(auth.session, c.branchId)) return FORBIDDEN('Bạn không có quyền xem phiếu này')
    return HttpResponse.json(withLines(c))
  }),

  http.get('/api/stock-counts/:id/warnings', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canAccessBranch(auth.session, c.branchId)) return FORBIDDEN('Bạn không có quyền xem phiếu này')
    return HttpResponse.json(computeCountWarnings(c.id))
  }),

  // Tạo phiếu NHÁP và chụp tồn hệ thống (snapshot). Chưa đụng tới tồn kho.
  http.post('/api/stock-counts', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const parsed = createStockCountSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data
    if (!canCount(auth.session, input)) return FORBIDDEN('Bạn không có quyền tạo phiếu kiểm kê')
    if (!store.branches.some((b) => b.id === input.branchId)) {
      return apiError(400, 'BRANCH_NOT_FOUND', 'Chi nhánh không tồn tại')
    }
    if (input.scope === 'category' && !input.categoryIds?.length) {
      return apiError(400, 'SCOPE_MISMATCH', 'Phạm vi theo nhóm phải chọn ít nhất một nhóm thuốc')
    }
    if (input.scope === 'drugs' && !input.drugIds?.length) {
      return apiError(400, 'SCOPE_MISMATCH', 'Phạm vi chọn thuốc phải chọn ít nhất một thuốc')
    }

    const id = `sc-${++countSeq}`
    const filter = {
      scope: input.scope,
      categoryIds: input.categoryIds,
      drugIds: input.drugIds,
    }
    const lines = buildCountLines(id, input.branchId, filter)
    if (lines.length === 0) {
      return apiError(400, 'NO_STOCK_IN_SCOPE', 'Không có lô nào còn tồn trong phạm vi đã chọn')
    }

    const count: StockCount = {
      id,
      code: nextCode(),
      branchId: input.branchId,
      countDate: input.countDate,
      status: 'draft',
      scope: input.scope,
      categoryIds: input.categoryIds,
      drugIds: input.drugIds,
      note: input.note,
      createdBy: auth.user.id,
    }
    store.stockCounts.push(count)
    store.stockCountLines.push(...lines)
    return HttpResponse.json(withLines(count), { status: 201 })
  }),

  http.post('/api/stock-counts/:id/start', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canCount(auth.session, c)) return FORBIDDEN('Bạn không có quyền bắt đầu kiểm phiếu này')
    if (c.status !== 'draft') {
      return apiError(409, 'INVALID_STATUS', 'Chỉ bắt đầu kiểm được phiếu nháp')
    }
    c.status = 'counting'
    auditCount(auth.user, c, 'Nháp → Đang kiểm')
    return HttpResponse.json(withLines(c))
  }),

  // Nhập số đếm — gửi từng phần được, chỉ khi đang kiểm.
  http.put('/api/stock-counts/:id/lines', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canCount(auth.session, c)) return FORBIDDEN('Bạn không có quyền nhập số đếm')
    if (c.status !== 'counting') {
      return apiError(409, 'INVALID_STATUS', 'Chỉ nhập số đếm khi phiếu đang kiểm')
    }

    const parsed = updateCountLinesSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const own = linesOf(c.id)
    // Kiểm hết trước khi ghi: một dòng sai thì không ghi dòng nào.
    for (const u of parsed.data.lines) {
      if (!own.some((l) => l.id === u.lineId)) {
        return apiError(400, 'LINE_NOT_FOUND', 'Có dòng không thuộc phiếu kiểm kê này')
      }
    }
    // Chỉ sửa countedQty và reason; systemQty là bản chụp, không bao giờ đổi.
    for (const u of parsed.data.lines) {
      const line = own.find((l) => l.id === u.lineId)!
      line.countedQty = u.countedQty
      line.reason = u.reason
    }
    return HttpResponse.json(withLines(c))
  }),

  // Tách quyền: chỉ manager|owner mới chốt.
  http.post('/api/stock-counts/:id/complete', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canCompleteCount(auth.session, c)) {
      return FORBIDDEN('Chỉ quản lý hoặc chủ nhà thuốc được hoàn tất kiểm kê')
    }
    const result = completeStockCount(c.id, auth.user.id)
    if (!('ok' in result)) {
      return apiError(result.code === 'NOT_FOUND' ? 404 : 409, result.code, result.error)
    }
    auditCount(auth.user, result.count, 'Đang kiểm → Đã hoàn tất')
    // Xếp vào hàng đợi liên thông ở trạng thái 'Chưa gửi'; KHÔNG tự gửi.
    enqueueStockTaking(c.id)
    return HttpResponse.json(withLines(result.count))
  }),

  http.post('/api/stock-counts/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canCount(auth.session, c)) return FORBIDDEN('Bạn không có quyền huỷ phiếu này')
    if (c.status !== 'draft' && c.status !== 'counting') {
      return apiError(409, 'INVALID_STATUS', 'Chỉ huỷ được phiếu nháp hoặc đang kiểm')
    }
    const fromLabel = STOCK_COUNT_STATUS_LABELS[c.status]
    c.status = 'cancelled'
    auditCount(auth.user, c, `${fromLabel} → Đã huỷ`)
    return HttpResponse.json(withLines(c))
  }),
]
