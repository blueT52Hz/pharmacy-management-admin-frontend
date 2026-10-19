import { PERMISSION_CODES, type PermissionCode } from '@/api/contract'
import { useSession } from '@/hooks/use-can'

/** Quyền người thao tác không có (SUPER_ADMIN: không khoá gì) → disable trong picker, chống leo thang. */
export function useDisabledPermissionCodes(): Set<PermissionCode> {
  const session = useSession()
  return new Set(
    session?.isSuperAdmin ? [] : PERMISSION_CODES.filter((c) => !session?.permissions.includes(c))
  )
}
