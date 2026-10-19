import { http, HttpResponse } from 'msw'
import { can, canAccessBranch } from '@/lib/authz'
import { branchScopeOfRole } from '@/lib/branch-scope'
import { filterDisposals, readDisposalFilter } from '@/mocks/domain/disposal-list'
import { toDisposalDetail, toDisposalSummary } from '@/mocks/domain/disposal-view'
import { apiError } from '@/mocks/lib/crud-handlers'
import { paginate } from '@/mocks/lib/paginate'
import { SUPER_ADMIN_ROLE_ID } from '@/mocks/seed/roles'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { disposalWriteHandlers } from './disposals-write'

const FORBIDDEN = (msg: string) => apiError(403, 'FORBIDDEN', msg)
const NO_VIEW = () => FORBIDDEN('Bạn không có quyền xem phiếu xuất hủy')

/** User làm được ở chi nhánh: branchIds chứa chi nhánh, hoặc rỗng + vai trò có phạm vi chi nhánh ALL. */
export function worksAt(userId: string, branchId: string | null) {
  const u = store.users.find((x) => x.id === userId)!
  if (!branchId || u.branchIds.includes(branchId)) return true
  return u.branchIds.length === 0 &&
    u.roleIds.some((r) => store.roles.some((x) => x.id === r && branchScopeOfRole(x.name) === 'ALL'))
}

/** Đọc phiếu xuất hủy. Ghi ở disposals-write.ts. Path tĩnh (staff, costs) khai báo TRƯỚC /:id. */
export const disposalHandlers = [
  http.get('/api/disposals', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock-adjustment:read')) return NO_VIEW()
    const url = new URL(request.url)
    const q = (k: string) => url.searchParams.get(k)
    const branchId = q('branchId')
    if (branchId && !canAccessBranch(auth.session, branchId)) return FORBIDDEN('Bạn không có quyền xem chi nhánh này')
    const filter = readDisposalFilter(q, (b) => (branchId ? b === branchId : canAccessBranch(auth.session, b)))
    const items = filterDisposals(filter).map(toDisposalSummary)
    return HttpResponse.json(paginate(items, Number(q('page') ?? 1), Number(q('pageSize') ?? 15)))
  }),

  // Ô Người xuất hủy / Người tạo: chỉ {id, fullName}, không đòi user:read.
  http.get('/api/disposals/staff', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock-adjustment:read')) return NO_VIEW()
    const branchId = new URL(request.url).searchParams.get('branchId')
    return HttpResponse.json(
      store.users
        .filter((u) => u.isActive && !u.roleIds.includes(SUPER_ADMIN_ROLE_ID) && worksAt(u.id, branchId))
        .map((u) => ({ id: u.id, fullName: u.fullName }))
    )
  }),

  // Giá vốn bình quân / đơn vị gốc theo thuốc của chi nhánh — cột Giá vốn khi đang lập phiếu.
  http.get('/api/disposals/costs', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock-adjustment:read')) return NO_VIEW()
    const branchId = new URL(request.url).searchParams.get('branchId')
    if (!branchId) return apiError(400, 'VALIDATION_ERROR', 'Thiếu chi nhánh')
    if (!canAccessBranch(auth.session, branchId)) return FORBIDDEN('Bạn không có quyền với chi nhánh này')
    return HttpResponse.json(
      Object.fromEntries(store.drugCosts.filter((c) => c.branchId === branchId).map((c) => [c.drugId, c.avgCost]))
    )
  }),

  http.get('/api/disposals/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock-adjustment:read')) return NO_VIEW()
    const d = store.disposals.find((x) => x.id === params.id)
    if (!d) return apiError(404, 'NOT_FOUND', 'Không tìm thấy phiếu xuất hủy')
    if (!canAccessBranch(auth.session, d.branchId)) return FORBIDDEN('Bạn không có quyền xem phiếu này')
    return HttpResponse.json(toDisposalDetail(d))
  }),

  ...disposalWriteHandlers,
]
