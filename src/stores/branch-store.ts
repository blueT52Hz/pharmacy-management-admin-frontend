import { create } from 'zustand'

interface BranchState {
  selectedBranchId: string | null
  selectBranch: (id: string) => void
  clearBranch: () => void
}

/**
 * Chi nhánh đang làm việc. Không persist — reload thì chọn lại
 * chi nhánh đầu tiên user có quyền (xem team-switcher).
 */
export const useBranchStore = create<BranchState>()((set) => ({
  selectedBranchId: null,
  selectBranch: (id) => set({ selectedBranchId: id }),
  clearBranch: () => set({ selectedBranchId: null }),
}))

/**
 * Quyết định chi nhánh nào nên đang được chọn.
 * Trả về id mới nếu cần đổi, hoặc chính id hiện tại nếu vẫn hợp lệ, hoặc
 * null khi user không có chi nhánh nào.
 *
 * Không chỉ kiểm tra null: khi đổi tài khoản trong cùng phiên, store còn giữ
 * chi nhánh của user trước — có thể ngoài quyền user mới.
 */
export function resolveSelectedBranch(
  selectedId: string | null,
  allowedIds: string[]
): string | null {
  if (allowedIds.length === 0) return null
  if (selectedId && allowedIds.includes(selectedId)) return selectedId
  return allowedIds[0]
}
