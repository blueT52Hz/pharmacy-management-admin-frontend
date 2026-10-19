import { http, HttpResponse } from 'msw'
import { normalizeRoleName, roleUpsertSchema, type Role } from '@/api/contract'
import { can, canAny } from '@/lib/authz'
import { canAssignRole, canGrantPermissions } from '@/lib/rbac-guards'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import type { StoredRole } from '@/mocks/seed/roles'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const FORBIDDEN = (message: string) => apiError(403, 'FORBIDDEN', message)

const countUsers = (roleId: string) =>
  store.users.filter((u) => u.roleIds.includes(roleId)).length

const toDto = (r: StoredRole): Role => ({ ...r, userCount: countUsers(r.id) })

let seq = 100

export const roleHandlers = [
  // user:read cũng cần đọc role để hiển thị badge và gán role cho user.
  http.get('/api/roles', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canAny(auth.session, ['permission:read', 'user:read'])) {
      return FORBIDDEN('Bạn không có quyền xem vai trò')
    }
    return HttpResponse.json(store.roles.map(toDto))
  }),

  http.post('/api/roles', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'permission:update')) return FORBIDDEN('Bạn không có quyền tạo vai trò')

    const parsed = roleUpsertSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const name = normalizeRoleName(parsed.data.name)
    if (store.roles.some((r) => r.name === name)) {
      return apiError(409, 'DUPLICATE_ROLE_NAME', `Vai trò ${name} đã tồn tại`)
    }
    if (!canGrantPermissions(auth.session, parsed.data.permissions)) {
      return FORBIDDEN('Không thể cấp quyền mà chính bạn không có')
    }

    const role: StoredRole = {
      id: `r-${++seq}`,
      name,
      description: parsed.data.description.trim(),
      permissions: [...new Set(parsed.data.permissions)],
      isSystem: false,
      createdAt: new Date().toISOString(),
    }
    store.roles.push(role)
    recordAudit({
      actor: auth.user, action: 'create', entityType: 'role', entityId: role.id,
      entityLabel: `Vai trò ${role.name}`, summary: `Tạo mới với ${role.permissions.length} quyền`,
    })
    return HttpResponse.json(toDto(role), { status: 201 })
  }),

  http.put('/api/roles/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'permission:update')) return FORBIDDEN('Bạn không có quyền sửa vai trò')

    const role = store.roles.find((r) => r.id === params.id)
    if (!role) return apiError(404, 'NOT_FOUND', 'Không tìm thấy vai trò')
    if (role.isSystem) return FORBIDDEN('Không thể sửa vai trò hệ thống')
    if (!canAssignRole(auth.session, role)) {
      return FORBIDDEN('Bạn không thể sửa vai trò có quyền vượt quá bạn')
    }

    const parsed = roleUpsertSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const name = normalizeRoleName(parsed.data.name)
    if (store.roles.some((r) => r.name === name && r.id !== role.id)) {
      return apiError(409, 'DUPLICATE_ROLE_NAME', `Vai trò ${name} đã tồn tại`)
    }
    if (!canGrantPermissions(auth.session, parsed.data.permissions)) {
      return FORBIDDEN('Không thể cấp quyền mà chính bạn không có')
    }

    role.name = name
    role.description = parsed.data.description.trim()
    role.permissions = [...new Set(parsed.data.permissions)]
    recordAudit({
      actor: auth.user, action: 'update', entityType: 'role', entityId: role.id,
      entityLabel: `Vai trò ${role.name}`, summary: `Cập nhật, còn ${role.permissions.length} quyền`,
    })
    return HttpResponse.json(toDto(role))
  }),

  http.delete('/api/roles/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'permission:update')) return FORBIDDEN('Bạn không có quyền xoá vai trò')

    const role = store.roles.find((r) => r.id === params.id)
    if (!role) return apiError(404, 'NOT_FOUND', 'Không tìm thấy vai trò')
    if (role.isSystem) return FORBIDDEN('Không thể xoá vai trò hệ thống')
    if (!canAssignRole(auth.session, role)) {
      return FORBIDDEN('Bạn không thể xoá vai trò có quyền vượt quá bạn')
    }
    const inUse = countUsers(role.id)
    if (inUse > 0) {
      return apiError(409, 'ROLE_IN_USE', `Vai trò đang được gán cho ${inUse} người dùng`)
    }

    store.roles = store.roles.filter((r) => r.id !== role.id)
    recordAudit({
      actor: auth.user, action: 'delete', entityType: 'role', entityId: role.id,
      entityLabel: `Vai trò ${role.name}`, summary: 'Xoá vai trò',
    })
    return new HttpResponse(null, { status: 204 })
  }),
]
