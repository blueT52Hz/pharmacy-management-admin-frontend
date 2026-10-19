import { http, HttpResponse } from 'msw'
import { canAccessBranch } from '@/lib/authz'
import { canViewPurchaseReturn, canWritePurchaseReturn } from '@/lib/purchase-return-permissions'
import { buildReturnable } from '@/mocks/domain/purchase-return-lines'
import { filterPurchaseReturns, readPurchaseReturnFilter } from '@/mocks/domain/purchase-return-list'
import { toPurchaseReturnDetail, toPurchaseReturnSummary } from '@/mocks/domain/purchase-return-view'
import { apiError } from '@/mocks/lib/crud-handlers'
import { paginate } from '@/mocks/lib/paginate'
import { SUPER_ADMIN_ROLE_ID } from '@/mocks/seed/roles'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { worksAt } from './disposals'
import { purchaseReturnWriteHandlers } from './purchase-returns-write'

const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NO_VIEW = () => FORBIDDEN('Bạn không có quyền xem phiếu trả hàng nhập')

/** Đọc phiếu trả hàng nhập. Ghi ở purchase-returns-write.ts. Path tĩnh (staff) khai báo TRƯỚC /:id. */
export const purchaseReturnHandlers = [
  http.get('/api/purchase-returns', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canViewPurchaseReturn(auth.session)) return NO_VIEW()
    const url = new URL(request.url)
    const q = (k: string) => url.searchParams.get(k)
    const branchId = q('branchId')
    if (branchId && !canAccessBranch(auth.session, branchId)) return FORBIDDEN('Bạn không có quyền xem chi nhánh này')
    const filter = readPurchaseReturnFilter(q, (b) => (branchId ? b === branchId : canAccessBranch(auth.session, b)))
    const all = filterPurchaseReturns(filter).map((d) => toPurchaseReturnSummary(d, auth.session))
    // Dòng tổng tính trên MỌI phiếu khớp lọc; phiếu hủy không cộng (KiotViet).
    const counted = all.filter((r) => r.status !== 'cancelled')
    const sum = (k: 'goodsAmount' | 'discount' | 'refundExpense' | 'totalAmount' | 'supplierPaid' | 'totalQty') =>
      counted.reduce((s, r) => s + r[k], 0)
    return HttpResponse.json({
      ...paginate(all, Number(q('page') ?? 1), Number(q('pageSize') ?? 15)),
      summary: {
        goodsAmount: sum('goodsAmount'), discount: sum('discount'), refundExpense: sum('refundExpense'),
        totalAmount: sum('totalAmount'), supplierPaid: sum('supplierPaid'), totalQty: sum('totalQty'),
      },
    })
  }),

  // Ô Người trả / Người tạo: chỉ {id, fullName}, không đòi user:read.
  http.get('/api/purchase-returns/staff', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canViewPurchaseReturn(auth.session)) return NO_VIEW()
    const branchId = new URL(request.url).searchParams.get('branchId')
    return HttpResponse.json(
      store.users
        .filter((u) => u.isActive && !u.roleIds.includes(SUPER_ADMIN_ROLE_ID) && worksAt(u.id, branchId))
        .map((u) => ({ id: u.id, fullName: u.fullName }))
    )
  }),

  // Giá vốn bình quân / đơn vị gốc của chi nhánh — "Giá nhập" mặc định khi trả nhanh (không đòi stock-adjustment:read).
  http.get('/api/purchase-returns/costs', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canViewPurchaseReturn(auth.session)) return NO_VIEW()
    const branchId = new URL(request.url).searchParams.get('branchId')
    if (!branchId) return apiError(400, 'VALIDATION_ERROR', 'Thiếu chi nhánh')
    if (!canAccessBranch(auth.session, branchId)) return FORBIDDEN('Bạn không có quyền với chi nhánh này')
    return HttpResponse.json(
      Object.fromEntries(store.drugCosts.filter((c) => c.branchId === branchId).map((c) => [c.drugId, Math.round(c.avgCost)]))
    )
  }),

  http.get('/api/purchase-returns/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canViewPurchaseReturn(auth.session)) return NO_VIEW()
    const d = store.purchaseReturns.find((x) => x.id === params.id)
    if (!d) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu trả hàng nhập')
    if (!canAccessBranch(auth.session, d.branchId)) return FORBIDDEN('Bạn không có quyền xem phiếu này')
    return HttpResponse.json(toPurchaseReturnDetail(d, auth.session))
  }),

  // Màn "trả theo phiếu nhập": các lô của phiếu gốc + còn trả được + chi phí được hoàn.
  http.get('/api/goods-receipts/:id/returnable', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const receipt = store.goodsReceipts.find((r) => r.id === params.id)
    if (!receipt) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập')
    if (!canWritePurchaseReturn(auth.session, receipt)) return FORBIDDEN('Bạn không có quyền trả hàng nhập ở chi nhánh này')
    if (receipt.status !== 'confirmed') {
      return apiError(409, 'RECEIPT_NOT_RETURNABLE', 'Chỉ trả hàng được từ phiếu đã nhập hàng')
    }
    return HttpResponse.json(buildReturnable(receipt))
  }),

  ...purchaseReturnWriteHandlers,
]
