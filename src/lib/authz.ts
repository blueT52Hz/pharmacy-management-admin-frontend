import type { PermissionCode, Session } from '@/api/contract'

/**
 * Hàm thuần, dùng chung cho UI và mock handler. Chỉ đọc danh sách quyền:
 * superadmin KHÔNG được bỏ qua — họ chỉ quản trị người dùng/vai trò, không
 * động vào nghiệp vụ. Đặc quyền của superadmin nằm ở rbac-guards (gán bất kỳ).
 * Chưa có session (chưa đăng nhập / đang nạp) = không có quyền gì.
 */
export function can(s: Session | null | undefined, perm: PermissionCode): boolean {
  if (!s) return false
  return s.permissions.includes(perm)
}

export const canAny = (s: Session | null | undefined, perms: PermissionCode[]) =>
  perms.some((p) => can(s, p))

/**
 * Có `branch:access_all` thì truy cập mọi chi nhánh (branchIds rỗng là bình thường).
 * Không có thì chỉ các chi nhánh được gán — rỗng nghĩa là không ở đâu cả.
 */
export function canAccessBranch(s: Session, branchId: string): boolean {
  return can(s, 'branch:access_all') || s.user.branchIds.includes(branchId)
}

export function visibleBranchIds(s: Session, allBranchIds: string[]): string[] {
  if (can(s, 'branch:access_all')) return [...allBranchIds]
  return allBranchIds.filter((id) => s.user.branchIds.includes(id))
}
