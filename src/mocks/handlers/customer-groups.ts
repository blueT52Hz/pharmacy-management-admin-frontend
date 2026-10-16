import { http, HttpResponse } from 'msw'
import { createCustomerGroupSchema, type CreateCustomerGroupInput, type CustomerGroup } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let seq = 100
const label = (g: CustomerGroup) => `Nhóm khách hàng ${g.name}`

/** Ghi nhóm cần customer:update. */
function writer(request: Request) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  return can(auth.session, 'customer:update') ? auth : apiError(403, 'FORBIDDEN', 'Bạn không có quyền sửa nhóm khách hàng')
}

function parse(body: unknown, editingId?: string): CreateCustomerGroupInput | Response {
  const parsed = createCustomerGroupSchema.safeParse(body)
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
  const name = parsed.data.name.toLowerCase()
  if (store.customerGroups.some((g) => g.id !== editingId && g.name.toLowerCase() === name))
    return apiError(409, 'DUPLICATE_GROUP_NAME', `Nhóm "${parsed.data.name}" đã tồn tại`)
  return parsed.data
}

export const customerGroupHandlers = [
  http.get('/api/customer-groups', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json([...store.customerGroups].sort((a, b) => a.name.localeCompare(b.name, 'vi')))
  }),

  http.post('/api/customer-groups', async ({ request }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    const input = parse(await request.json())
    if (input instanceof Response) return input
    const group: CustomerGroup = { ...input, id: `kg-${++seq}` }
    store.customerGroups.push(group)
    recordAudit({ actor: auth.user, action: 'create', entityType: 'customer_group', entityId: group.id, entityLabel: label(group), summary: 'Tạo mới' })
    return HttpResponse.json(group, { status: 201 })
  }),

  http.put('/api/customer-groups/:id', async ({ request, params }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    const prev = store.customerGroups.find((g) => g.id === params.id)
    if (!prev) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhóm khách hàng')
    const input = parse(await request.json(), prev.id)
    if (input instanceof Response) return input
    const next: CustomerGroup = { ...input, id: prev.id }
    store.customerGroups = store.customerGroups.map((g) => (g.id === prev.id ? next : g))
    recordAudit({ actor: auth.user, action: 'update', entityType: 'customer_group', entityId: next.id, entityLabel: label(next), summary: 'Cập nhật thông tin' })
    return HttpResponse.json(next)
  }),

  // Xoá nhóm: KH thuộc nhóm về "Chưa có nhóm" (như KiotViet).
  http.delete('/api/customer-groups/:id', ({ request, params }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    const group = store.customerGroups.find((g) => g.id === params.id)
    if (!group) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhóm khách hàng')
    for (const c of store.customers) if (c.groupId === group.id) c.groupId = null
    store.customerGroups = store.customerGroups.filter((g) => g.id !== group.id)
    recordAudit({ actor: auth.user, action: 'delete', entityType: 'customer_group', entityId: group.id, entityLabel: label(group), summary: 'Xoá nhóm' })
    return new HttpResponse(null, { status: 204 })
  }),
]
