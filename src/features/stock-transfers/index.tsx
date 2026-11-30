import { useMemo } from 'react'
import { isRealDomain } from '@/api/real-domains'
import { useBranches } from '@/api/hooks/use-branches'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TransfersDialogs } from './components/transfers-dialogs'
import { TransfersPrimaryButtons } from './components/transfers-primary-buttons'
import { TransfersTable } from './components/transfers-table'
import { TransfersProvider } from './components/transfers-provider'
import { TransferViewLauncher } from './components/transfer-view-launcher'

export function StockTransfers() {
  const { data: branches } = useBranches()
  const branchName = useMemo(() => {
    const byId = new Map((branches ?? []).map((b) => [b.id, b.name]))
    return (id: string) => byId.get(id) ?? ''
  }, [branches])

  return (
    <TransfersProvider branchName={branchName}>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='stock-transfers-header'>
            <h2 className='text-2xl font-bold tracking-tight'>Điều chuyển</h2>
            <p className='text-muted-foreground'>
              {isRealDomain('stock-transfer')
                ? 'Chuyển hàng giữa các chi nhánh. Bên gửi bấm Gửi hàng, bên nhận xác nhận số thực nhận.'
                : 'Chuyển hàng giữa các chi nhánh. Bên gửi duyệt, bên nhận xác nhận số thực nhận.'}
            </p>
          </div>
          <TransfersPrimaryButtons />
        </div>

        {/* Hai tab vì hai luồng khác hẳn: bên gửi duyệt (BE: gửi hàng)/huỷ, bên nhận nhận hàng. */}
        <Tabs defaultValue='outgoing' className='flex flex-1 flex-col gap-4'>
          <TabsList data-tour='stock-transfers-tabs'>
            <TabsTrigger value='outgoing'>Chuyển đi</TabsTrigger>
            <TabsTrigger value='incoming'>Chuyển đến</TabsTrigger>
          </TabsList>
          <TabsContent value='outgoing' data-tour='stock-transfers-table' className='flex flex-1 flex-col'>
            <TransfersTable direction='outgoing' />
          </TabsContent>
          <TabsContent value='incoming' data-tour='stock-transfers-table' className='flex flex-1 flex-col'>
            <TransfersTable direction='incoming' />
          </TabsContent>
        </Tabs>
      </Main>

      <TransfersDialogs />
      <TransferViewLauncher />
    </TransfersProvider>
  )
}
