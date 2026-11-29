import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { NationalDrugsTable } from './components/national-drugs-table'

export function NationalDrugs() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='national-drugs-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Danh sách thuốc</h2>
          <p className='text-muted-foreground'>
            Tra cứu danh mục thuốc của CSDL Dược quốc gia (chỉ đọc, đồng bộ từ CSDL Dược)
          </p>
        </div>
        <NationalDrugsTable />
      </Main>
    </>
  )
}
