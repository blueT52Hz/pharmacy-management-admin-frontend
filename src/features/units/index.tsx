import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { NationalUnitsTab } from './components/national-units-tab'
import { UnitsDialogs } from './components/units-dialogs'
import { UnitsPrimaryButtons } from './components/units-primary-buttons'
import { UnitsProvider } from './components/units-provider'
import { UnitsTable } from './components/units-table'

export function Units() {
  return (
    <UnitsProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='units-header'>
            <h2 className='text-2xl font-bold tracking-tight'>Đơn vị tính</h2>
            <p className='text-muted-foreground'>
              Đơn vị bán và quy đổi của hàng hoá (viên, vỉ, hộp…)
            </p>
          </div>
          <UnitsPrimaryButtons />
        </div>
        <Tabs defaultValue='units' className='gap-4'>
          <TabsList>
            <TabsTrigger value='units'>Đơn vị tính</TabsTrigger>
            <TabsTrigger value='national'>Đơn vị CSDL Dược</TabsTrigger>
          </TabsList>
          <TabsContent value='units'>
            <UnitsTable />
          </TabsContent>
          <TabsContent value='national'>
            <NationalUnitsTab />
          </TabsContent>
        </Tabs>
      </Main>

      <UnitsDialogs />
    </UnitsProvider>
  )
}
