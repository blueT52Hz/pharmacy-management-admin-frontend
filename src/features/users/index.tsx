import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { getRouteApi } from '@tanstack/react-router'
import { useCan } from '@/hooks/use-can'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DeletedUsersPanel } from './components/deleted-users-panel'
import { UsersDialogs } from './components/users-dialogs'
import { UsersPrimaryButtons } from './components/users-primary-buttons'
import { UsersProvider } from './components/users-provider'
import { UsersTable } from './components/users-table'

const route = getRouteApi('/_authenticated/users/')

export function Users() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  // Tab "Đã xoá": danh sách + khôi phục (BE A9) — chỉ người có user:delete.
  const canDelete = useCan('user:delete')
  const deletedView = canDelete && search.view === 'deleted'
  return (
    <UsersProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='users-header'>
            <h2 className='text-2xl font-bold tracking-tight'>Người dùng</h2>
            <p className='text-muted-foreground'>
              Quản lý tài khoản, vai trò và chi nhánh được làm việc
            </p>
          </div>
          <UsersPrimaryButtons />
        </div>
        {canDelete && (
          <Tabs
            value={deletedView ? 'deleted' : 'active'}
            onValueChange={(v) => navigate({ search: { view: v === 'deleted' ? 'deleted' : undefined }, replace: true })}
          >
            <TabsList data-tour='users-deleted-tab'>
              <TabsTrigger value='active'>Người dùng</TabsTrigger>
              <TabsTrigger value='deleted'>Đã xoá</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
        {deletedView ? <DeletedUsersPanel /> : <UsersTable />}
      </Main>

      <UsersDialogs />
    </UsersProvider>
  )
}
