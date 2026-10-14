import { http, HttpResponse } from 'msw'
import { createSupplierGroupSchema, type CreateSupplierGroupInput, type SupplierGroup } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let seq = 100
const label = (g: SupplierGroup) => `Nhóm NCC ${g.name}`

/** Ghi nhóm cần supplier:update. */
function writer(request: Request) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  return can(auth.session, 'supplier:update') ? auth : apiError(403, 'FORBIDDEN', 'Bạn không có quyền sửa nhóm nhà cung cấp')
}

function parse(body: unknown, editingId?: string): CreateSupplierGroupInput | Response {
  const parsed = createSupplierGroupSchema.safeParse(body)
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
  const name = parsed.data.name.toLowerCase()
  if (store.supplierGroups.some((g) => g.id !== editingId && g.name.toLowerCase() === name))
    return apiError(409, 'DUPLICATE_GROUP_NAME', `Nhóm "${parsed.data.name}" đã tồn tại`)
  return parsed.data
}

export const supplierGroupHandlers = [
  http.get('/api/supplier-groups', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json([...store.supplierGroups].sort((a, b) => a.name.localeCompare(b.name, 'vi')))
  }),

  http.post('/api/supplier-groups', async ({ request }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    const input = parse(await request.json())
    if (input instanceof Response) return input
    const group: SupplierGroup = { ...input, id: `sg-${++seq}` }
    store.supplierGroups.push(group)
    recordAudit({ actor: auth.user, action: 'create', entityType: 'supplier_group', entityId: group.id, entityLabel: label(group), summary: 'Tạo mới' })
    return HttpResponse.json(group, { status: 201 })
  }),

  http.put('/api/supplier-groups/:id', async ({ request, params }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    const prev = store.supplierGroups.find((g) => g.id === params.id)
    if (!prev) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhóm nhà cung cấp')
    const input = parse(await request.json(), prev.id)
    if (input instanceof Response) return input
    const next: SupplierGroup = { ...input, id: prev.id }
    store.supplierGroups = store.supplierGroups.map((g) => (g.id === prev.id ? next : g))
    recordAudit({ actor: auth.user, action: 'update', entityType: 'supplier_group', entityId: next.id, entityLabel: label(next), summary: 'Cập nhật thông tin' })
    return HttpResponse.json(next)
  }),

  // Xoá nhóm: NCC thuộc nhóm về "Chưa có nhóm" (như KiotViet).
  http.delete('/api/supplier-groups/:id', ({ request, params }) => {
    const auth = writer(request)
    if (auth instanceof Response) return auth
    const group = store.supplierGroups.find((g) => g.id === params.id)
    if (!group) return apiError(404, 'NOT_FOUND', 'Không tìm thấy nhóm nhà cung cấp')
    for (const s of store.suppliers) if (s.groupId === group.id) s.groupId = null
    store.supplierGroups = store.supplierGroups.filter((g) => g.id !== group.id)
    recordAudit({ actor: auth.user, action: 'delete', entityType: 'supplier_group', entityId: group.id, entityLabel: label(group), summary: 'Xoá nhóm' })
    return new HttpResponse(null, { status: 204 })
  }),
]
