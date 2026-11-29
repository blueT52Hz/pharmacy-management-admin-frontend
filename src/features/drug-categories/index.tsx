import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { DrugCategoriesDialogs } from './components/drug-categories-dialogs'
import { DrugCategoriesPrimaryButtons } from './components/drug-categories-primary-buttons'
import { DrugCategoriesProvider } from './components/drug-categories-provider'
import { DrugCategoriesTable } from './components/drug-categories-table'

export function DrugCategories() {
  return (
    <DrugCategoriesProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='drug-categories-header'>
            <h2 className='text-2xl font-bold tracking-tight'>Nhóm hàng</h2>
            <p className='text-muted-foreground'>
              Quản lý nhóm hàng dạng cây, nhiều cấp cha - con
            </p>
          </div>
          <DrugCategoriesPrimaryButtons />
        </div>
        <DrugCategoriesTable />
      </Main>

      <DrugCategoriesDialogs />
    </DrugCategoriesProvider>
  )
}
