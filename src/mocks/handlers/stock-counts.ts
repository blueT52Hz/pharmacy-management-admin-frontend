import { http, HttpResponse } from 'msw'
import { can, canAccessBranch } from '@/lib/authz'
import { computeCountWarnings } from '@/mocks/domain/stock-count'
import { filterStockCounts, readListFilter } from '@/mocks/domain/stock-count-list'
import { toCountDetail, toCountSummary } from '@/mocks/domain/stock-count-view'
import { apiError } from '@/mocks/lib/crud-handlers'
import { paginate } from '@/mocks/lib/paginate'
import { SUPER_ADMIN_ROLE_ID } from '@/mocks/seed/roles'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { stockCountWriteHandlers } from './stock-counts-write'

const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu kiểm kho')

/** Đọc phiếu kiểm kho. Ghi (tạo, lưu tạm, hoàn thành, huỷ, đánh dấu) ở stock-counts-write.ts. */
export const stockCountHandlers = [
  // Danh sách có phân trang, lọc + sắp xếp như KiotViet (mã phiếu, hàng, lô/HSD, ngày, trạng thái, người tạo).
  http.get('/api/stock-counts', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock_count:view')) return FORBIDDEN('Bạn không có quyền xem phiếu kiểm kho')

    const url = new URL(request.url)
    const q = (k: string) => url.searchParams.get(k)
    const branchId = q('branchId')
    if (branchId && !canAccessBranch(auth.session, branchId)) {
      return FORBIDDEN('Bạn không có quyền xem chi nhánh này')
    }
    const filter = readListFilter(q, (b) => (branchId ? b === branchId : canAccessBranch(auth.session, b)))
    const items = filterStockCounts(filter).map(toCountSummary)
    return HttpResponse.json(paginate(items, Number(q('page') ?? 1), Number(q('pageSize') ?? 15)))
  }),

  // Ô "Người tạo" của bộ lọc: chỉ {id, fullName}, không đòi quyền user:view (OWNER không có).
  http.get('/api/stock-counts/creators', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock_count:view')) return FORBIDDEN('Bạn không có quyền xem phiếu kiểm kho')
    return HttpResponse.json(
      store.users
        .filter((u) => u.isActive && !u.roleIds.includes(SUPER_ADMIN_ROLE_ID))
        .map((u) => ({ id: u.id, fullName: u.fullName }))
    )
  }),

  http.get('/api/stock-counts/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canAccessBranch(auth.session, c.branchId)) return FORBIDDEN('Bạn không có quyền xem phiếu này')
    return HttpResponse.json(toCountDetail(c))
  }),

  http.get('/api/stock-counts/:id/warnings', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const c = store.stockCounts.find((x) => x.id === params.id)
    if (!c) return NOT_FOUND()
    if (!canAccessBranch(auth.session, c.branchId)) return FORBIDDEN('Bạn không có quyền xem phiếu này')
    return HttpResponse.json(computeCountWarnings(c.id))
  }),

  ...stockCountWriteHandlers,
]
