import { http, HttpResponse } from 'msw'
import { createCustomerAddressSchema, type CustomerAddress, type Session } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { findVisibleCustomer } from '@/mocks/domain/customer-branch-scope'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let seq = 100
const FORBIDDEN = () => apiError(403, 'FORBIDDEN', 'Bạn không có quyền sửa khách hàng')
const label = (a: CustomerAddress) => {
  const c = store.customers.find((x) => x.id === a.customerId)
  return `Địa chỉ ${a.label || a.address} của ${c?.name ?? a.customerId}`
}

const NOT_FOUND_CUSTOMER = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy khách hàng')
const NOT_FOUND_ADDRESS = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy địa chỉ')

/** Địa chỉ theo :id — KH của nó ngoài phạm vi chi nhánh của user thì coi như không có. */
const visibleAddress = (session: Session, id: unknown) => {
  const a = store.customerAddresses.find((x) => x.id === id)
  return a && findVisibleCustomer(session, a.customerId) ? a : undefined
}

/** Xác thực + quyền customer:update — mọi route ghi địa chỉ. */
function writer(request: Request) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  return can(auth.session, 'customer:update') ? auth : FORBIDDEN()
}

/** Địa chỉ nhận hàng của KH — tab "Địa chỉ nhận hàng". */
export const customerAddressHandlers = [
  http.get('/api/customers/:id/addresses', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'customer:view')) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem khách hàng')
    if (!findVisibleCustomer(auth.session, params.id)) return NOT_FOUND_CUSTOMER()
    return HttpResponse.json(
      store.customerAddresses
        .filter((a) => a.customerId === params.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    )
  }),

  http.post('/api/customers/:id/addresses', async ({ request, params }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    if (!findVisibleCustomer(auth.session, params.id)) return NOT_FOUND_CUSTOMER()
    const parsed = createCustomerAddressSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const address: CustomerAddress = {
      ...parsed.data,
      id: `ka-${++seq}`,
      customerId: String(params.id),
      createdAt: new Date().toISOString(),
    }
    store.customerAddresses.push(address)
    recordAudit({ actor: auth.user, action: 'create', entityType: 'customer_address', entityId: address.id, entityLabel: label(address), summary: 'Thêm địa chỉ nhận hàng' })
    return HttpResponse.json(address, { status: 201 })
  }),

  http.put('/api/customer-addresses/:id', async ({ request, params }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    const prev = visibleAddress(auth.session, params.id)
    if (!prev) return NOT_FOUND_ADDRESS()
    const parsed = createCustomerAddressSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const next: CustomerAddress = { ...prev, ...parsed.data }
    store.customerAddresses = store.customerAddresses.map((a) => (a.id === prev.id ? next : a))
    recordAudit({ actor: auth.user, action: 'update', entityType: 'customer_address', entityId: next.id, entityLabel: label(next), summary: 'Sửa địa chỉ nhận hàng' })
    return HttpResponse.json(next)
  }),

  http.delete('/api/customer-addresses/:id', ({ request, params }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    const prev = visibleAddress(auth.session, params.id)
    if (!prev) return NOT_FOUND_ADDRESS()
    store.customerAddresses = store.customerAddresses.filter((a) => a.id !== prev.id)
    recordAudit({ actor: auth.user, action: 'delete', entityType: 'customer_address', entityId: prev.id, entityLabel: label(prev), summary: 'Xoá địa chỉ nhận hàng' })
    return new HttpResponse(null, { status: 204 })
  }),
]
