import type { Session } from '@/api/contract'
import { can } from '@/lib/authz'
import type { NavItem } from './types'

/**
 * Giữ mục menu mà session hiện tại được thấy. Chặn ở handler/route là bắt buộc
 * nhưng chưa đủ: để mục menu dẫn tới trang 403 là trải nghiệm tệ.
 * Chưa có session thì ẩn mục có giới hạn. Superadmin không thấy mục nghiệp vụ.
 */
export function filterNavItemsByPermission(
  items: NavItem[],
  session: Session | null
): NavItem[] {
  return items.filter((item) => {
    if (item.operational && session?.isSuperAdmin) return false
    return !item.permission || can(session, item.permission)
  })
}
