import type { PermissionCode } from '@/api/contract'
import { can, canAccessAllBranches, canSeeCost } from '@/lib/authz'
import { useAuthStore } from '@/stores/auth-store'

export const useSession = () => useAuthStore((s) => s.auth.session)

/** Ẩn/disable UI theo quyền. Handler vẫn là lớp chặn thật (403). */
export function useCan(perm: PermissionCode): boolean {
  return useAuthStore((s) => can(s.auth.session, perm))
}

/** Phạm vi chi nhánh ALL (thay cho quyền `branch:access_all` cũ). */
export function useCanAccessAllBranches(): boolean {
  return useAuthStore((s) => canAccessAllBranches(s.auth.session))
}

/** Thấy giá nhập / giá vốn (xem `canSeeCost`). Thiếu quyền: BE trả `null`, ẩn cột và bộ lọc theo tiền. */
export function useCanSeeCost(): boolean {
  return useAuthStore((s) => canSeeCost(s.auth.session))
}
