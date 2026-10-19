import type { InternalUse, Session } from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'

/**
 * Người LẬP phiếu (`create`) và người CHỐT trừ kho (`complete`) là hai quyền riêng — như Kiểm kho.
 * Handler (403) và UI (ẩn nút) cùng đọc file này.
 */

/** Tạo / sửa / hủy phiếu tạm; quản lý danh mục loại xuất. */
export const canCreateInternalUse = (s: Session, d: Pick<InternalUse, 'branchId'>) =>
  can(s, 'stock-adjustment:create') && canAccessBranch(s, d.branchId)

/** Hoàn thành (trừ tồn) và hủy phiếu đã hoàn thành (hoàn tồn). */
export const canCompleteInternalUse = (s: Session, d: Pick<InternalUse, 'branchId'>) =>
  can(s, 'stock-adjustment:confirm') && canAccessBranch(s, d.branchId)
