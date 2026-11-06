import type { Role } from '@/api/contract'
import { useRoles } from '@/api/hooks/use-roles'
import { useCan, useSession } from '@/hooks/use-can'
import { myRoleLevel } from '@/lib/rbac-guards'

/**
 * Lý do KHÔNG sửa được quyền của vai trò (null = sửa được). Không sửa được vẫn mở xem được — ai vào màn này đều
 * đã có `permission:read`. Khớp BE: SUPER_ADMIN không ai sửa; còn lại cần `permission:update` và level vai trò
 * thấp hơn mình (`assertOutranks`).
 */
export function useRoleEditBlock(role: Role): string | null {
  const session = useSession()
  const { data: roles = [] } = useRoles()
  const canUpdate = useCan('permission:update')
  if (role.code === 'SUPER_ADMIN') return 'SUPER_ADMIN luôn có toàn quyền và không thể chỉnh sửa'
  if (!canUpdate) return 'Bạn không có quyền sửa vai trò'
  const withinReach = !!session && (session.isSuperAdmin || role.level < myRoleLevel(session, roles))
  return withinReach ? null : 'Vai trò có level không thấp hơn bạn'
}
