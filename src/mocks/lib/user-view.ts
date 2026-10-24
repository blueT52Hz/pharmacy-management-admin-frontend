import type { PermissionCode, User } from '@/api/contract'
import { branchScopeOfRole } from '@/lib/branch-scope'
import type { StoredRole } from '@/mocks/seed/roles'
import type { StoredUser } from '@/mocks/seed/users'
import { store } from '@/mocks/store'

/** Đăng nhập / làm việc được: ACTIVE và chưa xoá mềm. */
export const isUserActive = (u: StoredUser) => u.status === 'ACTIVE' && !u.deletedAt

/** Bỏ qua vai trò đã xoá mềm — như BE, user của nó (đều đã xoá) không có quyền nào. */
export const findRole = (code: string): StoredRole | undefined =>
  store.roles.find((r) => r.code === code && !r.deletedAt)

/** Level vai trò của user; vai trò không còn tồn tại thì 0. */
export const levelOfUser = (u: StoredUser) => findRole(u.roleCode)?.level ?? 0

/** Quyền hiệu lực = quyền của vai trò (mỗi user đúng 1 vai trò), tính lúc request. */
export const permissionsOfUser = (u: StoredUser): PermissionCode[] =>
  findRole(u.roleCode)?.permissions ?? []

/** User dạng FE (`User` của contract) — dùng làm `auth.user` cho các handler khác (audit, createdBy…). */
export function toUserView(u: StoredUser): User {
  const role = findRole(u.roleCode)
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    phoneNumber: u.phoneNumber,
    email: u.email,
    address: u.address,
    dateOfBirth: u.dateOfBirth,
    gender: u.gender,
    status: u.status,
    roleCode: u.roleCode,
    roleName: role?.name ?? u.roleCode,
    roleLevel: role?.level ?? 0,
    branchId: u.branchId,
    branchName: store.branches.find((b) => b.id === u.branchId)?.name ?? null,
    createdAt: u.createdAt,
  }
}

/** Hình dạng BeUser của BE (`GET/POST/PATCH /user`): role + branch lồng, username ở `auth`. */
export function toBeUser(u: StoredUser) {
  const role = findRole(u.roleCode)
  const branch = store.branches.find((b) => b.id === u.branchId)
  return {
    id: u.id,
    fullName: u.fullName,
    phoneNumber: u.phoneNumber,
    email: u.email,
    address: u.address,
    dateOfBirth: u.dateOfBirth,
    gender: u.gender,
    status: u.status,
    createdAt: u.createdAt,
    roleId: role?.id ?? '',
    branchId: u.branchId,
    role: { id: role?.id ?? '', code: u.roleCode, name: role?.name ?? u.roleCode, level: role?.level ?? 0 },
    branch: branch ? { id: branch.id, name: branch.name } : null,
    auth: { username: u.username },
  }
}

/** User làm được ở chi nhánh: đúng chi nhánh của user, hoặc user có vai trò phạm vi ALL (không gắn chi nhánh). */
export const worksAtBranch = (u: StoredUser, branchId: string | null) =>
  !branchId || u.branchId === branchId || (u.branchId === null && branchScopeOfRole(u.roleCode) === 'ALL')
