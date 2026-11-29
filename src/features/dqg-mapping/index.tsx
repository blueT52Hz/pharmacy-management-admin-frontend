import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { DqgMappingTable } from './components/dqg-mapping-table'

export function DqgMapping() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='dqg-mapping-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Ghép mã thuốc</h2>
          <p className='text-muted-foreground'>
            Ghép thuốc và đơn vị của nhà thuốc với mã trong danh mục CSDL Dược Quốc gia
          </p>
        </div>
        <DqgMappingTable />
      </Main>
    </>
  )
}
