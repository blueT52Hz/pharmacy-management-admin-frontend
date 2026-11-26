import { useBranchStore, useChainViewActive } from '@/stores/branch-store'

export interface BranchViewScope {
  /** Chi nhánh đang xem; `null` khi `ready` = TOÀN CHUỖI. */
  branchId: string | null
  /** false = chưa xác định phạm vi (chưa chọn xong chi nhánh) → màn chưa gọi API. */
  ready: boolean
}

/**
 * Phạm vi chi nhánh của các màn XEM hỗ trợ Toàn chuỗi (khai báo ở `config/chain-view-routes.ts`). Màn chỉ đọc phạm vi
 * qua hook này:
 * - Toàn chuỗi có hiệu lực (`useChainViewActive`) → `{ branchId: null, ready: true }`: không gửi branchId, BE trả
 *   toàn chuỗi (ADMIN).
 * - Ngược lại → chi nhánh làm việc. `selectedBranchId` null nghĩa là CHƯA chọn chi nhánh (đang tải / không có chi
 *   nhánh), không phải toàn chuỗi → `ready: false` để không ngầm gửi yêu cầu toàn chuỗi.
 */
export function useBranchViewScope(): BranchViewScope {
  const selected = useBranchStore((s) => s.selectedBranchId)
  const chain = useChainViewActive()
  if (chain) return { branchId: null, ready: true }
  return { branchId: selected, ready: selected !== null }
}
