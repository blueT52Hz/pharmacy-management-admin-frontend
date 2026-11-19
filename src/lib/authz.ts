import type { PermissionCode, Session } from '@/api/contract'

/**
 * Hàm thuần, dùng chung cho UI và mock handler. Chỉ đọc danh sách quyền do server tính
 * (BE: SUPER_ADMIN nhận đủ mã nên không cần luật bỏ qua riêng ở đây).
 * Chưa có session (chưa đăng nhập / đang nạp) = không có quyền gì.
 */
export function can(s: Session | null | undefined, perm: PermissionCode): boolean {
  if (!s) return false
  return s.permissions.includes(perm)
}

export const canAny = (s: Session | null | undefined, perms: PermissionCode[]) =>
  perms.some((p) => can(s, p))

/**
 * Thấy giá nhập / giá vốn (BE 20/11, K8 + D5): chỉ người có `goods-receipt:create` hoặc `price-book:update`
 * (SUPER_ADMIN nhận đủ mã). Người khác nhận `null` ở các trường tiền → FE ẩn cột tiền và bộ lọc / sắp xếp theo tiền.
 */
export const canSeeCost = (s: Session | null | undefined) => canAny(s, ['goods-receipt:create', 'price-book:update'])

/** Vai trò toàn chuỗi (SUPER_ADMIN, ADMIN) thấy mọi chi nhánh — BE gọi là `branchScope: 'ALL'`. */
export const canAccessAllBranches = (s: Session | null | undefined) => s?.branchScope === 'ALL'

/**
 * Phạm vi `ALL` thì truy cập mọi chi nhánh (branchIds rỗng là bình thường).
 * Phạm vi `BRANCH` thì chỉ chi nhánh được gán — rỗng nghĩa là không ở đâu cả.
 */
export function canAccessBranch(s: Session, branchId: string): boolean {
  return canAccessAllBranches(s) || s.user.branchIds.includes(branchId)
}

export function visibleBranchIds(s: Session, allBranchIds: string[]): string[] {
  if (canAccessAllBranches(s)) return [...allBranchIds]
  return allBranchIds.filter((id) => s.user.branchIds.includes(id))
}
