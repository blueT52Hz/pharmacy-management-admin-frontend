import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { isRealDomain } from '@/api/real-domains'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { StockLedgerTab } from './components/stock-ledger-tab'
import { StockProductsTable } from './components/stock-products-table'
import { StockTable } from './components/stock-table'

export function Stock() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>Tồn kho</h2>
          <p className='text-muted-foreground'>
            Tồn theo từng lô của chi nhánh đang chọn, lô cận hạn hiện đầu tiên
          </p>
        </div>
        {/* Chế độ BE: 3 tab; mock toàn phần giữ nguyên 1 bảng, không thanh tab. */}
        {isRealDomain('stock') ? (
          <Tabs defaultValue='batches' className='flex flex-col gap-4'>
            <TabsList className='w-fit'>
              <TabsTrigger value='batches'>Theo lô</TabsTrigger>
              <TabsTrigger value='products'>Theo hàng</TabsTrigger>
              <TabsTrigger value='ledger'>Sổ kho</TabsTrigger>
            </TabsList>
            <TabsContent value='batches'><StockTable /></TabsContent>
            <TabsContent value='products'><StockProductsTable /></TabsContent>
            <TabsContent value='ledger'><StockLedgerTab /></TabsContent>
          </Tabs>
        ) : (
          <StockTable />
        )}
      </Main>
    </>
  )
}
