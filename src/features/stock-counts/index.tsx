import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { StockCountsDialogs } from './components/stock-counts-dialogs'
import { StockCountsPrimaryButtons } from './components/stock-counts-primary-buttons'
import { StockCountsProvider } from './components/stock-counts-provider'
import { StockCountsTable } from './components/stock-counts-table'

export function StockCounts() {
  return (
    <StockCountsProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Kiểm kê</h2>
            <p className='text-muted-foreground'>
              Đếm tồn thực tế theo lô. Thủ kho đếm, quản lý hoàn tất để điều chỉnh tồn kho.
            </p>
          </div>
          <StockCountsPrimaryButtons />
        </div>

        <StockCountsTable />
      </Main>

      <StockCountsDialogs />
    </StockCountsProvider>
  )
}
