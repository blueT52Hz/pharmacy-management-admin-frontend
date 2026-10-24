import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { createRoleSchema, permissionCodeSchema } from '@/api/contract'
import { can } from '@/lib/authz'
import { canGrantPermissions } from '@/lib/rbac-guards'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { findRole, levelOfUser } from '@/mocks/lib/user-view'
import type { StoredRole } from '@/mocks/seed/roles'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const FORBIDDEN = (message: string) => beError(1004, message)
const NOT_FOUND = () => beError(1502, 'Không tìm thấy vai trò')
const INVALID = (issues: unknown) =>
  apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', issues)

/** Level thấp nhất của vai trò tự tạo = level CUSTOMER (20) + 1. */
const CUSTOMER_LEVEL = 20

/** Chỉ đếm user chưa xoá mềm — user đã xoá không chặn xoá vai trò (xoá mềm vai trò như BE). */
const countUsers = (code: string) =>
  store.users.filter((u) => u.roleCode === code && !u.deletedAt).length

/** Hậu tố 6 ký tự base36; cắt mã gốc để tổng không quá 50 ký tự — như BE. */
const toDeletedCode = (code: string) => {
  const suffix = `_DEL_${Date.now().toString(36).slice(-6)}`
  return `${code.slice(0, 50 - suffix.length)}${suffix}`
}

/** Item của `GET /permission/roles` — không có `id`. */
const toDto = (r: StoredRole) => ({
  code: r.code,
  name: r.name,
  description: r.description,
  level: r.level,
  permissionCount: r.permissions.length,
  isSystem: r.isSystem,
  userCount: countUsers(r.code),
  createdAt: r.createdAt,
})

/** Bỏ dấu tiếng Việt, HOA, gom ký tự lạ thành `_`, tối đa 50 ký tự — như `toRoleCode` của BE. */
const toRoleCode = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50)

const updatePermissionsSchema = z.object({ permissionCodes: z.array(permissionCodeSchema) })

export const roleHandlers = [
  // Như BE: chỉ cần permission:read.
  http.get('/api/permission/roles', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'permission:read')) {
      return FORBIDDEN('Bạn không có quyền xem vai trò')
    }
    // BE trả theo level giảm dần.
    return HttpResponse.json(store.roles.filter((r) => !r.deletedAt).sort((a, b) => b.level - a.level).map(toDto))
  }),

  http.get('/api/permission/roles/:code/permissions', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'permission:read')) {
      return FORBIDDEN('Bạn không có quyền xem vai trò')
    }
    const role = findRole(String(params.code))
    if (!role) return NOT_FOUND()
    return HttpResponse.json({
      role: { code: role.code, name: role.name, description: role.description, level: role.level },
      permissionCodes: role.permissions,
    })
  }),

  http.post('/api/permission/roles', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'permission:update')) return FORBIDDEN('Bạn không có quyền tạo vai trò')

    const parsed = createRoleSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const { name, description, level, permissionCodes } = parsed.data

    const code = toRoleCode(name)
    if (!code) return beError(1002, 'Tên vai trò không hợp lệ')
    if (findRole(code)) return beError(1601, `Vai trò ${code} đã tồn tại`)
    if (level <= CUSTOMER_LEVEL || level >= levelOfUser(auth.stored)) {
      return beError(1508, 'Level phải lớn hơn level CUSTOMER và nhỏ hơn level của bạn')
    }
    if (!canGrantPermissions(auth.session, permissionCodes)) {
      return beError(1509, 'Không thể cấp quyền mà chính bạn không có')
    }

    const role: StoredRole = {
      // Có hậu tố thời gian: tạo lại mã đã xoá mềm không được trùng id với bản cũ.
      id: `r-${code.toLowerCase()}-${Date.now().toString(36)}`,
      code,
      name: name.trim(),
      description: description?.trim() || null,
      level,
      isSystem: false,
      createdAt: new Date().toISOString(),
      permissions: [...new Set(permissionCodes)],
    }
    store.roles.push(role)
    recordAudit({
      actor: auth.user, action: 'create', entityType: 'role', entityId: role.id,
      entityLabel: `Vai trò ${role.code}`, summary: `Tạo mới với ${role.permissions.length} quyền`,
    })
    return HttpResponse.json(toDto(role), { status: 201 })
  }),

  http.put('/api/permission/roles/:code/permissions', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'permission:update')) return FORBIDDEN('Bạn không có quyền sửa vai trò')

    const role = findRole(String(params.code))
    if (!role) return NOT_FOUND()
    if (role.code === 'SUPER_ADMIN') return beError(1504, 'Không thể sửa quyền vai trò SUPER_ADMIN')
    if (!auth.session.isSuperAdmin && role.level >= levelOfUser(auth.stored)) {
      return beError(1508, 'Không thể sửa vai trò có level ngang hoặc cao hơn bạn')
    }
    const parsed = updatePermissionsSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    if (!canGrantPermissions(auth.session, parsed.data.permissionCodes)) {
      return beError(1509, 'Không thể cấp quyền mà chính bạn không có')
    }

    role.permissions = [...new Set(parsed.data.permissionCodes)]
    recordAudit({
      actor: auth.user, action: 'update', entityType: 'role', entityId: role.id,
      entityLabel: `Vai trò ${role.code}`, summary: `Cập nhật, còn ${role.permissions.length} quyền`,
    })
    return HttpResponse.json({ success: true })
  }),

  http.delete('/api/permission/roles/:code', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'permission:update')) return FORBIDDEN('Bạn không có quyền xoá vai trò')

    const role = findRole(String(params.code))
    if (!role) return NOT_FOUND()
    if (role.isSystem) return beError(1504, 'Không thể xoá vai trò hệ thống')
    if (!auth.session.isSuperAdmin && role.level >= levelOfUser(auth.stored)) {
      return beError(1508, 'Không thể xoá vai trò có level ngang hoặc cao hơn bạn')
    }
    if (countUsers(role.code) > 0) {
      return beError(1510, 'Vai trò vẫn còn được gán cho người dùng')
    }

    // Xoá mềm: đánh dấu + đổi mã để nhả mã cho vai trò tạo lại; bỏ quyền như BE.
    const originalCode = role.code
    role.deletedAt = new Date().toISOString()
    role.code = toDeletedCode(originalCode)
    role.permissions = []
    recordAudit({
      actor: auth.user, action: 'delete', entityType: 'role', entityId: role.id,
      entityLabel: `Vai trò ${originalCode}`, summary: 'Xoá vai trò',
    })
    return HttpResponse.json({ success: true })
  }),
]
