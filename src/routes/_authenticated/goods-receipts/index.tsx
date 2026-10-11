import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { GoodsReceipts } from '@/features/goods-receipts'

// Cần goods_receipt:view để vào; quyền ghi chặn ở handler (403) và ẩn nút ở UI.
// Không cần validateSearch: bảng lọc và phân trang ở client.
export const Route = createFileRoute('/_authenticated/goods-receipts/')({
  beforeLoad: requirePermission('goods_receipt:view'),
  component: GoodsReceipts,
})
