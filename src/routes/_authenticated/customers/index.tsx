import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Customers } from '@/features/customers'

// Cần customer:view để vào; quyền sửa chặn ở handler (403) và ẩn nút ở UI.
// Không cần validateSearch: bảng lọc và phân trang ở client.
export const Route = createFileRoute('/_authenticated/customers/')({
  beforeLoad: requirePermission('customer:view'),
  component: Customers,
})
