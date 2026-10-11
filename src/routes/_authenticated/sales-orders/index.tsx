import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { SalesOrders } from '@/features/sales-orders'

// Cần sales_order:view để vào; quyền huỷ/hoàn tất chặn ở handler (403) và ẩn nút ở UI.
// Không cần validateSearch: bảng lọc và phân trang ở client.
export const Route = createFileRoute('/_authenticated/sales-orders/')({
  beforeLoad: requirePermission('sales_order:view'),
  component: SalesOrders,
})
