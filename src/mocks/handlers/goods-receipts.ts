import { http, HttpResponse } from 'msw'
import {
  createGoodsReceiptSchema,
  updateGoodsReceiptMetaSchema,
  type GoodsReceipt,
  type GoodsReceiptLine,
  type Session,
} from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { enqueueStockIn } from '@/mocks/domain/dqg-draft-builders'
import { computeLine, confirmReceipt } from '@/mocks/domain/goods-receipt'
import { filterGoodsReceipts, readGoodsReceiptFilter } from '@/mocks/domain/goods-receipt-list'
import { priceReceipt } from '@/mocks/domain/goods-receipt-pricing'
import { toReceiptDetail, toReceiptSummary } from '@/mocks/domain/goods-receipt-view'
import { createReceiptPayment } from '@/mocks/domain/supplier-debt'
import { apiError } from '@/mocks/lib/crud-handlers'
import { localDay } from '@/mocks/lib/local-day'
import { paginate } from '@/mocks/lib/paginate'
import { SUPER_ADMIN_ROLE_ID } from '@/mocks/seed/roles'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { worksAt } from './disposals'

// Input đã qua zod: các trường có default luôn có mặt.
type ParsedReceiptInput = ReturnType<typeof createGoodsReceiptSchema.parse>

const FORBIDDEN_WRITE = () =>
  apiError(403, 'FORBIDDEN', 'Bạn không có quyền nhập kho')

let receiptSeq = 8000
let lineSeq = 9000

