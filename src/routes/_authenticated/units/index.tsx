import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Units } from '@/features/units'
import { unitsSearchSchema } from '@/features/units/units-search'

// Tìm/phân trang ở server; trạng thái nằm trên URL.
export const Route = createFileRoute('/_authenticated/units/')({
  beforeLoad: requirePermission('unit:read'),
  component: Units,
  validateSearch: unitsSearchSchema,
})
