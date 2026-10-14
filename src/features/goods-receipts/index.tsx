import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { GoodsReceiptsPrimaryButtons } from './components/goods-receipts-primary-buttons'
import { GoodsReceiptsTable } from './components/goods-receipts-table'

export function GoodsReceipts() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Phiếu nhập hàng</h2>
            <p className='text-muted-foreground'>
              Phiếu nhập hàng của chi nhánh đang chọn
            </p>
          </div>
          <GoodsReceiptsPrimaryButtons />
        </div>
        <GoodsReceiptsTable />
      </Main>
    </>
  )
}
