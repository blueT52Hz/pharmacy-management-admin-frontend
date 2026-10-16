import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { SalesOrders } from '@/features/sales-orders'

// Cần sales_order:view để vào; quyền huỷ/hoàn tất chặn ở handler (403) và ẩn nút ở UI.
// Bảng lọc và phân trang ở client; `view` = id hoá đơn cần mở ngay (từ tab Lịch sử bán hàng của KH).
export const Route = createFileRoute('/_authenticated/sales-orders/')({
  beforeLoad: requirePermission('sales_order:view'),
  component: SalesOrders,
  validateSearch: z.object({ view: z.string().optional().catch(undefined) }),
})
