import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { useChainViewActive } from '@/stores/branch-store'
import { GoodsReceiptsFilterPanel } from './components/goods-receipts-filter-panel'
import { GoodsReceiptsTable } from './components/goods-receipts-table'

/** Danh sách phiếu nhập hàng — bố cục KiotViet: cột lọc trái + bảng. */
export function GoodsReceipts() {
  const chain = useChainViewActive()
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
        <div data-tour='goods-receipts-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Nhập hàng</h2>
          <p className='text-muted-foreground'>Phiếu nhập hàng của {chain ? 'mọi chi nhánh (Toàn chuỗi)' : 'chi nhánh đang chọn'}. Hoàn thành phiếu mới cộng tồn kho theo lô.</p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <GoodsReceiptsFilterPanel />
          <GoodsReceiptsTable />
        </div>
      </Main>
    </>
  )
}
