import { http, HttpResponse } from 'msw'
import {
  createPurchaseReturnSchema,
  updatePurchaseReturnMetaSchema,
  updatePurchaseReturnSchema,
  PURCHASE_RETURN_STATUS_LABELS,
  type PurchaseReturn,
  type User,
} from '@/api/contract'
import { purchaseReturnAmounts } from '@/lib/purchase-return-amounts'
import { canAccessBranch } from '@/lib/authz'
import { canViewPurchaseReturn, canWritePurchaseReturn } from '@/lib/purchase-return-permissions'
import { recordAudit } from '@/mocks/domain/audit'
import { enqueuePurchaseReturn } from '@/mocks/domain/dqg-purchase-return-draft'
import {
  buildRefundExpenses, cancelPurchaseReturn, completePurchaseReturn, validatePurchaseReturnRefs,
} from '@/mocks/domain/purchase-return'
import { buildPurchaseReturnLines, type PurchaseReturnFail } from '@/mocks/domain/purchase-return-lines'
import { toPurchaseReturnDetail } from '@/mocks/domain/purchase-return-view'
import { nextDocCode } from '@/mocks/domain/supplier-debt'
import { apiError } from '@/mocks/lib/crud-handlers'
import { isUserActive } from '@/mocks/lib/user-view'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let docSeq = 40000

type ParsedInput = ReturnType<typeof updatePurchaseReturnSchema.parse>

const CONFLICT = new Set(['INVALID_STATUS', 'DQG_ALREADY_SENT', 'INSUFFICIENT_STOCK', 'RETURN_EXCEEDS_RECEIVED', 'RECEIPT_NOT_RETURNABLE'])
const fail = (r: PurchaseReturnFail) => apiError(CONFLICT.has(r.code) ? 409 : 400, r.code, r.error, r.details)
const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu trả hàng nhập')
const find = (id: unknown) => store.purchaseReturns.find((x) => x.id === id)
const codeTaken = (code: string, exceptId?: string) =>
  store.purchaseReturns.some((x) => x.id !== exceptId && x.code.toLowerCase() === code.toLowerCase())
const DUPLICATE_CODE = (code: string) => apiError(409, 'DUPLICATE_CODE', `Mã phiếu ${code} đã tồn tại`)

const audit = (actor: User, d: PurchaseReturn, action: 'create' | 'update' | 'status_change', summary: string) =>
  recordAudit({
    actor, action, entityType: 'purchase_return', entityId: d.id,
    entityLabel: `Phiếu trả hàng nhập ${d.code}`, summary, branchId: d.branchId,
  })

/** Chỉ giữ ghi chú hàng không rỗng của thuốc còn trong phiếu; không còn gì → undefined. */
function cleanItemNotes(notes: Record<string, string> | undefined, lines: { drugId: string }[]) {
  const drugIds = new Set(lines.map((l) => l.drugId))
  const kept = Object.entries(notes ?? {}).filter(([id, v]) => drugIds.has(id) && v.trim())
  return kept.length ? Object.fromEntries(kept.map(([k, v]) => [k, v.trim()])) : undefined
}

/**
 * Kiểm + dựng toàn bộ phiếu từ input (chưa ghi store). Lưu tạm KHÔNG kiểm tồn/còn trả được (strict=false);
 * Hoàn thành kiểm lại. Tiền NCC trả > NCC cần trả → chặn ngay.
 */
function buildDoc(id: string, branchId: string, input: ParsedInput) {
  const refs = validatePurchaseReturnRefs({ ...input, branchId })
  if ('code' in refs) return fail(refs)
  const built = buildPurchaseReturnLines(id, branchId, input.lines, refs.receipt, false)
  if ('code' in built) return fail(built)
  const exp = buildRefundExpenses(refs.receipt, input.refundExpenses)
  if ('code' in exp) return fail(exp)
  const money = purchaseReturnAmounts({
    lines: built.lines, discountType: input.discountType, discountValue: input.discountValue,
    refundExpenses: exp.expenses, supplierPaid: input.supplierPaid,
  })
  if (money.supplierPaid > money.totalAmount) {
    return apiError(400, 'SUPPLIER_PAID_EXCEEDS', 'Tiền NCC trả lớn hơn số NCC cần trả')
  }
  const head = {
    supplierId: input.supplierId, goodsReceiptId: input.goodsReceiptId, returnerId: input.returnerId,
    returnedAt: input.returnedAt, note: input.note?.trim() || undefined,
    itemNotes: cleanItemNotes(input.itemNotes, built.lines),
    discountType: input.discountType, discountValue: input.discountValue, refundExpenses: exp.expenses,
    payMethod: input.payMethod, ...money,
  }
  return { lines: built.lines, head }
}

