import type { Session } from '@/api/contract'
import { isMockSettingsUrl } from '@/features/settings/components/settings-storage-status'
import { can, canAccessAllBranches } from '@/lib/authz'
import type { NavItem, NavSubItem } from './types'

type Filterable = Pick<NavSubItem, 'permission' | 'operational' | 'chainWideOnly' | 'comingSoon'> & {
  url?: NavSubItem['url']
}

function isVisible(item: Filterable, session: Session | null) {
  // Mục chưa xây dựng ("Sắp có") không hiện ở menu; giữ khai báo trong sidebar-data để bật lại khi tính năng xong.
  if (item.comingSoon) return false
  // Màn Cài đặt chạy dữ liệu giả (chưa lưu vào DB) cũng ẩn.
  if (item.url && isMockSettingsUrl(String(item.url))) return false
  if (item.operational && session?.isSuperAdmin) return false
  if (item.chainWideOnly && !canAccessAllBranches(session)) return false
  return !item.permission || can(session, item.permission)
}

/**
 * Giữ mục menu mà session hiện tại được thấy. Chặn ở handler/route là bắt buộc
 * nhưng chưa đủ: để mục menu dẫn tới trang 403 là trải nghiệm tệ.
 * Chưa có session thì ẩn mục có giới hạn. Superadmin không thấy mục nghiệp vụ. Mục "Sắp có" luôn bị ẩn.
 * Mục xổ xuống được lọc cả mục con; hết mục con thì ẩn luôn mục cha.
 */
export function filterNavItemsByPermission(
  items: NavItem[],
  session: Session | null
): NavItem[] {
  return items.flatMap((item): NavItem[] => {
    if (!isVisible(item, session)) return []
    if (!item.items) return [item]
    const subItems = item.items.filter((sub) => isVisible(sub, session))
    return subItems.length ? [{ ...item, items: subItems }] : []
  })
}
