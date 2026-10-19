import type { Session } from '@/api/contract'
import { branchScopeOfRole } from '@/lib/branch-scope'
import { DEMO_PASSWORD, type StoredUser } from '@/mocks/seed/users'
import { store } from '@/mocks/store'
import { findRole, permissionsOfUser } from './user-view'

/** Mã vai trò BE của user. Giống BE, mỗi user có đúng 1 vai trò. */
export const roleCodeOf = (user: StoredUser): string => user.roleCode

/**
 * Tính session TẠI THỜI ĐIỂM request từ store: sửa quyền role là có hiệu lực ngay
 * với request kế tiếp của mọi user đang giữ role đó.
 * `Session.user` giữ dạng mảng `roleIds`/`branchIds` (như `be-session-adapter` dựng từ BE);
 * `roles[0].name` là MÃ vai trò.
 */
export function buildSession(user: StoredUser): Session {
  const role = findRole(user.roleCode)
  return {
    user: {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email ?? '',
      roleIds: role ? [role.id] : [],
      branchIds: user.branchId ? [user.branchId] : [],
      isActive: user.status === 'ACTIVE',
    },
    roles: role ? [{ id: role.id, name: role.code }] : [],
    permissions: permissionsOfUser(user),
    isSuperAdmin: user.roleCode === 'SUPER_ADMIN',
    branchScope: branchScopeOfRole(user.roleCode),
  }
}

/** Hình dạng `GET /auth/me` của BE (bản ghi User) — kèm `username` mà BE không có. */
export const toBeMe = (user: StoredUser) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  phoneNumber: user.phoneNumber,
  status: user.status,
  roleId: findRole(user.roleCode)?.id ?? '',
  branchId: user.branchId,
  username: user.username,
})

/** Hình dạng `GET /permission/me` của BE. */
export function toBePermissionMe(user: StoredUser) {
  const s = buildSession(user)
  return {
    role: user.roleCode,
    isSuperAdmin: s.isSuperAdmin,
    permissions: s.permissions,
    branchId: user.branchId,
    branchScope: s.branchScope,
  }
}

export const passwordOf = (userId: string) => store.passwords[userId] ?? DEMO_PASSWORD
