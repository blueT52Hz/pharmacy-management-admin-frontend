import { createFileRoute } from '@tanstack/react-router'
import { ComingSoon } from '@/components/coming-soon'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'

// Trang giữ chỗ cho các mục menu (theo cấu trúc KiotViet) chưa được xây dựng.
// Một route động dùng chung cho mọi mục `/coming-soon/<tên-mục>` trong sidebar-data.
export const Route = createFileRoute('/_authenticated/coming-soon/$feature')({
  component: RouteComponent,
})

// eslint-disable-next-line react-refresh/only-export-components
function RouteComponent() {
  return (
    <>
      <Header fixed className='border-b'>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <div className='flex-1 [&>div]:h-full'>
        <ComingSoon />
      </div>
    </>
  )
}
