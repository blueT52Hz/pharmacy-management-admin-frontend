import type { ReactNode } from 'react'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'

/** Khung chung của 2 màn hàng hoá (Danh mục / Hàng hoá chi nhánh): header + tiêu đề + vùng bảng không cuộn trang. */
export function ProductsPageShell({ title, description, actions, children }: {
  title: string
  description: string
  /** Bên phải tiêu đề (vd tab Hàng hoá / Đã xoá). */
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      {/* fixed: trang không cuộn — chỉ thân bảng và cột lọc cuộn bên trong (giống KiotViet). */}
      {/* Padding gọn hơn mặc định (py-6, px tới 8) để dành chỗ cho bảng. */}
      {/* F14: màn hẹp (điện thoại) bộ lọc + banner chiếm hết chiều cao → cho cả trang cuộn, bảng có chiều cao tối thiểu. */}
      <Main fixed className='gap-3 px-3 py-3 max-md:overflow-y-auto @3xl/content:px-4 @5xl/content:px-4'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='products-header'>
            <h2 className='text-2xl font-bold tracking-tight'>{title}</h2>
            <p className='text-muted-foreground'>{description}</p>
          </div>
          {actions}
        </div>
        {children}
      </Main>
    </>
  )
}
