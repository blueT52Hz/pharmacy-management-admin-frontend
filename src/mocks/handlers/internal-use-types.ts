import { http, HttpResponse } from 'msw'
import { internalUseTypeInputSchema, type InternalUseType, type User } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let typeSeq = 100

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const DUPLICATE = (name: string) => apiError(409, 'DUPLICATE_NAME', `Loại xuất "${name}" đã có`)
const FORBIDDEN = () => apiError(403, 'FORBIDDEN', 'Bạn không có quyền quản lý loại xuất')
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy loại xuất')
const audit = (actor: User, t: InternalUseType, action: 'create' | 'update' | 'delete', summary: string) =>
  recordAudit({ actor, action, entityType: 'internal_use_type', entityId: t.id, entityLabel: `Loại xuất ${t.name}`, summary })

/** Danh mục Loại xuất. Đọc: stock-adjustment:read; ghi: stock-adjustment:create. */
export const internalUseTypeHandlers = [
  http.get('/api/internal-use-types', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock-adjustment:read')) return FORBIDDEN()
    return HttpResponse.json([...store.internalUseTypes].sort((a, b) => a.name.localeCompare(b.name, 'vi')))
  }),

  http.post('/api/internal-use-types', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock-adjustment:create')) return FORBIDDEN()
    const parsed = internalUseTypeInputSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const { name } = parsed.data
    if (store.internalUseTypes.some((t) => sameName(t.name, name))) return DUPLICATE(name)
    const t: InternalUseType = { id: `iut-${++typeSeq}`, name, createdAt: new Date().toISOString() }
    store.internalUseTypes.push(t)
    audit(auth.user, t, 'create', 'Thêm loại xuất')
    return HttpResponse.json(t, { status: 201 })
  }),

  http.put('/api/internal-use-types/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock-adjustment:create')) return FORBIDDEN()
    const t = store.internalUseTypes.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    const parsed = internalUseTypeInputSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const { name } = parsed.data
    if (store.internalUseTypes.some((x) => x.id !== t.id && sameName(x.name, name))) return DUPLICATE(name)
    const old = t.name
    t.name = name
    audit(auth.user, t, 'update', `Đổi tên "${old}" → "${name}"`)
    return HttpResponse.json(t)
  }),

  // Loại đang được phiếu dùng (kể cả phiếu đã huỷ) không xoá được — giữ đúng lịch sử.
  http.delete('/api/internal-use-types/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'stock-adjustment:create')) return FORBIDDEN()
    const t = store.internalUseTypes.find((x) => x.id === params.id)
    if (!t) return NOT_FOUND()
    if (store.internalUses.some((d) => d.typeId === t.id)) {
      return apiError(409, 'TYPE_IN_USE', `Loại xuất "${t.name}" đã có phiếu dùng, không xoá được`)
    }
    store.internalUseTypes = store.internalUseTypes.filter((x) => x.id !== t.id)
    audit(auth.user, t, 'delete', 'Xoá loại xuất')
    return new HttpResponse(null, { status: 204 })
  }),
]
