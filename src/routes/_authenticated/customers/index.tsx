import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Customers } from '@/features/customers'
import { customersSearchSchema } from '@/features/customers/customers-search'

// Cần customer:read; quyền ghi chặn ở handler (403) và ẩn nút ở UI. Lọc/sắp/phân trang ở server.
export const Route = createFileRoute('/_authenticated/customers/')({
  beforeLoad: requirePermission('customer:read'),
  component: Customers,
  validateSearch: customersSearchSchema,
})
