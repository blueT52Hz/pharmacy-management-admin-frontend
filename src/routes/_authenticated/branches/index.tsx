import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Branches } from '@/features/branches'
import { branchesSearchSchema } from '@/features/branches/branches-search'

// Lọc/tìm/phân trang ở server; trạng thái nằm trên URL.
export const Route = createFileRoute('/_authenticated/branches/')({
  beforeLoad: requirePermission('branch:read'),
  component: Branches,
  validateSearch: branchesSearchSchema,
})
