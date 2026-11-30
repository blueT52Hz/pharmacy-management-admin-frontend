import { http, HttpResponse } from 'msw'
import {
  createStockCountSchema,
  updateStockCountSchema,
  STOCK_COUNT_STATUS_LABELS,
  type StockCount,
  type StockCountLine,
  type User,
} from '@/api/contract'
import { canAccessBranch } from '@/lib/authz'
import { canCompleteCount, canCount } from '@/lib/stock-count-permissions'
import { recordAudit } from '@/mocks/domain/audit'
import { enqueueStockTaking } from '@/mocks/domain/dqg-draft-builders'
import {
  applyCountLineInputs,
  buildCountLinesForDrugs,
  completeStockCount,
} from '@/mocks/domain/stock-count'
import { linesOfCount, toCountDetail } from '@/mocks/domain/stock-count-view'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let countSeq = 10000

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
    entityLabel: `Phiếu kiểm kho ${c.code}`,
    summary,
    branchId: c.branchId,
  })

const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu kiểm kho')
const NOT_DRAFT = () => apiError(409, 'INVALID_STATUS', 'Phiếu đã cân bằng kho hoặc đã huỷ, không sửa được nữa')
const unique = (ids: string[]) => [...new Set(ids)]

/** Mã tự gõ trùng phiếu khác (không phân biệt hoa thường) → 409. */
const codeTaken = (code: string, exceptId?: string) =>
  store.stockCounts.some((c) => c.id !== exceptId && c.code.toLowerCase() === code.toLowerCase())
const DUPLICATE_CODE = (code: string) => apiError(409, 'DUPLICATE_CODE', `Mã phiếu ${code} đã tồn tại`)

/** Thay toàn bộ dòng của phiếu trong store bằng `lines`. */
function replaceLines(countId: string, lines: StockCountLine[]) {
  store.stockCountLines = [...store.stockCountLines.filter((l) => l.countId !== countId), ...lines]
}

export const stockCountWriteHandlers = [
  // Lưu tạm lần đầu: tạo phiếu tạm, chụp tồn các thuốc đã thêm, ghi số đếm. Chưa đụng tồn kho.
  http.post('/api/stock-counts', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const parsed = createStockCountSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data
    if (!canCount(auth.session, input)) return FORBIDDEN('Bạn không có quyền tạo phiếu kiểm kho')
    if (!store.branches.some((b) => b.id === input.branchId)) {
      return apiError(400, 'BRANCH_NOT_FOUND', 'Chi nhánh không tồn tại')
    }
    if (input.code && codeTaken(input.code)) return DUPLICATE_CODE(input.code)

    const id = `sc-${++countSeq}`
    const built = buildCountLinesForDrugs(id, input.branchId, unique(input.drugIds))
    if ('code' in built) return apiError(400, built.code, built.error)
    const applied = applyCountLineInputs(built.lines, input.lines)
    if ('code' in applied) return apiError(400, applied.code, applied.error)

    const count: StockCount = {
      id,
      code: input.code || nextCode(),
      branchId: input.branchId,
      countDate: input.countDate,
      status: 'draft',
      note: input.note?.trim() || undefined,
      createdBy: auth.user.id,
      createdAt: new Date().toISOString(),
    }
    store.stockCounts.push(count)
    store.stockCountLines.push(...built.lines)
    auditCount(auth.user, count, 'Tạo phiếu tạm')
    return HttpResponse.json(toCountDetail(count), { status: 201 })
  }),

  // Lưu tạm các lần sau. Làm trên bản sao, kiểm hết rồi mới ghi: lỗi thì phiếu không đổi.
  http.put('/api/stock-counts/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canCount(auth.session, c)) return FORBIDDEN('Bạn không có quyền sửa phiếu kiểm kho')
    if (c.status !== 'draft') return NOT_DRAFT()
    const parsed = updateStockCountSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data
    if (input.code && codeTaken(input.code, c.id)) return DUPLICATE_CODE(input.code)

    // Bản sao từng dòng: applyCountLineInputs sửa tại chỗ.
    const removed = new Set(input.removeDrugIds ?? [])
    let lines = linesOfCount(c.id)
      .filter((l) => !removed.has(l.drugId))
      .map((l) => ({ ...l }))
    // Thuốc thêm (kể cả vừa bỏ ở trên rồi thêm lại) → chụp tồn MỚI tại lúc lưu.
    const present = new Set(lines.map((l) => l.drugId))
    const toAdd = unique(input.addDrugIds ?? []).filter((d) => !present.has(d))
    const built = buildCountLinesForDrugs(c.id, c.branchId, toAdd)
    if ('code' in built) return apiError(400, built.code, built.error)
    lines = [...lines, ...built.lines]
    if (lines.length === 0) return apiError(400, 'EMPTY_COUNT', 'Phiếu phải còn ít nhất một hàng')
    const applied = applyCountLineInputs(lines, input.lines ?? [])
    if ('code' in applied) return apiError(400, applied.code, applied.error)

    replaceLines(c.id, lines)
    // Xoá trắng ô mã = giữ mã hiện tại (phiếu đã lưu luôn có mã).
    if (input.code) c.code = input.code
    if (input.countDate) c.countDate = input.countDate
    if (input.note !== undefined) c.note = input.note.trim() || undefined
    return HttpResponse.json(toCountDetail(c))
  }),

  // Tách quyền: chỉ manager|owner mới cân bằng kho.
  http.post('/api/stock-counts/:id/complete', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canCompleteCount(auth.session, c)) {
      return FORBIDDEN('Chỉ quản lý hoặc chủ nhà thuốc được hoàn thành phiếu kiểm kho')
    }
    const result = completeStockCount(c.id, auth.user.id)
    if (!('ok' in result)) {
      return apiError(result.code === 'NOT_FOUND' ? 404 : 409, result.code, result.error)
    }
    auditCount(auth.user, result.count, 'Phiếu tạm → Đã cân bằng kho')
    // Xếp vào hàng đợi liên thông ở trạng thái 'Đang chờ gửi'; KHÔNG tự gửi.
    enqueueStockTaking(c.id)
    return HttpResponse.json(toCountDetail(result.count))
  }),

  // Ngôi sao ở danh sách: ai xem được phiếu đều đánh dấu được (như KiotViet), không ghi nhật ký.
  http.post('/api/stock-counts/:id/favourite', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canAccessBranch(auth.session, c.branchId)) return FORBIDDEN('Bạn không có quyền với phiếu này')
    c.isFavourite = !c.isFavourite
    return HttpResponse.json({ isFavourite: c.isFavourite })
  }),

  http.post('/api/stock-counts/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canCount(auth.session, c)) return FORBIDDEN('Bạn không có quyền huỷ phiếu này')
    if (c.status !== 'draft') return NOT_DRAFT()
    c.status = 'cancelled'
    auditCount(auth.user, c, `${STOCK_COUNT_STATUS_LABELS.draft} → ${STOCK_COUNT_STATUS_LABELS.cancelled}`)
    return HttpResponse.json(toCountDetail(c))
  }),
]
