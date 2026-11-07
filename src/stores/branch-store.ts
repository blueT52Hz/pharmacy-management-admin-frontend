import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface BranchState {
  selectedBranchId: string | null
  selectBranch: (id: string) => void
  clearBranch: () => void
}

/**
 * Chi nhánh đang làm việc. Nhớ qua F5: không nhớ thì tải lại trang (hay gặp nhất ở màn bán hàng) lặng lẽ nhảy về
 * chi nhánh đầu danh sách — người dùng tưởng vẫn bán ở chi nhánh cũ. Id đã nhớ vẫn qua `resolveSelectedBranch`
 * (đổi tài khoản, chi nhánh vừa ngừng → chọn lại).
 */
export const useBranchStore = create<BranchState>()(
  persist(
    (set) => ({
      selectedBranchId: null,
      selectBranch: (id) => set({ selectedBranchId: id }),
      clearBranch: () => set({ selectedBranchId: null }),
    }),
    { name: 'selected-branch', partialize: (s) => ({ selectedBranchId: s.selectedBranchId }) }
  )
)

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