/** Mã phiếu PN + ngày nhập + số thứ tự trong ngày, ví dụ PN20261002-001. */
function nextCode(receiptDate: string): string {
  // Ngày theo giờ máy của receiptDate (ISO datetime; phiếu cũ chỉ-ngày giữ nguyên).
  const day = receiptDate.length <= 10 ? receiptDate : localDay(receiptDate)
  const prefix = `PN${day.replaceAll('-', '')}-`
  const maxSeq = store.goodsReceipts
    .filter((r) => r.code.startsWith(prefix))
    .reduce((m, r) => Math.max(m, Number(r.code.slice(prefix.length)) || 0), 0)
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

/**
 * Kiểm tra đầu phiếu và tính từng dòng. Trả dòng đã có qtyInBase/lineAmount
 * (server tính, không tin client) hoặc Response lỗi.
 */
function buildLines(
  input: ParsedReceiptInput,
  session: Session,
  receiptId: string
): Omit<GoodsReceiptLine, 'id'>[] | Response {
  if (!canAccessBranch(session, input.branchId)) {
    return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
  }
  if (!store.branches.some((b) => b.id === input.branchId)) {
    return apiError(400, 'BRANCH_NOT_FOUND', 'Chi nhánh không tồn tại')
  }
  const supplier = store.suppliers.find((s) => s.id === input.supplierId)
  if (!supplier || !supplier.isActive) {
    return apiError(400, 'SUPPLIER_INVALID', 'Nhà cung cấp không tồn tại hoặc đã ngừng hợp tác')
  }

  const out: Omit<GoodsReceiptLine, 'id'>[] = []
  for (const [i, line] of input.lines.entries()) {
    const computed = computeLine(line)
    if ('error' in computed) {
      const code = line.discount > line.unitCost ? 'LINE_DISCOUNT_EXCEEDS' : 'INVALID_LINE'
      return apiError(400, code, `Dòng ${i + 1}: ${computed.error}`)
    }
    if (computed.qtyInBase <= 0) {
      return apiError(400, 'INVALID_LINE', `Dòng ${i + 1}: số lượng quy đổi phải lớn hơn 0`)
    }
    out.push({ ...line, ...computed, receiptId })
  }
  return out
}

function replaceLines(receiptId: string, lines: Omit<GoodsReceiptLine, 'id'>[]) {
  store.goodsReceiptLines = store.goodsReceiptLines.filter(
    (l) => l.receiptId !== receiptId
  )
  store.goodsReceiptLines.push(...lines.map((l) => ({ ...l, id: `grl-${++lineSeq}` })))
}

/** Đầu phiếu server tính: tiền (pricing) + người nhập hợp lệ + ghi chú hàng chỉ của hàng còn trong phiếu. */
function buildHead(input: ParsedReceiptInput, lines: Omit<GoodsReceiptLine, 'id'>[], meId: string) {
  const priced = priceReceipt(input, lines)
  if ('error' in priced) return apiError(400, priced.code, priced.error)
  const receiverId = input.receiverId && store.users.some((u) => u.id === input.receiverId) ? input.receiverId : meId
  const drugIds = new Set(lines.map((l) => l.drugId))
  const notes = Object.fromEntries(Object.entries(input.itemNotes ?? {}).filter(([id, v]) => drugIds.has(id) && v.trim()))
  return { ...priced, receiverId, itemNotes: Object.keys(notes).length ? notes : undefined }
}

export const goodsReceiptHandlers = [
  // Người nhập: nhân viên của chi nhánh. Chỉ cần goods-receipt:read (không đụng quyền quản lý user).
  http.get('/api/goods-receipts/staff', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods-receipt:read')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem phiếu nhập')
    const branchId = new URL(request.url).searchParams.get('branchId')
    return HttpResponse.json(
      store.users
        .filter((u) => u.isActive && !u.roleIds.includes(SUPER_ADMIN_ROLE_ID) && worksAt(u.id, branchId))
        .map((u) => ({ id: u.id, fullName: u.fullName }))
    )
  }),

  http.get('/api/goods-receipts', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const url = new URL(request.url)
    const q = (k: string) => url.searchParams.get(k)
    const branchId = q('branchId')
    if (branchId && !canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    }
    const filter = readGoodsReceiptFilter(q, (b) => (branchId ? b === branchId : canAccessBranch(auth.session, b)))
    const all = filterGoodsReceipts(filter).map((r) => toReceiptSummary(r, auth.session))
    // Dòng tổng tính trên MỌI phiếu khớp lọc; phiếu hủy không cộng tiền (KiotViet).
    const counted = all.filter((r) => r.status !== 'cancelled')
    const sum = (k: 'totalAmount' | 'goodsAmount' | 'discount' | 'paidAmount' | 'totalQty') =>
      counted.reduce((s, r) => s + (r[k] ?? 0), 0)
    return HttpResponse.json({
      ...paginate(all, Number(q('page') ?? 1), Number(q('pageSize') ?? 15)),
      summary: {
        totalAmount: sum('totalAmount'), goodsAmount: sum('goodsAmount'), discount: sum('discount'),
        paidAmount: sum('paidAmount'), totalQty: sum('totalQty'),
      },
    })
  }),

  http.get('/api/goods-receipts/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const receipt = store.goodsReceipts.find((r) => r.id === params.id)
    if (!receipt) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập')
    if (!canAccessBranch(auth.session, receipt.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    }
    return HttpResponse.json(toReceiptDetail(receipt, auth.session))
  }),

  // Tab "Lịch sử thanh toán": phiếu thanh toán có phân bổ vào phiếu nhập này (kể cả đã hủy, để đối chiếu).
  http.get('/api/goods-receipts/:id/payments', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'supplier-debt:read')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem công nợ nhà cung cấp')
    const receipt = store.goodsReceipts.find((r) => r.id === params.id)
    if (!receipt) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập')
    if (!canAccessBranch(auth.session, receipt.branchId)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    const rows = store.supplierPayments
      .filter((p) => p.allocations.some((a) => a.receiptId === receipt.id))
      .map((p) => ({
        id: p.id, code: p.code, paidAt: p.paidAt, method: p.method, status: p.status,
        amount: p.allocations.filter((a) => a.receiptId === receipt.id).reduce((s, a) => s + a.amount, 0),
        createdByName: store.users.find((u) => u.id === p.createdBy)?.fullName ?? '',
      }))
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
    return HttpResponse.json(rows)
  }),

  // Phiếu ĐÃ NHẬP: chỉ sửa Người nhập, Ngày nhập, Ghi chú (KiotViet). Không đổi tồn/giá vốn/nợ.
  http.patch('/api/goods-receipts/:id/meta', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods-receipt:create')) return FORBIDDEN_WRITE()
    const receipt = store.goodsReceipts.find((r) => r.id === params.id)
    if (!receipt) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập')
    if (!canAccessBranch(auth.session, receipt.branchId)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    if (receipt.status !== 'confirmed') {
      return apiError(409, 'INVALID_STATUS', 'Chỉ sửa thông tin phiếu đã nhập hàng; phiếu tạm sửa ở màn nhập hàng')
    }
    const parsed = updateGoodsReceiptMetaSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const { receiverId, receiptDate, note } = parsed.data
    if (receiverId && !store.users.some((u) => u.id === receiverId && u.isActive)) {
      return apiError(400, 'RECEIVER_INVALID', 'Người nhập không tồn tại hoặc đã ngừng hoạt động')
    }
    Object.assign(receipt, { receiverId: receiverId ?? receipt.receiverId, receiptDate, note: note?.trim() || undefined, updatedAt: new Date().toISOString() })
    recordAudit({
      actor: auth.user, action: 'update', entityType: 'goods_receipt', entityId: receipt.id,
      entityLabel: `Phiếu nhập ${receipt.code}`, summary: 'Sửa người nhập / ngày nhập / ghi chú', branchId: receipt.branchId,
    })
    return HttpResponse.json(toReceiptDetail(receipt, auth.session))
  }),

  // Tạo phiếu NHÁP — chưa đụng tới tồn kho.
  http.post('/api/goods-receipts', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods-receipt:create')) return FORBIDDEN_WRITE()

    const parsed = createGoodsReceiptSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data

    const id = `gr-${++receiptSeq}`
    const nowIso = new Date().toISOString()
    const lines = buildLines(input, auth.session, id)
    if (lines instanceof Response) return lines
    const head = buildHead(input, lines, auth.user.id)
    if (head instanceof Response) return head

    const receipt: GoodsReceipt = {
      id,
      code: nextCode(input.receiptDate),
      branchId: input.branchId,
      supplierId: input.supplierId,
      invoiceNo: input.invoiceNo,
      receiptDate: input.receiptDate,
      status: 'draft',
      ...head,
      note: input.note,
      createdBy: auth.user.id,
      payNow: input.payNow,
      payMethod: input.payMethod,
      // Tính lại mỗi lần trả về (toReceiptDetail) — lưu 0 cho đủ kiểu.
      paidAmount: 0,
      debtAmount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    store.goodsReceipts.push(receipt)
    replaceLines(id, lines)
    return HttpResponse.json(toReceiptDetail(receipt, auth.session), { status: 201 })
  }),

  http.put('/api/goods-receipts/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods-receipt:create')) return FORBIDDEN_WRITE()

    const receipt = store.goodsReceipts.find((r) => r.id === params.id)
    if (!receipt) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập')
    if (!canAccessBranch(auth.session, receipt.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    }
    // Phiếu đã xác nhận đã sinh movement: không sửa.
    if (receipt.status !== 'draft') {
      return apiError(
        409,
        'INVALID_STATUS',
        'Chỉ sửa được phiếu nháp. Phiếu đã xác nhận hoặc đã huỷ không thể sửa'
      )
    }

    const parsed = createGoodsReceiptSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data

    const lines = buildLines(input, auth.session, receipt.id)
    if (lines instanceof Response) return lines
    const head = buildHead(input, lines, auth.user.id)
    if (head instanceof Response) return head

    // Mã phiếu giữ nguyên dù đổi ngày nhập — mã đã được in/ghi nhận.
    Object.assign(receipt, {
      branchId: input.branchId,
      supplierId: input.supplierId,
      invoiceNo: input.invoiceNo,
      receiptDate: input.receiptDate,
      note: input.note,
      payNow: input.payNow,
      payMethod: input.payMethod,
      ...head,
      updatedAt: new Date().toISOString(),
    })
    replaceLines(receipt.id, lines)
    return HttpResponse.json(toReceiptDetail(receipt, auth.session))
  }),

  http.post('/api/goods-receipts/:id/confirm', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods-receipt:confirm')) return FORBIDDEN_WRITE()

    const receipt = store.goodsReceipts.find((r) => r.id === params.id)
    if (!receipt) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập')
    if (!canAccessBranch(auth.session, receipt.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    }

    const result = confirmReceipt(receipt.id, auth.user.id)
    if (!('ok' in result)) {
      return apiError(result.code === 'NOT_FOUND' ? 404 : 409, result.code, result.error,
        result.drugId ? { drugId: result.drugId } : undefined)
    }
    recordAudit({
      actor: auth.user,
      action: 'status_change',
      entityType: 'goods_receipt',
      entityId: receipt.id,
      entityLabel: `Phiếu nhập ${receipt.code}`,
      summary: 'Phiếu tạm → Đã nhập hàng',
      branchId: receipt.branchId,
    })
    // Xếp vào hàng đợi liên thông ở trạng thái 'Chưa gửi'; KHÔNG tự gửi.
    enqueueStockIn(receipt.id)
    // "Tiền trả NCC" > 0 → sinh phiếu thanh toán TTPN gắn vào chính phiếu này.
    const payment = createReceiptPayment(result.receipt, auth.user.id)
    if (payment) {
      recordAudit({
        actor: auth.user,
        action: 'create',
        entityType: 'supplier_payment',
        entityId: payment.id,
        entityLabel: `Phiếu thanh toán ${payment.code}`,
        summary: `Trả NCC khi nhập hàng ${receipt.code}`,
        branchId: receipt.branchId,
      })
    }
    return HttpResponse.json(toReceiptDetail(result.receipt, auth.session))
  }),

  http.post('/api/goods-receipts/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods-receipt:cancel')) return FORBIDDEN_WRITE()

    const receipt = store.goodsReceipts.find((r) => r.id === params.id)
    if (!receipt) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập')
    if (!canAccessBranch(auth.session, receipt.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    }
    // Chỉ phiếu nháp mới huỷ được vì chưa sinh movement nào.
    if (receipt.status !== 'draft') {
      return apiError(409, 'INVALID_STATUS', 'Chỉ huỷ được phiếu nháp')
    }
    receipt.status = 'cancelled'
    receipt.updatedAt = new Date().toISOString()
    recordAudit({
      actor: auth.user,
      action: 'status_change',
      entityType: 'goods_receipt',
      entityId: receipt.id,
      entityLabel: `Phiếu nhập ${receipt.code}`,
      summary: 'Phiếu tạm → Đã hủy',
      branchId: receipt.branchId,
    })
    return HttpResponse.json(toReceiptDetail(receipt, auth.session))
  }),
]
