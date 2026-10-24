import type { Disposal, Session } from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'

/**
 * Người LẬP phiếu (`create`) và người CHỐT trừ kho (`complete`) là hai quyền riêng — như Xuất dùng nội bộ.
 * Handler (403) và UI (ẩn nút) cùng đọc file này.
 */

/** Tạo / sửa / hủy phiếu tạm. */
export const canCreateDisposal = (s: Session, d: Pick<Disposal, 'branchId'>) =>
  can(s, 'stock-adjustment:create') && canAccessBranch(s, d.branchId)

/** Hoàn thành (trừ tồn) và hủy phiếu đã hoàn thành (hoàn tồn). */
export const canCompleteDisposal = (s: Session, d: Pick<Disposal, 'branchId'>) =>
  can(s, 'stock-adjustment:confirm') && canAccessBranch(s, d.branchId)
