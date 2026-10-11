import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { StockTransfers } from '@/features/stock-transfers'

// Cần stock_transfer:view để vào; mỗi thao tác chặn ở handler (403) và ẩn menu ở UI
// bằng chung @/lib/transfer-permissions. Không cần validateSearch: bảng lọc ở client.
export const Route = createFileRoute('/_authenticated/stock-transfers/')({
  beforeLoad: requirePermission('stock_transfer:view'),
  component: StockTransfers,
})
