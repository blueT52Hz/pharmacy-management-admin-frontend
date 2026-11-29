import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { useChainViewActive } from '@/stores/branch-store'
import { SalesOrdersDialogs } from './components/sales-orders-dialogs'
import { SalesOrdersProvider } from './components/sales-orders-provider'
import { SalesOrderViewLauncher } from './components/sales-order-view-launcher'
import { SalesOrdersTable } from './components/sales-orders-table'

export function SalesOrders() {
  const chain = useChainViewActive()
  return (
    <SalesOrdersProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='sales-orders-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Hoá đơn bán</h2>
          <p className='text-muted-foreground'>
            Hoá đơn của {chain ? 'mọi chi nhánh (Toàn chuỗi)' : 'chi nhánh đang chọn'}, kèm lô đã xuất để truy xuất khi thu
            hồi
          </p>
        </div>
        <SalesOrdersTable />
      </Main>

      <SalesOrdersDialogs />
      <SalesOrderViewLauncher />
    </SalesOrdersProvider>
  )
}
