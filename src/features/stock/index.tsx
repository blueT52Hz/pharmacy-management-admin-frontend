import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { StockTable } from './components/stock-table'

export function Stock() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>Tồn kho</h2>
          <p className='text-muted-foreground'>
            Tồn theo từng lô của chi nhánh đang chọn, lô cận hạn hiện đầu tiên
          </p>
        </div>
        <StockTable />
      </Main>
    </>
  )
}
