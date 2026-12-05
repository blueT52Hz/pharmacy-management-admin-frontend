import { http, HttpResponse } from 'msw'
import { createSupplierPaymentSchema, type Session, type SupplierPayment } from '@/api/contract'
import { can, canAccessAllBranches, canAccessBranch } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { nextDocCode, nextPaymentId, receiptPaid, supplierDebt } from '@/mocks/domain/supplier-debt'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
const nameOf = <T extends { id: string }>(list: T[], id: string, pick: (x: T) => string) => {
  const x = list.find((i) => i.id === id)
  return x ? pick(x) : ''
}

/** Xác thực + quyền công nợ. */
function auth(request: Request, perm: 'supplier-debt:read' | 'supplier-debt:write') {
  const a = requireAuth(request)
  if (a instanceof Response) return a
  return can(a.session, perm) ? a : apiError(403, 'FORBIDDEN', 'Bạn không có quyền với công nợ nhà cung cấp')
}

/** Chi nhánh liên quan tới phiếu chi: nơi chi tiền + chi nhánh của các phiếu nhập được phân bổ. */
function branchesOf(p: SupplierPayment): string[] {
  const set = new Set([p.branchId])
  for (const al of p.allocations) {
    const r = store.goodsReceipts.find((x) => x.id === al.receiptId)
    if (r) set.add(r.branchId)
  }
  return [...set]
}

function toDetail(p: SupplierPayment, s: Session) {
  return {
    ...p,
    canCancel:
      p.status === 'completed' &&
      can(s, 'supplier-debt:write') &&
      branchesOf(p).every((b) => canAccessBranch(s, b)),
    supplierName: nameOf(store.suppliers, p.supplierId, (s) => s.name),
    branchName: nameOf(store.branches, p.branchId, (b) => b.name),
    createdByName: nameOf(store.users, p.createdBy, (u) => u.fullName),
    allocations: p.allocations.map((a) => ({ ...a, receiptCode: nameOf(store.goodsReceipts, a.receiptId, (r) => r.code) })),
  }
}

export const supplierPaymentHandlers = [
  http.post('/api/supplier-payments', async ({ request }) => {
    const a = auth(request, 'supplier-debt:write')
    if (a instanceof Response) return a
    const parsed = createSupplierPaymentSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (!store.suppliers.some((s) => s.id === input.supplierId)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhà cung cấp')
    if (!canAccessBranch(a.session, input.branchId)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    // Không ghi nhận thanh toán ở tương lai (cho lệch đồng hồ 1 phút).
    if (new Date(input.paidAt).getTime() > Date.now() + 60_000)
      return apiError(400, 'FUTURE_DATE', 'Thời gian thanh toán không được ở tương lai')

    const seen = new Set<string>()
    for (const al of input.allocations) {
      const r = store.goodsReceipts.find((x) => x.id === al.receiptId)
      if (!r || seen.has(al.receiptId) || r.status !== 'confirmed' || r.supplierId !== input.supplierId || !canAccessBranch(a.session, r.branchId))
        return apiError(400, 'INVALID_ALLOCATION', 'Có phiếu nhập không hợp lệ để phân bổ (chưa xác nhận, khác NCC hoặc trùng)')
      seen.add(al.receiptId)
      const remaining = r.totalAmount - receiptPaid(r.id)
      // Người khác vừa trả phiếu này → báo rõ để dialog tải lại.
      if (al.amount > remaining + 0.0001)
        return apiError(409, 'ALLOCATION_EXCEEDS_DEBT', `Phiếu ${r.code} chỉ còn nợ ${money(remaining)}`)
    }

    // Không trả vượt nợ (vd. đã điều chỉnh giảm/chiết khấu) — tránh nợ âm. Kiểm cả phạm vi người trả
    // lẫn toàn chuỗi: người xem một phần chi nhánh không thấy điều chỉnh nhưng vẫn không được làm nợ chuỗi âm.
    const total = input.allocations.reduce((s, x) => s + x.amount, 0)
    const scoped = supplierDebt(input.supplierId, (b) => canAccessBranch(a.session, b), canAccessAllBranches(a.session))
    if (total > scoped + 0.0001)
      return apiError(409, 'EXCEEDS_SUPPLIER_DEBT', `Tổng trả ${money(total)} vượt nợ hiện tại ${money(Math.max(0, scoped))}`)
    // Nợ toàn chuỗi thấp hơn (đã điều chỉnh/chiết khấu) — không lộ con số chuỗi cho người xem một phần.
    if (total > supplierDebt(input.supplierId, () => true, true) + 0.0001)
      return apiError(409, 'EXCEEDS_SUPPLIER_DEBT', 'Nợ nhà cung cấp đã được điều chỉnh giảm ở cấp chuỗi - số trả vượt nợ thực tế, liên hệ chủ nhà thuốc')

    const now = new Date().toISOString()
    const payment: SupplierPayment = {
      ...input,
      id: nextPaymentId(),
      code: nextDocCode('TTPN', input.paidAt, store.supplierPayments.map((p) => p.code)),
      amount: total,
      source: 'manual',
      status: 'completed',
      createdBy: a.user.id,
      createdAt: now,
    }
    store.supplierPayments.push(payment)
    recordAudit({
      actor: a.user, action: 'create', entityType: 'supplier_payment', entityId: payment.id,
      entityLabel: `Phiếu thanh toán ${payment.code}`, summary: `Trả NCC ${money(payment.amount)}`, branchId: payment.branchId,
    })
    return HttpResponse.json(toDetail(payment, a.session), { status: 201 })
  }),

  http.get('/api/supplier-payments/:id', ({ request, params }) => {
    const a = auth(request, 'supplier-debt:read')
    if (a instanceof Response) return a
    const p = store.supplierPayments.find((x) => x.id === params.id)
    if (!p) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu thanh toán')
    // Xem được nếu thấy ít nhất một chi nhánh liên quan (nơi chi hoặc phiếu được phân bổ) — khớp sổ nợ.
    if (!branchesOf(p).some((b) => canAccessBranch(a.session, b)))
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem phiếu này')
    return HttpResponse.json(toDetail(p, a.session))
  }),

  // Huỷ: không xoá — phần phân bổ không còn tính, phiếu nhập trở lại còn nợ.
  http.post('/api/supplier-payments/:id/cancel', ({ request, params }) => {
    const a = auth(request, 'supplier-debt:write')
    if (a instanceof Response) return a
    const p = store.supplierPayments.find((x) => x.id === params.id)
    if (!p) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu thanh toán')
    // Huỷ làm nợ tăng lại ở mọi phiếu được phân bổ → phải có quyền với TẤT CẢ chi nhánh liên quan.
    if (!branchesOf(p).every((b) => canAccessBranch(a.session, b)))
      return apiError(403, 'FORBIDDEN', 'Phiếu chi phân bổ vào chi nhánh bạn không quản lý - không huỷ được')
    if (p.status === 'cancelled') return apiError(409, 'ALREADY_CANCELLED', 'Phiếu thanh toán đã huỷ trước đó')
    p.status = 'cancelled'
    p.cancelledBy = a.user.id
    p.cancelledAt = new Date().toISOString()
    recordAudit({
      actor: a.user, action: 'status_change', entityType: 'supplier_payment', entityId: p.id,
      entityLabel: `Phiếu thanh toán ${p.code}`, summary: 'Hoàn thành → Đã huỷ', branchId: p.branchId,
    })
    return HttpResponse.json(toDetail(p, a.session))
  }),
]
