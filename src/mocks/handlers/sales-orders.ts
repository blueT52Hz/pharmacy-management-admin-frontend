import { http, HttpResponse } from 'msw'
import {
  createSalesOrderSchema,
  previewAllocationRequestSchema,
  type AllocationPreview,
  type SalesOrder,
  type SalesOrderLine,
  type Session,
} from '@/api/contract'
import { can, canAccessBranch, visibleBranchIds } from '@/lib/authz'
import { todayIso } from '@/lib/format-display'
import type { PriceBookRef } from '@/lib/pricing'
import { recordAudit } from '@/mocks/domain/audit'
import { customerBranchMismatch } from '@/mocks/domain/customer-branch-scope'
import { enqueueStockOut } from '@/mocks/domain/dqg-draft-builders'
import { allocateFefo, reserveAllocations, type ReservedByLot } from '@/mocks/domain/fefo'
import { bookItemsOf, priceBookUnavailableReason } from '@/mocks/domain/price-book'
import {
  cancelDraftOrder,
  completeOrder,
  computeSalesLine,
  voidOrder,
} from '@/mocks/domain/sales-order'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText } from '@/mocks/lib/paginate'
import { isUserActive } from '@/mocks/lib/user-view'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Dược sĩ, quản lý, chủ nhà thuốc được bán hàng. Thủ kho không. */
const canSell = (s: Session) => can(s, 'order:create')

const FORBIDDEN_WRITE = () =>
  apiError(403, 'FORBIDDEN', 'Bạn không có quyền bán hàng')

let orderSeq = 8500
let lineSeq = 9500

const detailOf = (o: SalesOrder) => ({
  ...o,
  lines: store.salesOrderLines
    .filter((l) => l.orderId === o.id)
    .map((l) => ({
      ...l,
      allocations: store.salesOrderAllocations.filter((a) => a.lineId === l.id),
    })),
})

/** Mã hoá đơn HD + ngày + số thứ tự trong ngày, ví dụ HD20261002-001. */
function nextCode(date: string): string {
  const prefix = `HD${date.replaceAll('-', '')}-`
  const maxSeq = store.salesOrders
    .filter((o) => o.code.startsWith(prefix))
    .reduce((m, o) => Math.max(m, Number(o.code.slice(prefix.length)) || 0), 0)
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

/** Hoàn tất / huỷ: tìm hoá đơn, kiểm quyền chi nhánh, gọi domain, map lỗi. */
function runTransition(
  request: Request,
  id: string,
  run: (orderId: string, userId: string) => ReturnType<typeof completeOrder>,
  summary: string
) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!canSell(auth.session)) return FORBIDDEN_WRITE()

  const order = store.salesOrders.find((o) => o.id === id)
  if (!order) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hoá đơn')
  if (!canAccessBranch(auth.session, order.branchId)) {
    return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
  }

  const result = run(order.id, auth.user.id)
  if (!('ok' in result)) {
    const status = result.code === 'NOT_FOUND' ? 404 : result.code === 'CUSTOMER_OTHER_BRANCH' ? 400 : 409
    return apiError(status, result.code, result.error)
  }
  recordAudit({
    actor: auth.user,
    action: 'status_change',
    entityType: 'sales_order',
    entityId: order.id,
    entityLabel: `Hoá đơn ${order.code}`,
    summary,
    branchId: order.branchId,
  })
  return HttpResponse.json(detailOf(result.order))
}

