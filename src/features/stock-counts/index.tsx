import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { StockCountsFilterPanel } from './components/stock-counts-filter-panel'
import { StockCountsTable } from './components/stock-counts-table'

/** Danh sách phiếu kiểm kho — bố cục KiotViet: cột lọc trái + bảng. */
export function StockCounts() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      {/* fixed: trang không cuộn — chỉ bảng và cột lọc cuộn bên trong (giống /price-book). */}
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        <div data-tour='stock-counts-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Phiếu kiểm kho</h2>
          <p className='text-muted-foreground'>
            Đếm tồn thực tế theo lô. Thủ kho lưu tạm, quản lý hoàn thành để cân bằng kho.
          </p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <StockCountsFilterPanel />
          <StockCountsTable />
        </div>
      </Main>
    </>
  )
}
