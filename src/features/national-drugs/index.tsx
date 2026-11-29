import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { NationalDrugsDialogs } from './components/national-drugs-dialogs'
import { NationalDrugsProvider } from './components/national-drugs-provider'
import { NationalDrugsTable } from './components/national-drugs-table'

export function NationalDrugs() {
  return (
    <NationalDrugsProvider>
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
            Danh mục thuốc nhà thuốc được phép bán: thuốc đồng bộ từ CSDL Dược quốc gia và thuốc tự thêm. Thêm vào hàng
            hóa để bán trên POS.
          </p>
        </div>
        <NationalDrugsTable />
      </Main>
      <NationalDrugsDialogs />
    </NationalDrugsProvider>
  )
}
