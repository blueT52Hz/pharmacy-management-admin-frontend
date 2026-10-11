import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Stock } from '@/features/stock'

// Cần stock:view; chỉ thấy tồn của chi nhánh mình — ranh giới chi nhánh chặn ở handler (403).
// Không cần validateSearch: bảng lọc và phân trang ở client.
export const Route = createFileRoute('/_authenticated/stock/')({
  beforeLoad: requirePermission('stock:view'),
  component: Stock,
})
