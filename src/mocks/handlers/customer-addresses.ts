import { http, HttpResponse } from 'msw'
import { createCustomerAddressSchema, type CustomerAddress } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let seq = 100
const FORBIDDEN = () => apiError(403, 'FORBIDDEN', 'Bạn không có quyền sửa khách hàng')
const label = (a: CustomerAddress) => {
  const c = store.customers.find((x) => x.id === a.customerId)
  return `Địa chỉ ${a.label || a.address} của ${c?.name ?? a.customerId}`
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
    return HttpResponse.json(
      store.customerAddresses
        .filter((a) => a.customerId === params.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    )
  }),

  http.post('/api/customers/:id/addresses', async ({ request, params }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    if (!store.customers.some((c) => c.id === params.id)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy khách hàng')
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
    const prev = store.customerAddresses.find((a) => a.id === params.id)
    if (!prev) return apiError(404, 'NOT_FOUND', 'Không tìm thấy địa chỉ')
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
    const prev = store.customerAddresses.find((a) => a.id === params.id)
    if (!prev) return apiError(404, 'NOT_FOUND', 'Không tìm thấy địa chỉ')
    store.customerAddresses = store.customerAddresses.filter((a) => a.id !== prev.id)
    recordAudit({ actor: auth.user, action: 'delete', entityType: 'customer_address', entityId: prev.id, entityLabel: label(prev), summary: 'Xoá địa chỉ nhận hàng' })
    return new HttpResponse(null, { status: 204 })
  }),
]
