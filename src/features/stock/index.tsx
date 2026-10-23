import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { StockFilterPanel } from './components/stock-filter-panel'
import { StockFiltersProvider, useStockFilters } from './components/stock-filters-context'
import { StockLedgerTab } from './components/stock-ledger-tab'
import { StockProductsTable } from './components/stock-products-table'
import { StockTable } from './components/stock-table'

/** Bảng theo cách xem đang chọn (Theo lô / Theo hàng / Sổ kho); mock toàn phần chỉ có Theo lô. */
function StockContent() {
  const { filters, beMode } = useStockFilters()
  if (beMode && filters.view === 'products') return <StockProductsTable />
  if (beMode && filters.view === 'ledger') return <StockLedgerTab />
  return <StockTable />
}

/** Tồn kho theo lô — bố cục KiotViet như các trang phiếu: cột lọc trái + bảng. */
export function Stock() {
  return (
    <StockFiltersProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      {/* fixed: trang không cuộn — chỉ bảng và cột lọc cuộn bên trong. */}
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>Tồn kho</h2>
          <p className='text-muted-foreground'>
            Tồn theo từng lô của chi nhánh đang chọn, lô cận hạn hiện đầu tiên
          </p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <StockFilterPanel />
          <StockContent />
        </div>
      </Main>
    </StockFiltersProvider>
  )
}
