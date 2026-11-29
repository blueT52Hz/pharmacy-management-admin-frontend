import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { DisposalsFilterPanel } from './components/disposals-filter-panel'
import { DisposalsTable } from './components/disposals-table'

/** Danh sách phiếu xuất huỷ — bố cục KiotViet: cột lọc trái + bảng. */
export function Disposals() {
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
        <div data-tour='disposals-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Xuất huỷ</h2>
          <p className='text-muted-foreground'>
            Huỷ thuốc hết hạn, hư hỏng, thu hồi. Hoàn thành phiếu mới trừ tồn kho theo lô.
          </p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <DisposalsFilterPanel />
          <DisposalsTable />
        </div>
      </Main>
    </>
  )
}
