import { ConfigDrawer } from '@/components/config-drawer'
import { DqgUnmappedBanner } from '@/components/dqg-unmapped-banner'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { DrugsDialogs } from './components/drugs-dialogs'
import { DrugsPrimaryButtons } from './components/drugs-primary-buttons'
import { DrugsProvider } from './components/drugs-provider'
import { DrugsTable } from './components/drugs-table'
import { useAddNationalFromSearch } from './use-add-national-from-search'

/** Component không UI: chạy hook mở drawer từ ?addNational (cần nằm trong DrugsProvider). */
function AddNationalFromSearch() {
  useAddNationalFromSearch()
  return null
}

export function Drugs() {
  return (
    <DrugsProvider>
      <AddNationalFromSearch />
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Danh sách hàng hóa</h2>
            <p className='text-muted-foreground'>
              Thuốc và hàng hóa của nhà thuốc: tồn kho, giá vốn, giá bán theo chi nhánh đang chọn
            </p>
          </div>
          <DrugsPrimaryButtons />
        </div>
        <DqgUnmappedBanner />
        <DrugsTable />
      </Main>

      <DrugsDialogs />
    </DrugsProvider>
  )
}
