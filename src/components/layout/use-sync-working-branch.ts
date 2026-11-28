import { useEffect } from 'react'
import { useWorkingBranches } from '@/api/hooks/use-branches'
import { useAuthStore } from '@/stores/auth-store'
import { isChainViewActive, resolveSelectedBranch, useBranchStore } from '@/stores/branch-store'

/**
 * Tự chọn chi nhánh đầu tiên khi chưa chọn, hoặc khi chi nhánh đang chọn không còn nằm trong danh sách
 * (đổi tài khoản trong cùng phiên, chi nhánh vừa bị ngừng/xoá). Vai trò thiếu `branch:read` (GET /branch
 * 403) vẫn làm việc ở chi nhánh trong phiên. Hết chi nhánh hợp lệ thì bỏ chọn, đừng giữ id đã ngừng.
 *
 * Gọi ở `AuthenticatedLayout` (luôn render) — KHÔNG đặt trong sidebar: trên điện thoại sidebar nằm trong ngăn kéo,
 * chỉ render khi mở, nên lần đầu đăng nhập không có chi nhánh nào được chọn và mọi bảng theo chi nhánh treo ở
 * khung chờ.
 *
 * Đồng thời dọn cờ Toàn chuỗi không còn hiệu lực (đổi sang tài khoản khác / vai trò phạm vi chi nhánh) để lần sau
 * đăng nhập lại bằng tài khoản toàn chuỗi không tự rơi vào Toàn chuỗi của người trước.
 */
export function useSyncWorkingBranch() {
  const { data, isError, branches } = useWorkingBranches()
  const session = useAuthStore((s) => s.auth.session)
  // Chi nhánh của người gọi phạm vi BRANCH — có sẵn trong phiên, không phụ thuộc `branch:read`.
  const ownBranchId = session?.branchScope === 'BRANCH' ? session.user.branchIds[0] : undefined
  const settled = data !== undefined || isError
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  const selectBranch = useBranchStore((s) => s.selectBranch)
  const clearBranch = useBranchStore((s) => s.clearBranch)

  useEffect(() => {
    if (!settled) return
    const allowedIds = branches.length > 0 ? branches.map((b) => b.id) : ownBranchId ? [ownBranchId] : []
    const next = resolveSelectedBranch(selectedBranchId, allowedIds)
    if (next === selectedBranchId) return
    if (next) selectBranch(next)
    else clearBranch()
  }, [settled, branches, ownBranchId, selectedBranchId, selectBranch, clearBranch])

  const viewAll = useBranchStore((s) => s.viewAll)
  const viewAllUserId = useBranchStore((s) => s.viewAllUserId)
  const exitChainView = useBranchStore((s) => s.exitChainView)
  useEffect(() => {
    if (!session || !viewAll) return
    if (!isChainViewActive({ viewAll, viewAllUserId }, session)) exitChainView()
  }, [session, viewAll, viewAllUserId, exitChainView])
}
