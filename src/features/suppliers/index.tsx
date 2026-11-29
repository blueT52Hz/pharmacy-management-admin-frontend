import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { SuppliersFilterPanel } from './components/suppliers-filter-panel'
import { SuppliersTable } from './components/suppliers-table'

/** Danh sách nhà cung cấp — bố cục KiotViet: cột lọc trái + bảng. */
export function Suppliers() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      {/* fixed: trang không cuộn — chỉ bảng và cột lọc cuộn bên trong. */}
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        <div data-tour='suppliers-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Nhà cung cấp</h2>
          <p className='text-muted-foreground'>Danh sách nhà cung cấp, nhóm và tổng giá trị nhập hàng.</p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <SuppliersFilterPanel />
          <SuppliersTable />
        </div>
      </Main>
    </>
  )
}
