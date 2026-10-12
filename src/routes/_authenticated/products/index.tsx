import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Drugs } from '@/features/drugs'
import { productsSearchSchema } from '@/features/drugs/products-search'

// Danh sách hàng hóa (KiotViet #/Products). Cần drug:view; quyền sửa chặn ở handler.
export const Route = createFileRoute('/_authenticated/products/')({
  beforeLoad: requirePermission('drug:view'),
  component: Drugs,
  validateSearch: productsSearchSchema,
})
