import type { PermissionCode, Role, Session, User } from '@/api/contract'
import { canAccessAllBranches, canAccessBranch } from './authz'

/**
 * Luật chống leo thang quyền — UI dùng để ẩn/disable, BE (và mock) vẫn là nơi quyết định cuối.
 * Nguyên tắc khớp BE: chỉ thao tác được trên người / vai trò có level THẤP HƠN mình,
 * không tự thao tác lên chính mình, chỉ trao được quyền mình đang có.
 */
const SUPER_ADMIN_LEVEL = 100
/** Level CUSTOMER ở BE: vai trò tự tạo phải cao hơn mức này. */
export const CUSTOMER_ROLE_LEVEL = 20

const isSubsetOf = (perms: readonly PermissionCode[], s: Session) =>
  s.isSuperAdmin || perms.every((p) => s.permissions.includes(p))

/** Tạo/sửa role: không được đưa vào role quyền mà mình không có. */
export const canGrantPermissions = (s: Session, perms: readonly PermissionCode[]) =>
  isSubsetOf(perms, s)

/**
 * Level của người đang đăng nhập. `session.roles[0].name` là MÃ vai trò (adapter lấy từ
 * `/permission/me.role`) nên tra được trong danh sách vai trò. SUPER_ADMIN luôn 100;
 * chưa tải xong `roles` thì trả 0 (mọi nút thao tác tạm khoá).
 */
export function myRoleLevel(s: Session, roles: Pick<Role, 'code' | 'level'>[]): number {
  if (s.isSuperAdmin) return SUPER_ADMIN_LEVEL
  const code = s.roles[0]?.name
  return roles.find((r) => r.code === code)?.level ?? 0
}

/**
 * Có được gán vai trò này cho người khác không. SUPER_ADMIN và CUSTOMER không bao giờ gán qua màn
 * Người dùng; SUPER_ADMIN (người thao tác) gán được mọi vai trò còn lại; người khác cần level thấp hơn mình.
 */
export function canAssignRole(role: Pick<Role, 'code' | 'level'>, myLevel: number, isSuperAdmin: boolean): boolean {
  if (role.code === 'SUPER_ADMIN' || role.code === 'CUSTOMER') return false
  return isSuperAdmin || role.level < myLevel
}

/**
 * Sửa / khoá / xoá / đổi vai trò user khác. Không ai tự thao tác lên chính mình.
 * Người không phải SUPER_ADMIN: mục tiêu phải level thấp hơn mình và nằm trong phạm vi chi nhánh của mình
 * (vai trò phạm vi ALL thì mọi chi nhánh).
 */
export function canManageUser(s: Session, target: User, myLevel: number): boolean {
  if (target.id === s.user.id) return false
  if (s.isSuperAdmin) return true
  if (target.roleLevel >= myLevel) return false
  if (canAccessAllBranches(s)) return true
  return target.branchId !== null && canAccessBranch(s, target.branchId)
}