export const salesOrderHandlers = [
  http.get('/api/sales-orders', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const url = new URL(request.url)
    const branchId = url.searchParams.get('branchId')
    const status = url.searchParams.get('status')
    const q = url.searchParams.get('q') ?? ''

    if (branchId && !canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    }
    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))
    const customerName = (id?: string) =>
      store.customers.find((c) => c.id === id)?.name ?? ''

    const items = store.salesOrders
      .filter((o) => {
        if (branchId ? o.branchId !== branchId : !allowed.includes(o.branchId)) return false
        if (status && o.status !== status) return false
        if (q && !(matchesText(o.code, q) || matchesText(customerName(o.customerId), q))) {
          return false
        }
        return true
      })
      .sort((a, b) => b.soldAt.localeCompare(a.soldAt) || b.code.localeCompare(a.code))
      .map(detailOf)
    return HttpResponse.json(items)
  }),

  // POST nhưng CHỈ ĐỌC — dùng POST vì có body. Không ghi gì vào store.
  http.post('/api/sales-orders/preview-allocation', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canSell(auth.session)) return FORBIDDEN_WRITE()

    const parsed = previewAllocationRequestSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const { branchId, lines } = parsed.data
    if (!canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    }

    // Cùng thuốc ở nhiều dòng: dòng sau chỉ thấy phần tồn dòng trước chưa lấy.
    const reserved: ReservedByLot = new Map()
    const out: AllocationPreview[] = []
    for (const [i, line] of lines.entries()) {
      const computed = computeSalesLine(line)
      if ('error' in computed) {
        return apiError(400, 'INVALID_LINE', `Dòng ${i + 1}: ${computed.error}`)
      }
      const r = allocateFefo(branchId, line.drugId, computed.qtyInBase, reserved)
      reserveAllocations(reserved, r.allocations)
      out.push({
        drugId: line.drugId,
        unitId: line.unitId,
        qtyInBase: computed.qtyInBase,
        allocations: r.allocations,
        availableQty: r.availableQty,
        shortfall: r.shortfall,
      })
    }
    return HttpResponse.json(out)
  }),

  http.get('/api/sales-orders/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const order = store.salesOrders.find((o) => o.id === params.id)
    if (!order) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hoá đơn')
    if (!canAccessBranch(auth.session, order.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    }
    return HttpResponse.json(detailOf(order))
  }),

  // Tạo hoá đơn NHÁP — không giữ tồn, FEFO chỉ phân bổ lúc complete.
  http.post('/api/sales-orders', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canSell(auth.session)) return FORBIDDEN_WRITE()

    const parsed = createSalesOrderSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data

    if (!canAccessBranch(auth.session, input.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    }
    if (!store.branches.some((b) => b.id === input.branchId)) {
      return apiError(400, 'BRANCH_NOT_FOUND', 'Chi nhánh không tồn tại')
    }
    if (input.customerId) {
      const customer = store.customers.find((c) => c.id === input.customerId)
      if (!customer) return apiError(400, 'CUSTOMER_NOT_FOUND', 'Khách hàng không tồn tại')
      // Giỏ POS giữ KH qua chuyển trang — KH có thể vừa bị ngừng hoạt động ở trang Khách hàng.
      if (!customer.isActive)
        return apiError(400, 'CUSTOMER_INACTIVE', `Khách hàng ${customer.name} đã ngừng hoạt động, hãy chọn khách khác`)
      // Bật "Quản lý KH theo chi nhánh": chỉ bán cho KH của chi nhánh lập hoá đơn.
      if (customerBranchMismatch(input.customerId, input.branchId))
        return apiError(400, 'CUSTOMER_OTHER_BRANCH', 'Khách hàng thuộc chi nhánh khác')
    }

    // Bảng giá: kiểm lại phía server, không tin client (bảng có thể vừa hết hiệu lực/bị tắt/bị xoá).
    let book: (PriceBookRef & { id: string; name: string }) | undefined
    if (input.priceBookId) {
      const stored = store.priceBooks.find((b) => b.id === input.priceBookId)
      if (!stored) return apiError(400, 'PRICE_BOOK_UNAVAILABLE', 'Bảng giá không tồn tại hoặc đã bị xoá')
      const reason = priceBookUnavailableReason(stored, input.branchId, auth.user.id)
      if (reason) return apiError(400, 'PRICE_BOOK_UNAVAILABLE', reason)
      book = { id: stored.id, name: stored.name, items: bookItemsOf(stored.id), outOfBookPolicy: stored.outOfBookPolicy }
    }

    const id = `so-${++orderSeq}`
    const lines: Omit<SalesOrderLine, 'id'>[] = []
    let hasControlled = false
    for (const [i, line] of input.lines.entries()) {
      const drug = store.drugs.find((d) => d.id === line.drugId)
      if (!drug || drug.status !== 'active') {
        return apiError(400, 'INVALID_LINE', `Dòng ${i + 1}: thuốc không tồn tại hoặc đã ngừng bán`)
      }
      if (drug.isControlled) hasControlled = true

      const computed = computeSalesLine(line, book)
      if ('error' in computed) {
        return apiError(400, 'INVALID_LINE', `Dòng ${i + 1}: ${computed.error}`)
      }
      if (computed.qtyInBase <= 0) {
        return apiError(400, 'INVALID_LINE', `Dòng ${i + 1}: số lượng quy đổi phải lớn hơn 0`)
      }
      lines.push({
        drugId: line.drugId,
        unitId: line.unitId,
        qty: line.qty,
        note: line.note?.trim() || undefined,
        ...computed,
        orderId: id,
      })
    }

    if (hasControlled && !input.customerId) {
      return apiError(
        400,
        'CUSTOMER_REQUIRED',
        'Bán thuốc kiểm soát đặc biệt phải có thông tin khách hàng'
      )
    }

    const subtotal = lines.reduce((sum, l) => sum + l.lineAmount, 0)
    if (input.discount > subtotal) {
      return apiError(400, 'DISCOUNT_TOO_LARGE', 'Giảm giá không được lớn hơn tạm tính')
    }
    const total = subtotal - input.discount
    if (input.sellerId && !store.users.some((u) => u.id === input.sellerId && isUserActive(u))) {
      return apiError(400, 'SELLER_NOT_FOUND', 'Người bán không tồn tại hoặc đã ngừng hoạt động')
    }
    // Nhiều phương thức: tổng các khoản là tiền khách đưa; phương thức chính = khoản lớn nhất.
    const payments = input.payments?.length ? input.payments : undefined
    const paidInput = payments ? payments.reduce((t, p) => t + p.amount, 0) : input.paidAmount
    const paymentMethod = payments
      ? [...payments].sort((a, b) => b.amount - a.amount)[0].method
      : input.paymentMethod
    // Khách đưa dư: phần dư là tiền thừa trả lại, không ghi vào hoá đơn.
    const paidAmount = paidInput === undefined ? total : Math.min(paidInput, total)
    if (paidAmount < total && !input.customerId) {
      return apiError(400, 'DEBT_NEEDS_CUSTOMER', 'Khách lẻ phải thanh toán đủ — chọn khách hàng để ghi nợ')
    }

    // Ghi đè cảnh báo major: kiểm lý do, server TỰ điền người ghi đè và thời điểm
    // (client không được tự khai). Server KHÔNG kiểm tra lại tương tác ở đây —
    // nếu kết quả khác lúc dược sĩ xem thì hoá đơn bị chặn một cách khó hiểu.
    // Dấu vết nằm ở warningSummaries mà client gửi kèm.
    const override = input.interactionOverride
    if (override && override.reason.trim().length < 20) {
      return apiError(
        400,
        'INVALID_OVERRIDE',
        'Lý do ghi đè phải có ít nhất 20 ký tự'
      )
    }
    const now = new Date().toISOString()

    const order: SalesOrder = {
      id,
      code: nextCode(todayIso()),
      branchId: input.branchId,
      customerId: input.customerId,
      soldAt: now,
      status: 'draft',
      subtotal,
      discount: input.discount,
      total,
      paymentMethod,
      paidAmount,
      payments,
      sellerId: input.sellerId,
      channel: input.channel,
      prescription: input.prescription,
      note: input.note,
      createdBy: auth.user.id,
      interactionOverride: override
        ? { ...override, reason: override.reason.trim(), byUserId: auth.user.id, at: now }
        : undefined,
      priceBookId: book?.id,
      priceBookName: book?.name,
    }
    store.salesOrders.push(order)
    store.salesOrderLines.push(...lines.map((l) => ({ ...l, id: `sol-${++lineSeq}` })))
    if (override) {
      recordAudit({
        actor: auth.user,
        action: 'override',
        entityType: 'sales_order',
        entityId: order.id,
        entityLabel: `Hoá đơn ${order.code}`,
        summary: `Ghi đè ${override.warningIds.length} cảnh báo nghiêm trọng: ${order.interactionOverride?.reason}`,
        branchId: order.branchId,
      })
    }
    return HttpResponse.json(detailOf(order), { status: 201 })
  }),

  http.post('/api/sales-orders/:id/complete', ({ request, params }) =>
    runTransition(
      request,
      String(params.id),
      (orderId, userId) => {
        const result = completeOrder(orderId, userId)
        // Xếp vào hàng đợi liên thông ở trạng thái 'Đang chờ gửi'; KHÔNG tự gửi.
        if ('ok' in result) enqueueStockOut(orderId)
        return result
      },
      'Nháp → Đã hoàn tất'
    )
  ),

  http.post('/api/sales-orders/:id/void', ({ request, params }) =>
    runTransition(request, String(params.id), voidOrder, 'Đã hoàn tất → Đã huỷ')
  ),

  // Nợ Plan 05: nháp mồ côi (bước 2 checkout lỗi) phải huỷ được. KHÔNG sinh movement.
  http.post('/api/sales-orders/:id/cancel-draft', ({ request, params }) =>
    runTransition(request, String(params.id), cancelDraftOrder, 'Nháp → Đã huỷ')
  ),
]
