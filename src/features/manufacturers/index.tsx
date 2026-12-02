import { ConfigDrawer } from '@/components/config-drawer'
import { FIXED_PAGE_MAIN_CLASS } from '@/components/data-table'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { ManufacturersDialogs } from './components/manufacturers-dialogs'
import { ManufacturersPrimaryButtons } from './components/manufacturers-primary-buttons'
import { ManufacturersProvider } from './components/manufacturers-provider'
import { ManufacturersTable } from './components/manufacturers-table'

export function Manufacturers() {
  return (
    <ManufacturersProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main fixed className={FIXED_PAGE_MAIN_CLASS}>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='manufacturers-header'>
            <h2 className='text-2xl font-bold tracking-tight'>Nhà sản xuất</h2>
            <p className='text-muted-foreground'>
              Hãng sản xuất hàng hoá, kèm quốc gia và trạng thái sử dụng
            </p>
          </div>
          <ManufacturersPrimaryButtons />
        </div>
        <ManufacturersTable />
      </Main>

      <ManufacturersDialogs />
    </ManufacturersProvider>
  )
}
