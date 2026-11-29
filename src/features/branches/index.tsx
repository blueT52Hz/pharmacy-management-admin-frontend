import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { BranchesDialogs } from './components/branches-dialogs'
import { BranchesPrimaryButtons } from './components/branches-primary-buttons'
import { BranchesProvider } from './components/branches-provider'
import { BranchesTable } from './components/branches-table'

export function Branches() {
  return (
    <BranchesProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='branches-header'>
            <h2 className='text-2xl font-bold tracking-tight'>Chi nhánh</h2>
            <p className='text-muted-foreground'>
              Danh sách nhà thuốc trong chuỗi, thông tin liên hệ và trạng thái hoạt động
            </p>
          </div>
          <BranchesPrimaryButtons />
        </div>
        <BranchesTable />
      </Main>

      <BranchesDialogs />
    </BranchesProvider>
  )
}
