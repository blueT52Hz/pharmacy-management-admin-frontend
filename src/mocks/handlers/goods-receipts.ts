import { http, HttpResponse } from 'msw'
import {
  createGoodsReceiptSchema,
  type GoodsReceipt,
  type GoodsReceiptLine,
  type Session,
} from '@/api/contract'
import { can, canAccessBranch, visibleBranchIds } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { enqueueStockIn } from '@/mocks/domain/dqg-draft-builders'
import { computeLine, confirmReceipt } from '@/mocks/domain/goods-receipt'
import { priceReceipt } from '@/mocks/domain/goods-receipt-pricing'
import { createReceiptPayment, receiptDebtInfo } from '@/mocks/domain/supplier-debt'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText } from '@/mocks/lib/paginate'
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

const linesOf = (receiptId: string) =>
  store.goodsReceiptLines.filter((l) => l.receiptId === receiptId)

/** Trả về kèm dòng + Đã trả / Còn nợ NCC tính lại từ phiếu thanh toán (không tin số lưu). */
const withLines = (r: GoodsReceipt, s: Session) => ({
  ...r,
  // Không có quyền xem công nợ NCC → không lộ số đã trả / còn nợ.
  ...(can(s, 'supplier_debt:view') ? receiptDebtInfo(r) : { paidAmount: 0, debtAmount: 0 }),
  lines: linesOf(r.id),
})

/** Mã phiếu PN + ngày nhập + số thứ tự trong ngày, ví dụ PN20261002-001. */
function nextCode(receiptDate: string): string {
  const prefix = `PN${receiptDate.replaceAll('-', '')}-`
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
  // Người nhập: nhân viên của chi nhánh. Chỉ cần goods_receipt:view (không đụng quyền quản lý user).
  http.get('/api/goods-receipts/staff', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods_receipt:view')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem phiếu nhập')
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
    const branchId = url.searchParams.get('branchId')
    const status = url.searchParams.get('status')
    const q = url.searchParams.get('q') ?? ''

    if (branchId && !canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    }
    // Không có branchId: chỉ trả chi nhánh user được thấy.
    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))

    const supplierName = (id: string) =>
      store.suppliers.find((s) => s.id === id)?.name ?? ''

    const items = store.goodsReceipts
      .filter((r) => {
        if (branchId ? r.branchId !== branchId : !allowed.includes(r.branchId)) return false
        if (status && r.status !== status) return false
        if (
          q &&
          !(
            matchesText(r.code, q) ||
            matchesText(r.invoiceNo ?? '', q) ||
            matchesText(supplierName(r.supplierId), q)
          )
        ) {
          return false
        }
        return true
      })
      .sort(
        (a, b) =>
          b.receiptDate.localeCompare(a.receiptDate) || b.code.localeCompare(a.code)
      )
      .map((r) => withLines(r, auth.session))
    return HttpResponse.json(items)
  }),

  http.get('/api/goods-receipts/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const receipt = store.goodsReceipts.find((r) => r.id === params.id)
    if (!receipt) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập')
    if (!canAccessBranch(auth.session, receipt.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem chi nhánh này')
    }
    return HttpResponse.json(withLines(receipt, auth.session))
  }),

  // Tạo phiếu NHÁP — chưa đụng tới tồn kho.
  http.post('/api/goods-receipts', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods_receipt:write')) return FORBIDDEN_WRITE()

    const parsed = createGoodsReceiptSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data

    const id = `gr-${++receiptSeq}`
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
      // Tính lại mỗi lần trả về (withLines) — lưu 0 cho đủ kiểu.
      paidAmount: 0,
      debtAmount: 0,
    }
    store.goodsReceipts.push(receipt)
    replaceLines(id, lines)
    return HttpResponse.json(withLines(receipt, auth.session), { status: 201 })
  }),

  http.put('/api/goods-receipts/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods_receipt:write')) return FORBIDDEN_WRITE()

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
      ...head,
    })
    replaceLines(receipt.id, lines)
    return HttpResponse.json(withLines(receipt, auth.session))
  }),

  http.post('/api/goods-receipts/:id/confirm', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods_receipt:write')) return FORBIDDEN_WRITE()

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
    return HttpResponse.json(withLines(result.receipt, auth.session))
  }),

  http.post('/api/goods-receipts/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods_receipt:write')) return FORBIDDEN_WRITE()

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
    recordAudit({
      actor: auth.user,
      action: 'status_change',
      entityType: 'goods_receipt',
      entityId: receipt.id,
      entityLabel: `Phiếu nhập ${receipt.code}`,
      summary: 'Phiếu tạm → Đã hủy',
      branchId: receipt.branchId,
    })
    return HttpResponse.json(withLines(receipt, auth.session))
  }),
]
