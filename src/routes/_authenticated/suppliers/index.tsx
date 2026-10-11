import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Suppliers } from '@/features/suppliers'

// Cần supplier:view để vào; quyền sửa chặn ở handler (403) và ẩn nút ở UI.
// Không cần validateSearch: bảng lọc và phân trang ở client.
export const Route = createFileRoute('/_authenticated/suppliers/')({
  beforeLoad: requirePermission('supplier:view'),
  component: Suppliers,
})
