import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Session } from '@/api/contract'
import { useAuthStore } from '@/stores/auth-store'

interface BranchState {
  selectedBranchId: string | null
  /**
   * Chế độ xem "Toàn chuỗi" (chỉ vai trò toàn chuỗi). TÁCH khỏi chi nhánh làm việc: `selectedBranchId` vẫn luôn là
   * một chi nhánh cụ thể (không bao giờ null vì toàn chuỗi) — màn cũ đọc `selectedBranchId` không đổi hành vi ngầm;
   * màn hỗ trợ toàn chuỗi đọc phạm vi qua `useBranchViewScope`, màn còn lại bị `ChainViewGate` chặn.
   */
  viewAll: boolean
  /** Tài khoản đã bật `viewAll` — đổi tài khoản trong cùng trình duyệt thì cờ cũ không có hiệu lực. */
  viewAllUserId: string | null
  selectBranch: (id: string) => void
  clearBranch: () => void
  /** Bật Toàn chuỗi cho tài khoản `userId` (không đổi chi nhánh làm việc). */
  enterChainView: (userId: string) => void
  /** Tắt Toàn chuỗi (giữ nguyên chi nhánh làm việc). */
  exitChainView: () => void
}

/**
 * Chi nhánh đang làm việc. Nhớ qua F5: không nhớ thì tải lại trang (hay gặp nhất ở màn bán hàng) lặng lẽ nhảy về
 * chi nhánh đầu danh sách — người dùng tưởng vẫn bán ở chi nhánh cũ. Id đã nhớ vẫn qua `resolveSelectedBranch`
 * (đổi tài khoản, chi nhánh vừa ngừng → chọn lại). `viewAll` cũng nhớ qua F5 nhưng chỉ có hiệu lực qua
 * `isChainViewActive` (đúng tài khoản + phạm vi ALL).
 */
export const useBranchStore = create<BranchState>()(
  persist(
    (set) => ({
      selectedBranchId: null,
      viewAll: false,
      viewAllUserId: null,
      selectBranch: (id) => set({ selectedBranchId: id }),
      clearBranch: () => set({ selectedBranchId: null }),
      enterChainView: (userId) => set({ viewAll: true, viewAllUserId: userId }),
      exitChainView: () => set({ viewAll: false, viewAllUserId: null }),
    }),
    {
      name: 'selected-branch',
      partialize: (s) => ({ selectedBranchId: s.selectedBranchId, viewAll: s.viewAll, viewAllUserId: s.viewAllUserId }),
    }
  )
)

/** Vai trò được dùng chế độ Toàn chuỗi (phạm vi ALL — ADMIN/SUPER_ADMIN). */
export const canUseChainView = (session: Session | null | undefined) => session?.branchScope === 'ALL'

/**
 * Toàn chuỗi CÓ HIỆU LỰC: cờ bật + đúng tài khoản đã bật + tài khoản có phạm vi ALL. Cờ cũ của tài khoản khác /
 * vai trò đã bị hạ xuống phạm vi chi nhánh → false ngay (không chờ effect dọn cờ).
 */
export function isChainViewActive(
  s: Pick<BranchState, 'viewAll' | 'viewAllUserId'>,
  session: Session | null | undefined
): boolean {
  return s.viewAll && canUseChainView(session) && s.viewAllUserId === session?.user.id
}

/** Hook: đang ở Toàn chuỗi (đã kiểm tài khoản + phạm vi). */
export function useChainViewActive(): boolean {
  const viewAll = useBranchStore((s) => s.viewAll)
  const viewAllUserId = useBranchStore((s) => s.viewAllUserId)
  const session = useAuthStore((s) => s.auth.session)
  return isChainViewActive({ viewAll, viewAllUserId }, session)
}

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
