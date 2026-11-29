import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { PurchaseReturnsFilterPanel } from './components/purchase-returns-filter-panel'
import { PurchaseReturnsTable } from './components/purchase-returns-table'

/** Danh sách phiếu trả hàng nhập — bố cục KiotViet: cột lọc trái + bảng. */
export function PurchaseReturns() {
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
        <div data-tour='purchase-returns-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Trả hàng nhập</h2>
          <p className='text-muted-foreground'>Trả hàng cho nhà cung cấp. Hoàn thành phiếu mới trừ tồn kho theo lô và giảm công nợ NCC.</p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <PurchaseReturnsFilterPanel />
          <PurchaseReturnsTable />
        </div>
      </Main>
    </>
  )
}
