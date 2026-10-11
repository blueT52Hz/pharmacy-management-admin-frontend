import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { StockCounts } from '@/features/stock-counts'

// Cần stock_count:view để vào; mỗi thao tác chặn ở handler (403) và ẩn nút ở UI
// bằng chung @/lib/stock-count-permissions. Bảng lọc ở client nên không cần validateSearch.
export const Route = createFileRoute('/_authenticated/stock-counts/')({
  beforeLoad: requirePermission('stock_count:view'),
  component: StockCounts,
})
