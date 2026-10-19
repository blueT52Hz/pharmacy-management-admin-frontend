import type { PermissionCode } from '@/api/contract'
import { can, canAccessAllBranches } from '@/lib/authz'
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
