import type { Session, User } from '@/api/contract'
import { branchScopeOfRole } from '@/lib/branch-scope'
import { effectivePermissions } from '@/lib/rbac-guards'
import { DEMO_PASSWORD } from '@/mocks/seed/users'
import { store } from '@/mocks/store'

/** Mã vai trò BE của user (mock: `role.name`). Giống BE, mỗi user có đúng 1 vai trò. */
export function roleCodeOf(user: User): string {
  return store.roles.find((r) => user.roleIds.includes(r.id))?.name ?? ''
}

/**
 * Tính session TẠI THỜI ĐIỂM request từ store: sửa role là có hiệu lực ngay
 * với request kế tiếp của mọi user đang giữ role đó.
 */
export function buildSession(user: User): Session {
  const roles = store.roles.filter((r) => user.roleIds.includes(r.id))
  const roleCode = roleCodeOf(user)
  return {
    user,
    roles: roles.map((r) => ({ id: r.id, name: r.name })),
    permissions: effectivePermissions(user.roleIds, store.roles),
    isSuperAdmin: roleCode === 'SUPER_ADMIN',
    branchScope: branchScopeOfRole(roleCode),
  }
}

/** Hình dạng `GET /auth/me` của BE (bản ghi User) — kèm `username` mà BE không có. */
export const toBeMe = (user: User) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  phoneNumber: null,
  status: user.isActive ? 'ACTIVE' : 'INACTIVE',
  roleId: user.roleIds[0] ?? '',
  branchId: user.branchIds[0] ?? null,
  username: user.username,
})

/** Hình dạng `GET /permission/me` của BE. */
export function toBePermissionMe(user: User) {
  const s = buildSession(user)
  return {
    role: roleCodeOf(user),
    isSuperAdmin: s.isSuperAdmin,
    permissions: s.permissions,
    branchId: user.branchIds[0] ?? null,
    branchScope: s.branchScope,
  }
}

export const passwordOf = (userId: string) => store.passwords[userId] ?? DEMO_PASSWORD
