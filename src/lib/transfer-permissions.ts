import type { Session, StockTransfer } from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'

/**
 * Quyền theo TỪNG chuyển tiếp — approve (bên gửi) và receive (bên nhận)
 * thuộc hai chi nhánh khác nhau. Handler (403) và UI (ẩn menu) cùng đọc file này.
 * Người có `branch:access_all` (OWNER) qua được kiểm tra chi nhánh, giống logic owner cũ.
 */

/** Tạo/sửa nháp: phải có quyền với chi nhánh gửi. */
export const canDraft = (s: Session, t: Pick<StockTransfer, 'fromBranchId'>) =>
  can(s, 'stock_transfer:draft') && canAccessBranch(s, t.fromBranchId)

export const canSubmit = (s: Session, t: Pick<StockTransfer, 'fromBranchId'>) =>
  can(s, 'stock_transfer:submit') && canAccessBranch(s, t.fromBranchId)

/** approve / reject / cancel. */
export const canApproveLike = (s: Session, t: Pick<StockTransfer, 'fromBranchId'>) =>
  can(s, 'stock_transfer:approve') && canAccessBranch(s, t.fromBranchId)

export const canReceive = (s: Session, t: Pick<StockTransfer, 'toBranchId'>) =>
  can(s, 'stock_transfer:receive') && canAccessBranch(s, t.toBranchId)
