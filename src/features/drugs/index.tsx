import { getRouteApi } from '@tanstack/react-router'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { useCan } from '@/hooks/use-can'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DeletedProductsPanel } from './components/deleted-products-panel'
import { DrugsDialogs } from './components/drugs-dialogs'
import { DrugsProvider } from './components/drugs-provider'
import { DrugsTable } from './components/drugs-table'
import { ProductsPageShell } from './components/products-page-shell'
import { ProductsScreenContext } from './components/products-screen'
import { useAddNationalFromSearch } from './use-add-national-from-search'

/** Component không UI: chạy hook mở drawer từ ?addNational (cần nằm trong DrugsProvider). */
function AddNationalFromSearch() {
  useAddNationalFromSearch()
  return null
}

const route = getRouteApi('/_authenticated/products/')

/** Danh mục hàng hoá (/products): thông tin hàng dùng chung toàn chuỗi — không có cột/bộ lọc kho. */
export function Drugs() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  // Tab "Đã xoá" + khôi phục: chỉ chế độ BE, cần product:delete.
  const canDelete = useCan('product:delete') && isProductFromBe()
  const deletedView = canDelete && search.view === 'deleted'
  return (
    <ProductsScreenContext.Provider value='catalog'>
      <DrugsProvider>
        <AddNationalFromSearch />
        <ProductsPageShell
          title='Danh mục hàng hoá'
          description='Hàng hoá đưa vào kinh doanh của toàn chuỗi'
          actions={canDelete && (
            <Tabs
              value={deletedView ? 'deleted' : 'active'}
              onValueChange={(v) => navigate({ search: v === 'deleted' ? { view: 'deleted' } : {}, replace: true })}
            >
              <TabsList data-tour='products-deleted-tab'>
                <TabsTrigger value='active'>Hàng hoá</TabsTrigger>
                <TabsTrigger value='deleted'>Đã xoá</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        >
          {deletedView ? <DeletedProductsPanel /> : <DrugsTable />}
        </ProductsPageShell>
        <DrugsDialogs />
      </DrugsProvider>
    </ProductsScreenContext.Provider>
  )
}
