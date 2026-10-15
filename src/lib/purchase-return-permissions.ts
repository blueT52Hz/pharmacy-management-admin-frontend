import type { Session } from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'

/** Handler (403) và UI (ẩn nút) cùng đọc file này. */
export const canViewPurchaseReturn = (s: Session) => can(s, 'purchase_return:view')

/** Tạo / sửa / hoàn thành / hủy phiếu trả hàng nhập ở chi nhánh. */
export const canWritePurchaseReturn = (s: Session, d: { branchId: string }) =>
  can(s, 'purchase_return:write') && canAccessBranch(s, d.branchId)
