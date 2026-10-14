import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { GoodsReceiptNewForLauncher } from './components/goods-receipt-new-for-launcher'
import { GoodsReceiptViewLauncher } from './components/goods-receipt-view-launcher'
import { GoodsReceiptsDialogs } from './components/goods-receipts-dialogs'
import { GoodsReceiptsPrimaryButtons } from './components/goods-receipts-primary-buttons'
import { GoodsReceiptsProvider } from './components/goods-receipts-provider'
import { GoodsReceiptsTable } from './components/goods-receipts-table'

export function GoodsReceipts() {
  return (
    <GoodsReceiptsProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Nhập kho</h2>
            <p className='text-muted-foreground'>
              Phiếu nhập hàng của chi nhánh đang chọn, kèm số lô và hạn dùng
            </p>
          </div>
          <GoodsReceiptsPrimaryButtons />
        </div>
        <GoodsReceiptsTable />
      </Main>

      <GoodsReceiptNewForLauncher />
      <GoodsReceiptViewLauncher />
      <GoodsReceiptsDialogs />
    </GoodsReceiptsProvider>
  )
}
