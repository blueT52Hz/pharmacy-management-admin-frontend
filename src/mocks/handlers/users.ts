import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { createUserSchema, updateUserSchema, type User } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { matchesText } from '@/mocks/lib/paginate'
import {
  checkBranchFit, checkBranchScope, checkCanManage, checkDuplicate, checkRoleAssignable,
} from '@/mocks/lib/user-rules'
import { findRole, toBeUser } from '@/mocks/lib/user-view'
import type { StoredUser } from '@/mocks/seed/users'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const FORBIDDEN = (message: string) => beError(1004, message)
const INVALID = (issues: unknown) =>
  apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', issues)
const NOT_FOUND = () => beError(1200, 'Không tìm thấy người dùng')

let seq = 100

const changeRoleSchema = z.object({ roleCode: z.string().min(1) })

/** Bản ghi chưa xoá mềm. */
const visibleUsers = () => store.users.filter((u) => !u.deletedAt)

const audit = (
  actor: User,
  target: StoredUser,
  action: 'create' | 'update' | 'delete' | 'deactivate',
  summary: string
) =>
  recordAudit({
    actor, action, entityType: 'user', entityId: target.id,
    entityLabel: `Người dùng ${target.username}`, summary,
  })

export const userHandlers = [
  // GET /user: phân trang kiểu BE `{ hits, total, page, totalPages, limit }`.
  http.get('/api/user', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:read')) return FORBIDDEN('Bạn không có quyền xem người dùng')

    const q = new URL(request.url).searchParams
    const page = Math.max(1, Number(q.get('page') ?? 1))
    const limit = Math.min(100, Math.max(1, Number(q.get('limit') ?? 20)))
    const search = q.get('search')?.trim()
    const scoped = auth.session.branchScope !== 'ALL'

    const rows = visibleUsers()
      .filter((u) => !scoped || u.branchId === auth.stored.branchId)
      .filter((u) => !q.get('roleCode') || u.roleCode === q.get('roleCode'))
      .filter((u) => !q.get('branchId') || u.branchId === q.get('branchId'))
      .filter((u) => !q.get('status') || u.status === q.get('status'))
      .filter((u) => q.get('excludeCustomer') !== 'true' || u.roleCode !== 'CUSTOMER')
      .filter(
        (u) =>
          !search ||
          [u.fullName, u.phoneNumber, u.email ?? '', u.username].some((v) => matchesText(v, search))
      )
      // Level cao trước, cùng level giữ thứ tự trong store.
      .sort((a, b) => (findRole(b.roleCode)?.level ?? 0) - (findRole(a.roleCode)?.level ?? 0))

    return HttpResponse.json({
      hits: rows.slice((page - 1) * limit, page * limit).map(toBeUser),
      total: rows.length,
      page,
      totalPages: Math.ceil(rows.length / limit),
      limit,
    })
  }),

  // Như BE (A9): nhân viên đã xoá — đặt trước /api/user/:id để "deleted" không bị hiểu là id.
  http.get('/api/user/deleted', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:delete')) return FORBIDDEN('Bạn không có quyền xem nhân viên đã xoá')
    const q = new URL(request.url).searchParams
    const page = Math.max(1, Number(q.get('page') ?? 1))
    const limit = Math.min(100, Math.max(1, Number(q.get('limit') ?? 20)))
    const search = q.get('search')?.trim()
    const scoped = auth.session.branchScope !== 'ALL'
    const rows = store.users
      .filter((u) => u.deletedAt && (!scoped || u.branchId === auth.stored.branchId))
      .filter((u) => !search || matchesText(u.fullName, search))
      .sort((a, b) => (b.deletedAt ?? '').localeCompare(a.deletedAt ?? ''))
    return HttpResponse.json({
      hits: rows.slice((page - 1) * limit, page * limit).map((u) => ({ ...toBeUser(u), updatedAt: u.deletedAt })),
      total: rows.length,
      page,
      totalPages: Math.ceil(rows.length / limit),
      limit,
    })
  }),

  http.post('/api/user/:id/restore', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:delete')) return FORBIDDEN('Bạn không có quyền khôi phục nhân viên')
    const target = store.users.find((u) => u.id === params.id)
    if (!target) return NOT_FOUND()
    if (!target.deletedAt) return beError(1701, 'Người dùng chưa bị xoá')
    const invalid = checkCanManage(auth.stored, target)
    if (invalid) return invalid
    const body = (await request.json()) as { phoneNumber?: string; email?: string }
    if (body.phoneNumber && visibleUsers().some((u) => u.phoneNumber === body.phoneNumber)) {
      return beError(1601, 'Số điện thoại đã có người khác dùng')
    }
    target.deletedAt = undefined
    target.status = 'INACTIVE'
    if (body.phoneNumber !== undefined) target.phoneNumber = body.phoneNumber
    target.email = body.email ?? null
    audit(auth.user, target, 'update', 'Khôi phục tài khoản')
    return HttpResponse.json(toBeUser(target))
  }),

  http.get('/api/user/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:read')) return FORBIDDEN('Bạn không có quyền xem người dùng')
    const target = visibleUsers().find(
      (u) => u.id === params.id && (auth.session.branchScope === 'ALL' || u.branchId === auth.stored.branchId)
    )
    return target ? HttpResponse.json(toBeUser(target)) : NOT_FOUND()
  }),

  http.post('/api/user', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:create')) return FORBIDDEN('Bạn không có quyền thêm người dùng')

    const parsed = createUserSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const { password, roleCode, branchId = null, ...info } = parsed.data

    const role = findRole(roleCode)
    if (!role) return beError(1502, 'Không tìm thấy vai trò')
    const invalid =
      checkRoleAssignable(auth.stored, role) ??
      checkBranchFit(role, branchId) ??
      (branchId ? checkBranchScope(auth.stored, branchId) : null) ??
      checkDuplicate(info)
    if (invalid) return invalid

    const user: StoredUser = {
      id: `u-${++seq}`, status: 'ACTIVE', createdAt: new Date().toISOString(),
      ...info, roleCode, branchId,
      email: info.email ?? null, address: info.address ?? null,
      dateOfBirth: info.dateOfBirth ?? null, gender: info.gender ?? null,
    }
    store.users.push(user)
    store.passwords[user.id] = password
    audit(auth.user, user, 'create', 'Tạo tài khoản')
    return HttpResponse.json(toBeUser(user), { status: 201 })
  }),

  // PATCH: thông tin, chi nhánh, status. Đổi vai trò đi đường riêng (/permission/users/:id/role).
  http.patch('/api/user/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:update')) return FORBIDDEN('Bạn không có quyền sửa người dùng')

    const target = visibleUsers().find((u) => u.id === params.id)
    if (!target) return NOT_FOUND()
    const parsed = updateUserSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const input = parsed.data

    const nextBranch = input.branchId === undefined ? target.branchId : input.branchId
    const role = findRole(target.roleCode)
    const invalid =
      checkCanManage(auth.stored, target) ??
      (role && input.branchId !== undefined ? checkBranchFit(role, nextBranch) : null) ??
      (input.branchId ? checkBranchScope(auth.stored, input.branchId) : null) ??
      checkDuplicate(input, target.id)
    if (invalid) return invalid

    Object.assign(target, { ...input, branchId: nextBranch })
    if (input.status) {
      audit(auth.user, target, input.status === 'ACTIVE' ? 'update' : 'deactivate',
        input.status === 'ACTIVE' ? 'Mở khoá' : 'Khoá tài khoản')
    } else {
      audit(auth.user, target, 'update', 'Cập nhật thông tin')
    }
    return HttpResponse.json(toBeUser(target))
  }),

  // Xoá mềm: ẩn khỏi danh sách, không đăng nhập được (isUserActive), vẫn giữ tên trên chứng từ cũ.
  http.delete('/api/user/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:delete')) return FORBIDDEN('Bạn không có quyền xoá người dùng')

    const target = visibleUsers().find((u) => u.id === params.id)
    if (!target) return NOT_FOUND()
    const invalid = checkCanManage(auth.stored, target)
    if (invalid) return invalid

    target.deletedAt = new Date().toISOString()
    audit(auth.user, target, 'delete', 'Xoá tài khoản')
    return HttpResponse.json({ success: true })
  }),

  // Như BE (L10): đặt lại mật khẩu người cấp thấp hơn, không tự đặt, không đụng SUPER_ADMIN.
  http.post('/api/user/:id/reset-password', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:update')) return FORBIDDEN('Bạn không có quyền đặt lại mật khẩu')
    const target = visibleUsers().find((u) => u.id === params.id)
    if (!target) return NOT_FOUND()
    if (target.id === auth.user.id) return beError(1605, 'Không tự đặt lại mật khẩu cho mình - dùng Đổi mật khẩu')
    const invalid = checkCanManage(auth.stored, target)
    if (invalid) return invalid
    const body = z.object({ newPassword: z.string().min(8).max(72) }).safeParse(await request.json())
    if (!body.success) return INVALID(body.error.issues)
    store.passwords[target.id] = body.data.newPassword
    audit(auth.user, target, 'update', 'Đặt lại mật khẩu')
    return HttpResponse.json({ success: true })
  }),

  http.patch('/api/permission/users/:id/role', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:role:update')) {
      return FORBIDDEN('Bạn không có quyền đổi vai trò người dùng')
    }
    const target = visibleUsers().find((u) => u.id === params.id)
    if (!target) return NOT_FOUND()
    if (target.id === auth.stored.id) return beError(1505, 'Không thể tự đổi vai trò của mình')
    const parsed = changeRoleSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)

    const role = findRole(parsed.data.roleCode)
    if (!role) return beError(1502, 'Không tìm thấy vai trò')
    const invalid =
      checkCanManage(auth.stored, target) ??
      checkRoleAssignable(auth.stored, role) ??
      checkBranchFit(role, target.branchId)
    if (invalid) return invalid

    target.roleCode = role.code
    audit(auth.user, target, 'update', `Đổi vai trò sang ${role.code}`)
    return HttpResponse.json(toBeUser(target))
  }),
]
