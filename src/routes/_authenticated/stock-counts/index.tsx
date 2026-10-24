import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { StockCounts } from '@/features/stock-counts'
import { stockCountsSearchSchema } from '@/features/stock-counts/stock-counts-search'

// Cần stock-adjustment:read để vào; mỗi thao tác chặn ở handler (403) và ẩn nút ở UI
// bằng chung @/lib/stock-count-permissions. Bộ lọc nằm trên URL, lọc ở server.
export const Route = createFileRoute('/_authenticated/stock-counts/')({
  beforeLoad: requirePermission('stock-adjustment:read'),
  component: StockCounts,
  validateSearch: stockCountsSearchSchema,
})
