import type { Session } from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'

/** Handler (403) và UI (ẩn nút) cùng đọc file này. */
export const canViewPurchaseReturn = (s: Session) => can(s, 'stock-adjustment:read')

/** Tạo / sửa / hoàn thành / huỷ phiếu trả hàng nhập ở chi nhánh. */
export const canWritePurchaseReturn = (s: Session, d: { branchId: string }) =>
  can(s, 'stock-adjustment:create') && canAccessBranch(s, d.branchId)
