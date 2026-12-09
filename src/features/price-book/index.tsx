import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { PriceBookFilterPanel } from './components/price-book-filter-panel'
import { PriceBookTable } from './components/price-book-table'

export function PriceBookPage() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      {/* fixed: trang không cuộn — chỉ bảng và cột lọc cuộn bên trong (giống /products). */}
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        <div data-tour='price-book-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Thiết lập giá</h2>
          <p className='text-muted-foreground'>Giá bán chung của từng sản phẩm</p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <PriceBookFilterPanel />
          <PriceBookTable />
        </div>
      </Main>
    </>
  )
}
