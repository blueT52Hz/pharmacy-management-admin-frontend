import type { PermissionCode } from '@/api/contract'
import { can } from '@/lib/authz'
import { useAuthStore } from '@/stores/auth-store'

export const useSession = () => useAuthStore((s) => s.auth.session)

/** Ẩn/disable UI theo quyền. Handler vẫn là lớp chặn thật (403). */
export function useCan(perm: PermissionCode): boolean {
  return useAuthStore((s) => can(s.auth.session, perm))
}
