import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Suppliers } from '@/features/suppliers'
import { suppliersSearchSchema } from '@/features/suppliers/suppliers-search'

// Cần supplier:view; thao tác chặn ở handler (403) và ẩn nút ở UI.
export const Route = createFileRoute('/_authenticated/suppliers/')({
  beforeLoad: requirePermission('supplier:view'),
  component: Suppliers,
  validateSearch: suppliersSearchSchema,
})
