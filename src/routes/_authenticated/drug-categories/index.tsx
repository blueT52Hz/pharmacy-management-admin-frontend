import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { DrugCategories } from '@/features/drug-categories'

// Cần drug_category:view để vào; quyền sửa chặn ở handler (403) và ẩn nút ở UI.
// Không cần validateSearch: bảng lọc và phân trang ở client.
export const Route = createFileRoute('/_authenticated/drug-categories/')({
  beforeLoad: requirePermission('drug_category:view'),
  component: DrugCategories,
})
