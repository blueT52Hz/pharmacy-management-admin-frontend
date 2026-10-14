import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { GoodsReceipts } from '@/features/goods-receipts'

/** newFor = drugId: mở form tạo phiếu có sẵn 1 dòng hàng đó (nút "Nhập hàng" ở Danh sách hàng hóa).
 *  view = receiptId: mở drawer xem phiếu (link từ Lịch sử nhập hàng của NCC). */
const goodsReceiptsSearchSchema = z.object({
  newFor: z.string().optional(),
  view: z.string().optional(),
})

// Cần goods_receipt:view để vào; quyền ghi chặn ở handler (403) và ẩn nút ở UI.
// Bảng lọc và phân trang ở client — search chỉ mang newFor.
export const Route = createFileRoute('/_authenticated/goods-receipts/')({
  beforeLoad: requirePermission('goods_receipt:view'),
  component: GoodsReceipts,
  validateSearch: goodsReceiptsSearchSchema,
})
