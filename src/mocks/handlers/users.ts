import { http, HttpResponse } from 'msw'
import {
  createUserSchema, updateUserSchema, userStatusSchema,
  type Session, type User,
} from '@/api/contract'
import { can, canAccessAllBranches } from '@/lib/authz'
import {
  canAssignBranches, canAssignRole, canManageUser, grantsAllBranches,
} from '@/lib/rbac-guards'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const FORBIDDEN = (message: string) => apiError(403, 'FORBIDDEN', message)
const INVALID = (issues: unknown) =>
  apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', issues)

let seq = 100

/** Người không có phạm vi chi nhánh ALL chỉ thấy user cùng ít nhất 1 chi nhánh (và chính mình). */
function visibleUsers(s: Session): User[] {
  if (s.isSuperAdmin || canAccessAllBranches(s)) return store.users
  return store.users.filter(
    (u) => u.id === s.user.id || u.branchIds.some((id) => s.user.branchIds.includes(id))
  )
}

/** Kiểm role + chi nhánh được gán. Trả Response lỗi, hoặc null nếu hợp lệ. */
function validateAssignment(
  s: Session,
  input: { roleIds: string[]; branchIds: string[] }
): Response | null {
  const roles = store.roles.filter((r) => input.roleIds.includes(r.id))
  if (roles.length !== new Set(input.roleIds).size) {
    return apiError(400, 'VALIDATION_ERROR', 'Có vai trò không tồn tại')
  }
  if (!roles.every((r) => canAssignRole(s, r))) {
    return FORBIDDEN('Bạn không thể gán vai trò có quyền vượt quá bạn')
  }
  if (input.branchIds.some((id) => !store.branches.some((b) => b.id === id))) {
    return apiError(400, 'VALIDATION_ERROR', 'Có chi nhánh không tồn tại')
  }
  if (!canAssignBranches(s, input.branchIds)) {
    return FORBIDDEN('Bạn không thể gán chi nhánh ngoài phạm vi của bạn')
  }
  if (input.branchIds.length === 0 && !grantsAllBranches(input.roleIds, store.roles)) {
    return apiError(
      400,
      'BRANCH_REQUIRED',
      'Vai trò đã chọn không có quyền mọi chi nhánh — phải chọn ít nhất 1 chi nhánh'
    )
  }
  return null
}

const usernameTaken = (username: string, exceptId?: string) =>
  store.users.some((u) => u.username === username && u.id !== exceptId)

const DUPLICATE_USERNAME = () =>
  apiError(409, 'DUPLICATE_USERNAME', 'Tên đăng nhập đã tồn tại')

const audit = (
  actor: User,
  target: User,
  action: 'create' | 'update' | 'delete' | 'deactivate',
  summary: string
) =>
  recordAudit({
    actor, action, entityType: 'user', entityId: target.id,
    entityLabel: `Người dùng ${target.username}`, summary,
  })

/** Tìm user + kiểm quyền thao tác lên user đó. */
function findManageable(s: Session, id: string): User | Response {
  const target = store.users.find((u) => u.id === id)
  if (!target) return apiError(404, 'NOT_FOUND', 'Không tìm thấy người dùng')
  if (!canManageUser(s, target, store.roles)) {
    return FORBIDDEN('Bạn không thể thao tác trên người dùng này')
  }
  return target
}

export const userHandlers = [
  // Thiếu user:read vẫn nhận [chính mình] — giữ hành vi tra tên cũ.
  http.get('/api/users', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(
      can(auth.session, 'user:read') ? visibleUsers(auth.session) : [auth.user]
    )
  }),

  http.post('/api/users', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:create')) return FORBIDDEN('Bạn không có quyền thêm người dùng')

    const parsed = createUserSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const { password, ...input } = parsed.data
    if (usernameTaken(input.username)) return DUPLICATE_USERNAME()
    const invalid = validateAssignment(auth.session, input)
    if (invalid) return invalid

    const user: User = { ...input, id: `u-${++seq}`, isActive: true }
    store.users.push(user)
    store.passwords[user.id] = password
    audit(auth.user, user, 'create', 'Tạo tài khoản')
    return HttpResponse.json(user, { status: 201 })
  }),

  http.put('/api/users/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:update')) return FORBIDDEN('Bạn không có quyền sửa người dùng')

    const target = findManageable(auth.session, String(params.id))
    if (target instanceof Response) return target

    const parsed = updateUserSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const { password, ...input } = parsed.data
    if (usernameTaken(input.username, target.id)) return DUPLICATE_USERNAME()
    const invalid = validateAssignment(auth.session, input)
    if (invalid) return invalid

    Object.assign(target, input)
    if (password) store.passwords[target.id] = password
    audit(
      auth.user, target, 'update',
      password ? 'Cập nhật thông tin và mật khẩu' : 'Cập nhật thông tin'
    )
    return HttpResponse.json(target)
  }),

  // Khoá xong, requireAuth chặn user đó ngay ở request kế tiếp (u.isActive).
  http.patch('/api/users/:id/status', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:update')) return FORBIDDEN('Bạn không có quyền khoá người dùng')

    const target = findManageable(auth.session, String(params.id))
    if (target instanceof Response) return target
    const parsed = userStatusSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)

    target.isActive = parsed.data.isActive
    audit(
      auth.user, target,
      target.isActive ? 'update' : 'deactivate',
      target.isActive ? 'Mở khoá' : 'Khoá tài khoản'
    )
    return HttpResponse.json(target)
  }),

  http.delete('/api/users/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'user:delete')) return FORBIDDEN('Bạn không có quyền xoá người dùng')

    const target = findManageable(auth.session, String(params.id))
    if (target instanceof Response) return target

    store.users = store.users.filter((u) => u.id !== target.id)
    delete store.passwords[target.id]
    audit(auth.user, target, 'delete', 'Xoá tài khoản')
    return new HttpResponse(null, { status: 204 })
  }),
]
