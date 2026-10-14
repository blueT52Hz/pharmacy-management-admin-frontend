import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { GoodsReceipts } from '@/features/goods-receipts'

/** expand = receiptId: mở sẵn dòng phiếu (sau Hoàn thành / link từ NCC) — Phần B dùng. */
const goodsReceiptsSearchSchema = z.object({
  expand: z.string().optional().catch(undefined),
})

// Cần goods_receipt:view để vào; quyền ghi chặn ở handler (403) và ẩn nút ở UI.
export const Route = createFileRoute('/_authenticated/goods-receipts/')({
  beforeLoad: requirePermission('goods_receipt:view'),
  component: GoodsReceipts,
  validateSearch: goodsReceiptsSearchSchema,
})
