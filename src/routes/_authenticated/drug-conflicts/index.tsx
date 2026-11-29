import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { DrugConflicts } from '@/features/drug-conflicts'

// ADMIN có `drug:conflict:read`; duyệt cần thêm `drug:conflict:resolve` (BE cũng chặn 403).
export const Route = createFileRoute('/_authenticated/drug-conflicts/')({
  beforeLoad: requirePermission('drug:conflict:read'),
  component: DrugConflicts,
})
