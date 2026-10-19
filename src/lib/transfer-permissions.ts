import type { Session, StockTransfer } from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'

/**
 * Quyền theo TỪNG chuyển tiếp — approve (bên gửi) và receive (bên nhận)
 * thuộc hai chi nhánh khác nhau. Handler (403) và UI (ẩn menu) cùng đọc file này.
 * Người có phạm vi chi nhánh ALL (vd. ADMIN) qua được kiểm tra chi nhánh.
 */

/** Tạo/sửa nháp: phải có quyền với chi nhánh gửi. */
export const canDraft = (s: Session, t: Pick<StockTransfer, 'fromBranchId'>) =>
  can(s, 'transfer:create') && canAccessBranch(s, t.fromBranchId)

export const canSubmit = (s: Session, t: Pick<StockTransfer, 'fromBranchId'>) =>
  can(s, 'transfer:create') && canAccessBranch(s, t.fromBranchId)

/** approve / reject / cancel. */
export const canApproveLike = (s: Session, t: Pick<StockTransfer, 'fromBranchId'>) =>
  can(s, 'transfer:ship') && canAccessBranch(s, t.fromBranchId)

export const canReceive = (s: Session, t: Pick<StockTransfer, 'toBranchId'>) =>
  can(s, 'transfer:receive') && canAccessBranch(s, t.toBranchId)
