import type { PermissionCode, Role, Session, User } from '@/api/contract'
import { canAccessAllBranches, canAccessBranch } from './authz'
import { branchScopeOfRole } from './branch-scope'

/**
 * Luật chống leo thang quyền — UI dùng để ẩn/disable, handler dùng để trả 403.
 * Nguyên tắc: người không phải superadmin chỉ trao được những gì mình đang có.
 */
export type RoleLike = Pick<Role, 'id' | 'permissions' | 'isSystem'>

/** Quyền hiệu lực = hợp quyền của mọi role được gán. */
export function effectivePermissions(roleIds: string[], roles: RoleLike[]): PermissionCode[] {
  const set = new Set<PermissionCode>()
  for (const r of roles) {
    if (roleIds.includes(r.id)) r.permissions.forEach((p) => set.add(p))
  }
  return [...set]
}

const isSubsetOf = (perms: readonly PermissionCode[], s: Session) =>
  s.isSuperAdmin || perms.every((p) => s.permissions.includes(p))

/** Tạo/sửa role: không được đưa vào role quyền mà mình không có. */
export const canGrantPermissions = (s: Session, perms: readonly PermissionCode[]) =>
  isSubsetOf(perms, s)

/** Gán (hoặc sửa/xoá) một role: role hệ thống chỉ superadmin đụng được. */
export function canAssignRole(s: Session, role: RoleLike): boolean {
  if (s.isSuperAdmin) return true
  return !role.isSystem && isSubsetOf(role.permissions, s)
}

/** Superadmin không có quyền nghiệp vụ ở chi nhánh nào nhưng vẫn gán được mọi chi nhánh. */
export const canAssignBranches = (s: Session, branchIds: string[]) =>
  s.isSuperAdmin || branchIds.every((id) => canAccessBranch(s, id))

/**
 * Sửa / khoá / xoá user khác. Không ai tự thao tác lên chính mình ở đây
 * (tránh tự khoá, tự hạ quyền). User mục tiêu phải "thấp hơn hoặc bằng" mình:
 * mọi role của họ mình đều gán được, mọi chi nhánh của họ mình đều có quyền.
 */
export function canManageUser(
  s: Session,
  target: Pick<User, 'id' | 'roleIds' | 'branchIds'>,
  roles: RoleLike[]
): boolean {
  if (target.id === s.user.id) return false
  if (s.isSuperAdmin) return true
  // branchIds rỗng = "mọi chi nhánh" (hoặc không ở đâu): chỉ vai trò toàn chuỗi (branchScope ALL)
  // mới được đụng tới. Nếu không, `every` trên mảng rỗng luôn true → lọt quyền.
  if (target.branchIds.length === 0 && !canAccessAllBranches(s)) return false
  const targetRoles = roles.filter((r) => target.roleIds.includes(r.id))
  return targetRoles.every((r) => canAssignRole(s, r)) && canAssignBranches(s, target.branchIds)
}

/** Các role đã chọn có phải vai trò toàn chuỗi không → quyết định có bắt buộc chọn chi nhánh. */
export const grantsAllBranches = (roleIds: string[], roles: Pick<Role, 'id' | 'name'>[]) =>
  roles.some((r) => roleIds.includes(r.id) && branchScopeOfRole(r.name) === 'ALL')
