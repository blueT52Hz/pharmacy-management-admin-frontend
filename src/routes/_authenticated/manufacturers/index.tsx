import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Manufacturers } from '@/features/manufacturers'
import { manufacturersSearchSchema } from '@/features/manufacturers/manufacturers-search'

// Lọc/tìm/phân trang ở server; trạng thái nằm trên URL.
export const Route = createFileRoute('/_authenticated/manufacturers/')({
  beforeLoad: requirePermission('manufacturer:read'),
  component: Manufacturers,
  validateSearch: manufacturersSearchSchema,
})
