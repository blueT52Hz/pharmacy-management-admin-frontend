import { type LinkProps } from '@tanstack/react-router'
import type { PermissionCode } from '@/api/contract'

type User = {
  name: string
  email: string
  avatar: string
}

type Team = {
  name: string
  logo: React.ElementType
  plan: string
}

type BaseNavItem = {
  /** Cần quyền này mới thấy mục. Bỏ trống = ai đăng nhập cũng thấy. */
  permission?: PermissionCode
  /** Chỉ vai trò toàn chuỗi (ADMIN, SUPER_ADMIN: branchScope ALL) thấy mục. */
  chainWideOnly?: boolean
  /** Màn hình nghiệp vụ không gắn quyền cụ thể: ẩn với superadmin (chỉ quản trị). */
  operational?: boolean
  title: string
  badge?: string
  /** Badge số động lấy từ API (xem `useNavBadge`). */
  badgeKey?: 'drug-conflicts'
  /** Mục chưa xây dựng (trỏ tới trang giữ chỗ) — hiện mờ kèm icon "Sắp có". */
  comingSoon?: boolean
  icon?: React.ElementType
}

type NavLink = BaseNavItem & {
  url: LinkProps['to'] | (string & {})
  items?: never
}

type NavSubItem = BaseNavItem & {
  url: LinkProps['to'] | (string & {})
  /** Nhãn nhóm con (vd "Kho hàng") — các mục liền kề cùng group hiện dưới một nhãn. */
  group?: string
}

type NavCollapsible = BaseNavItem & {
  items: NavSubItem[]
  url?: never
}

type NavItem = NavCollapsible | NavLink

type NavGroup = {
  title: string
  items: NavItem[]
}

type SidebarData = {
  user: User
  teams: Team[]
  navGroups: NavGroup[]
}

export type {
  SidebarData,
  NavGroup,
  NavItem,
  NavCollapsible,
  NavLink,
  NavSubItem,
}
