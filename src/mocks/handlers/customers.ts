import { http, HttpResponse } from 'msw'
import { can, canAccessBranch } from '@/lib/authz'
import { customerOrders, listCustomers, readCustomerFilter } from '@/mocks/domain/customer-list'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText, paginate } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { customerWriteHandlers } from './customers-write'

/** page/pageSize từ query: không phải số nguyên dương → dùng mặc định. */
const intOr = (v: string | null, fallback: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy khách hàng')
const findCustomer = (id: unknown) => store.customers.find((c) => c.id === id)

/** Đọc KH. Ghi ở customers-write.ts. Path tĩnh (/list) khai báo trước /:id. */
export const customerHandlers = [
  // Mảng thô cho ô chọn ở POS / hoá đơn — không lọc isActive ở server (khách là hồ sơ dùng chung, không còn chi nhánh).
  http.get('/api/customers', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const params = new URL(request.url).searchParams
    const q = params.get('q') ?? ''
    return HttpResponse.json(
      store.customers
        .filter((c) => (q ? [c.code, c.name, c.phone, c.address].some((f) => matchesText(f, q)) : true))
    )
  }),

  http.get('/api/customers/list', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'customer:read')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem khách hàng')
    const url = new URL(request.url)
    const q = (k: string) => url.searchParams.get(k)
    const filter = readCustomerFilter(q, (b) => canAccessBranch(auth.session, b))
    const { items, summary } = listCustomers(filter)
    return HttpResponse.json({ ...paginate(items, intOr(q('page'), 1), intOr(q('pageSize'), 15)), summary })
  }),

  // Ô lọc "Người tạo": chỉ những người đã tạo KH (không cần user:read như /api/users).
  http.get('/api/customers/creators', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'customer:read')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem khách hàng')
    const ids = [...new Set(store.customers.map((c) => c.createdBy))]
    return HttpResponse.json(
      ids
        .map((id) => ({ id, name: store.users.find((u) => u.id === id)?.fullName ?? id }))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    )
  }),

  http.get('/api/customers/:id/orders', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'order:read')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem hoá đơn')
    if (!findCustomer(params.id)) return NOT_FOUND()
    const url = new URL(request.url)
    const items = customerOrders(String(params.id), (b) => canAccessBranch(auth.session, b))
    return HttpResponse.json(
      paginate(items, intOr(url.searchParams.get('page'), 1), intOr(url.searchParams.get('pageSize'), 10))
    )
  }),

  ...customerWriteHandlers,
]
