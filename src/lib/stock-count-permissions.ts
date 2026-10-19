import type { Session, StockCount } from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'

/**
 * Kiểm soát nội bộ: người ĐẾM (`count`) và người CHỐT (`complete`) là hai quyền riêng —
 * người đếm không tự chốt số của mình. Handler (403) và UI (ẩn nút) cùng đọc file này.
 */

/** Tạo / bắt đầu / nhập số đếm / huỷ. */
export const canCount = (s: Session, c: Pick<StockCount, 'branchId'>) =>
  can(s, 'stock-adjustment:create') && canAccessBranch(s, c.branchId)

/** Hoàn tất (sinh bút toán điều chỉnh). */
export const canCompleteCount = (s: Session, c: Pick<StockCount, 'branchId'>) =>
  can(s, 'stock-adjustment:confirm') && canAccessBranch(s, c.branchId)