export const purchaseReturnWriteHandlers = [
  // Lưu tạm lần đầu: CHƯA trừ tồn.
  http.post('/api/purchase-returns', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const parsed = createPurchaseReturnSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (!canWritePurchaseReturn(auth.session, input)) return FORBIDDEN('Bạn không có quyền tạo phiếu trả hàng nhập')
    if (!store.branches.some((b) => b.id === input.branchId)) return apiError(400, 'BRANCH_NOT_FOUND', 'Chi nhánh không tồn tại')
    if (input.code && codeTaken(input.code)) return DUPLICATE_CODE(input.code)
    const id = `pr-${++docSeq}`
    const built = buildDoc(id, input.branchId, input)
    if (built instanceof Response) return built
    const now = new Date().toISOString()
    const doc: PurchaseReturn = {
      id, branchId: input.branchId, status: 'draft', createdBy: auth.user.id, createdAt: now, updatedAt: now,
      code: input.code || nextDocCode('THN', input.returnedAt, store.purchaseReturns.map((x) => x.code)),
      ...built.head,
    }
    store.purchaseReturns.push(doc)
    store.purchaseReturnLines.push(...built.lines)
    audit(auth.user, doc, 'create', 'Tạo phiếu tạm')
    return HttpResponse.json(toPurchaseReturnDetail(doc, auth.session), { status: 201 })
  }),

  // Lưu tạm các lần sau: thay toàn bộ header + dòng (chỉ phiếu tạm).
  http.put('/api/purchase-returns/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canWritePurchaseReturn(auth.session, doc)) return FORBIDDEN('Bạn không có quyền sửa phiếu này')
    if (doc.status !== 'draft') return apiError(409, 'INVALID_STATUS', 'Phiếu đã trả hàng hoặc đã huỷ, không sửa được nữa')
    const parsed = updatePurchaseReturnSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (input.code && codeTaken(input.code, doc.id)) return DUPLICATE_CODE(input.code)
    const built = buildDoc(doc.id, doc.branchId, input)
    if (built instanceof Response) return built
    store.purchaseReturnLines = [...store.purchaseReturnLines.filter((l) => l.returnId !== doc.id), ...built.lines]
    // Ô mã để trống = giữ mã hiện tại.
    Object.assign(doc, built.head, { code: input.code || doc.code, updatedAt: new Date().toISOString() })
    return HttpResponse.json(toPurchaseReturnDetail(doc, auth.session))
  }),

  // Phiếu ĐÃ TRẢ: chỉ sửa Người trả, Thời gian, Ghi chú. Không đổi tồn/nợ.
  http.patch('/api/purchase-returns/:id/meta', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canWritePurchaseReturn(auth.session, doc)) return FORBIDDEN('Bạn không có quyền sửa phiếu này')
    if (doc.status !== 'completed') return apiError(409, 'INVALID_STATUS', 'Chỉ sửa nhanh phiếu đã trả hàng')
    const parsed = updatePurchaseReturnMetaSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const { returnerId, returnedAt, note } = parsed.data
    if (!store.users.some((u) => u.id === returnerId && isUserActive(u))) {
      return apiError(400, 'RETURNER_INVALID', 'Người trả không tồn tại hoặc đã bị khoá')
    }
    Object.assign(doc, { returnerId, returnedAt, note: note?.trim() || undefined, updatedAt: new Date().toISOString() })
    audit(auth.user, doc, 'update', 'Sửa người trả / thời gian / ghi chú')
    return HttpResponse.json(toPurchaseReturnDetail(doc, auth.session))
  }),

  // Hoàn thành: trừ tồn + xếp DQG ('Đang chờ gửi', KHÔNG tự gửi). Nợ NCC tự giảm (sổ nợ tính từ phiếu).
  http.post('/api/purchase-returns/:id/complete', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canWritePurchaseReturn(auth.session, doc)) return FORBIDDEN('Bạn không có quyền hoàn thành phiếu này')
    const r = completePurchaseReturn(doc, auth.user.id)
    if (!('ok' in r)) return fail(r)
    audit(auth.user, doc, 'status_change', `${PURCHASE_RETURN_STATUS_LABELS.draft} → ${PURCHASE_RETURN_STATUS_LABELS.completed}`)
    enqueuePurchaseReturn(doc.id)
    return HttpResponse.json(toPurchaseReturnDetail(doc, auth.session))
  }),

  // ☆ đánh dấu: ai xem được chi nhánh của phiếu đều bật/tắt được (như Xuất huỷ).
  http.post('/api/purchase-returns/:id/favourite', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canViewPurchaseReturn(auth.session) || !canAccessBranch(auth.session, doc.branchId)) {
      return FORBIDDEN('Bạn không có quyền với phiếu này')
    }
    doc.isFavourite = !doc.isFavourite
    return HttpResponse.json({ isFavourite: doc.isFavourite })
  }),

  http.post('/api/purchase-returns/:id/cancel', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const doc = find(params.id)
    if (!doc) return NOT_FOUND()
    if (!canWritePurchaseReturn(auth.session, doc)) return FORBIDDEN('Bạn không có quyền huỷ phiếu này')
    const r = cancelPurchaseReturn(doc, auth.user.id)
    if (!('ok' in r)) return fail(r)
    audit(auth.user, doc, 'status_change', `${PURCHASE_RETURN_STATUS_LABELS[r.from]} → ${PURCHASE_RETURN_STATUS_LABELS.cancelled}`)
    return HttpResponse.json(toPurchaseReturnDetail(doc, auth.session))
  }),
]
