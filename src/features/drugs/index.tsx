import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { DrugsDialogs } from './components/drugs-dialogs'
import { DrugsProvider } from './components/drugs-provider'
import { DrugsTable } from './components/drugs-table'
import { useAddNationalFromSearch } from './use-add-national-from-search'

/** Component không UI: chạy hook mở drawer từ ?addNational (cần nằm trong DrugsProvider). */
function AddNationalFromSearch() {
  useAddNationalFromSearch()
  return null
}

export function Drugs() {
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
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>Danh sách hàng hóa</h2>
          <p className='text-muted-foreground'>
            Thuốc và hàng hóa của nhà thuốc: tồn kho, giá vốn, giá bán theo chi nhánh đang chọn
          </p>
        </div>
        <DrugsTable />
      </Main>

      <DrugsDialogs />
    </DrugsProvider>
  )
}
