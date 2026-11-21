import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { getRouteApi } from '@tanstack/react-router'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { useCan } from '@/hooks/use-can'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DeletedProductsPanel } from './components/deleted-products-panel'
import { DrugsDialogs } from './components/drugs-dialogs'
import { DrugsProvider } from './components/drugs-provider'
import { DrugsTable } from './components/drugs-table'
import { useAddNationalFromSearch } from './use-add-national-from-search'

/** Component không UI: chạy hook mở drawer từ ?addNational (cần nằm trong DrugsProvider). */
function AddNationalFromSearch() {
  useAddNationalFromSearch()
  return null
}

const route = getRouteApi('/_authenticated/products/')

export function Drugs() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  // Tab "Đã xoá" + khôi phục: chỉ chế độ BE, cần product:delete.
  const canDelete = useCan('product:delete') && isProductFromBe()
  const deletedView = canDelete && search.view === 'deleted'
  return (
    <DrugsProvider>
      <AddNationalFromSearch />
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      {/* fixed: trang không cuộn — chỉ thân bảng và cột lọc cuộn bên trong (giống KiotViet). */}
      {/* Padding gọn hơn mặc định (py-6, px tới 8) để dành chỗ cho bảng. */}
      {/* F14: màn hẹp (điện thoại) bộ lọc + banner chiếm hết chiều cao → cho cả trang cuộn, bảng có chiều cao tối thiểu. */}
      <Main fixed className='gap-3 px-3 py-3 max-md:overflow-y-auto @3xl/content:px-4 @5xl/content:px-4'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Danh sách hàng hóa</h2>
            <p className='text-muted-foreground'>
              Thuốc và hàng hóa của nhà thuốc: tồn kho, giá vốn, giá bán theo chi nhánh đang chọn
            </p>
          </div>
          {canDelete && (
            <Tabs
              value={deletedView ? 'deleted' : 'active'}
              onValueChange={(v) => navigate({ search: v === 'deleted' ? { view: 'deleted' } : {}, replace: true })}
            >
              <TabsList>
                <TabsTrigger value='active'>Hàng hoá</TabsTrigger>
                <TabsTrigger value='deleted'>Đã xoá</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>
        {deletedView ? <DeletedProductsPanel /> : <DrugsTable />}
      </Main>

      <DrugsDialogs />
    </DrugsProvider>
  )
}
