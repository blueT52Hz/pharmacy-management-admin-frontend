import { http, HttpResponse } from 'msw'
import { can, canAccessAllBranches, canAccessBranch } from '@/lib/authz'
import { listSuppliers, readSupplierFilter, supplierReceipts } from '@/mocks/domain/supplier-list'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText, paginate } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { supplierWriteHandlers } from './suppliers-write'

/** page/pageSize từ query: không phải số nguyên dương → dùng mặc định. */
const intOr = (v: string | null, fallback: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

/** Đọc NCC. Ghi ở suppliers-write.ts. Path tĩnh (/list) khai báo trước /:id. */
export const supplierHandlers = [
  // Mảng thô cho ô chọn (Nhập hàng, Hàng hoá) — giữ nguyên hành vi cũ.
  http.get('/api/suppliers', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const q = new URL(request.url).searchParams.get('q') ?? ''
    return HttpResponse.json(
      store.suppliers.filter((s) =>
        q ? [s.code, s.name, s.taxCode, s.phone, s.contactPerson].some((f) => matchesText(f, q)) : true
      )
    )
  }),

  http.get('/api/suppliers/list', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'supplier:read')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem nhà cung cấp')
    const url = new URL(request.url)
    const q = (k: string) => url.searchParams.get(k)
    const filter = readSupplierFilter(
      q,
      (b) => canAccessBranch(auth.session, b),
      can(auth.session, 'supplier-debt:read'),
      canAccessAllBranches(auth.session)
    )
    const { items, totalPurchase, currentDebt } = listSuppliers(filter)
    return HttpResponse.json({
      ...paginate(items, intOr(q('page'), 1), intOr(q('pageSize'), 15)),
      summary: { totalPurchase, currentDebt },
    })
  }),

  http.get('/api/suppliers/:id/receipts', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'goods-receipt:read')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem phiếu nhập')
    if (!store.suppliers.some((s) => s.id === params.id)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhà cung cấp')
    const url = new URL(request.url)
    const items = supplierReceipts(String(params.id), (b) => canAccessBranch(auth.session, b))
    return HttpResponse.json(
      paginate(items, intOr(url.searchParams.get('page'), 1), intOr(url.searchParams.get('pageSize'), 10))
    )
  }),

  ...supplierWriteHandlers,
]
