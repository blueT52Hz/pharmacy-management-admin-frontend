import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { BranchProducts } from '@/features/branch-products'
import { productsSearchSchema } from '@/features/drugs/products-search'

// Hàng hoá chi nhánh. Cần stock:read (BE thêm product:read — vai trò có stock:read đều có product:read).
export const Route = createFileRoute('/_authenticated/branch-products/')({
  beforeLoad: requirePermission('stock:read'),
  component: BranchProducts,
  validateSearch: productsSearchSchema,
})
