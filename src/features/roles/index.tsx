import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { RolesDialogs } from './components/roles-dialogs'
import { RolesPrimaryButtons } from './components/roles-primary-buttons'
import { RolesProvider } from './components/roles-provider'
import { RolesTable } from './components/roles-table'

export function Roles() {
  return (
    <RolesProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='roles-header'>
            <h2 className='text-2xl font-bold tracking-tight'>Vai trò & quyền</h2>
            <p className='text-muted-foreground'>
              Tạo vai trò và gán quyền theo từng nhóm chức năng
            </p>
          </div>
          <RolesPrimaryButtons />
        </div>
        <RolesTable />
      </Main>

      <RolesDialogs />
    </RolesProvider>
  )
}
