import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { SalesOrders } from '@/features/sales-orders'

// Cần order:read để vào; quyền huỷ/hoàn tất chặn ở handler (403) và ẩn nút ở UI.
// Bảng lọc và phân trang ở client; `view` = id hoá đơn cần mở ngay (từ tab Lịch sử bán hàng của KH).
export const Route = createFileRoute('/_authenticated/sales-orders/')({
  beforeLoad: requirePermission('order:read'),
  component: SalesOrders,
  validateSearch: z.object({ view: z.string().optional().catch(undefined) }),
})
