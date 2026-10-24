import { http, HttpResponse } from 'msw'
import { createSupplierDebtAdjustmentSchema, type SupplierDebtAdjustment } from '@/api/contract'
import { can, canAccessAllBranches, canAccessBranch } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { nextDocCode, supplierDebt } from '@/mocks/domain/supplier-debt'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let seq = 6000
const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

/** Điều chỉnh là chứng từ toàn chuỗi → ghi cần thêm phạm vi chi nhánh ALL (xem mọi chi nhánh). */
function auth(request: Request, perm: 'supplier-debt:read' | 'supplier-debt:write') {
  const a = requireAuth(request)
  if (a instanceof Response) return a
  if (!can(a.session, perm)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với công nợ nhà cung cấp')
  if (perm === 'supplier-debt:write' && !canAccessAllBranches(a.session))
    return apiError(403, 'FORBIDDEN', 'Điều chỉnh nợ áp dụng cho cả chuỗi — cần quyền xem mọi chi nhánh')
  return a
}

const toDetail = (d: SupplierDebtAdjustment) => ({
  ...d,
  supplierName: store.suppliers.find((s) => s.id === d.supplierId)?.name ?? '',
  branchName: store.branches.find((b) => b.id === d.branchId)?.name ?? '',
  createdByName: store.users.find((u) => u.id === d.createdBy)?.fullName ?? '',
})

export const supplierDebtAdjustmentHandlers = [
  // "Giá trị nợ điều chỉnh" = nợ mới; server tự tính nợ trước + chênh lệch theo phạm vi chi nhánh user.
  http.post('/api/supplier-debt-adjustments', async ({ request }) => {
    const a = auth(request, 'supplier-debt:write')
    if (a instanceof Response) return a
    const parsed = createSupplierDebtAdjustmentSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (!store.suppliers.some((s) => s.id === input.supplierId)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhà cung cấp')
    if (!canAccessBranch(a.session, input.branchId)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với chi nhánh này')
    if (new Date(input.adjustedAt).getTime() > Date.now() + 60_000)
      return apiError(400, 'FUTURE_DATE', 'Ngày điều chỉnh không được ở tương lai')
    const debtBefore = supplierDebt(input.supplierId, () => true, true)
    if (Math.abs(input.debtAfter - debtBefore) < 0.0001) return apiError(400, 'NO_CHANGE', 'Giá trị nợ không đổi')

    const adj: SupplierDebtAdjustment = {
      ...input,
      id: `sda-${++seq}`,
      code: nextDocCode('DCN', input.adjustedAt, store.supplierDebtAdjustments.map((d) => d.code)),
      debtBefore,
      delta: input.debtAfter - debtBefore,
      status: 'completed',
      createdBy: a.user.id,
      createdAt: new Date().toISOString(),
    }
    store.supplierDebtAdjustments.push(adj)
    recordAudit({
      actor: a.user, action: 'create', entityType: 'supplier_debt_adjustment', entityId: adj.id,
      entityLabel: `Phiếu điều chỉnh ${adj.code}`, summary: `Nợ ${money(debtBefore)} → ${money(adj.debtAfter)}`, branchId: adj.branchId,
    })
    return HttpResponse.json(toDetail(adj), { status: 201 })
  }),

  http.get('/api/supplier-debt-adjustments/:id', ({ request, params }) => {
    const a = auth(request, 'supplier-debt:read')
    if (a instanceof Response) return a
    const d = store.supplierDebtAdjustments.find((x) => x.id === params.id)
    if (!d) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu điều chỉnh')
    if (!canAccessBranch(a.session, d.branchId)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem phiếu này')
    return HttpResponse.json(toDetail(d))
  }),

  http.post('/api/supplier-debt-adjustments/:id/cancel', ({ request, params }) => {
    const a = auth(request, 'supplier-debt:write')
    if (a instanceof Response) return a
    const d = store.supplierDebtAdjustments.find((x) => x.id === params.id)
    if (!d) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu điều chỉnh')
    if (!canAccessBranch(a.session, d.branchId)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với phiếu này')
    if (d.status === 'cancelled') return apiError(409, 'ALREADY_CANCELLED', 'Phiếu điều chỉnh đã hủy trước đó')
    d.status = 'cancelled'
    d.cancelledBy = a.user.id
    d.cancelledAt = new Date().toISOString()
    recordAudit({
      actor: a.user, action: 'status_change', entityType: 'supplier_debt_adjustment', entityId: d.id,
      entityLabel: `Phiếu điều chỉnh ${d.code}`, summary: 'Hoàn thành → Đã hủy', branchId: d.branchId,
    })
    return HttpResponse.json(toDetail(d))
  }),
]
