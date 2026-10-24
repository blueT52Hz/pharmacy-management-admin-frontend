import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { GoodsReceipts } from '@/features/goods-receipts'
import { goodsReceiptsSearchSchema } from '@/features/goods-receipts/goods-receipts-search'

// Cần goods-receipt:read; quyền ghi chặn ở handler (403) và ẩn nút ở UI.
export const Route = createFileRoute('/_authenticated/goods-receipts/')({
  beforeLoad: requirePermission('goods-receipt:read'),
  component: GoodsReceipts,
  validateSearch: goodsReceiptsSearchSchema,
})
