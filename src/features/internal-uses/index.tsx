import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { InternalUsesFilterPanel } from './components/internal-uses-filter-panel'
import { InternalUsesTable } from './components/internal-uses-table'

/** Danh sách phiếu xuất dùng nội bộ — bố cục KiotViet: cột lọc trái + bảng. */
export function InternalUses() {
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
        <div data-tour='internal-uses-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Xuất dùng nội bộ</h2>
          <p className='text-muted-foreground'>
            Thuốc, vật tư lấy ra dùng trong nhà thuốc. Hoàn thành phiếu mới trừ tồn kho theo lô.
          </p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <InternalUsesFilterPanel />
          <InternalUsesTable />
        </div>
      </Main>
    </>
  )
}
