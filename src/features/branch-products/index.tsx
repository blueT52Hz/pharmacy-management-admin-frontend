import { DrugsDialogs } from '@/features/drugs/components/drugs-dialogs'
import { DrugsProvider } from '@/features/drugs/components/drugs-provider'
import { DrugsTable } from '@/features/drugs/components/drugs-table'
import { ProductsPageShell } from '@/features/drugs/components/products-page-shell'
import { ProductsScreenContext } from '@/features/drugs/components/products-screen'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { branchProductsDescription } from './branch-products-description'

/**
 * Hàng hoá chi nhánh (/branch-products): hàng đã từng có lô tại chi nhánh đang xem (kể cả tồn 0) + tồn, giá vốn,
 * giá nhập cuối, dự kiến hết, định mức của chi nhánh. Dùng chung bảng/cột/bộ lọc với Danh mục (`ProductsScreenContext`).
 */
export function BranchProducts() {
  const scope = useBranchViewScope()
  return (
    <ProductsScreenContext.Provider value='branch'>
      <DrugsProvider>
        <ProductsPageShell title='Hàng hoá chi nhánh' description={branchProductsDescription(scope)}>
          <DrugsTable />
        </ProductsPageShell>
        <DrugsDialogs />
      </DrugsProvider>
    </ProductsScreenContext.Provider>
  )
}
