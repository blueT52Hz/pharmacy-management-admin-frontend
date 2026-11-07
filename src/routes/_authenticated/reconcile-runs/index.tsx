import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { ReconcileRuns } from '@/features/reconcile-runs'

// Đợt 3 BE: chỉ ADMIN có `report:reconcile` (BE cũng chặn 403).
export const Route = createFileRoute('/_authenticated/reconcile-runs/')({
  beforeLoad: requirePermission('report:reconcile'),
  component: ReconcileRuns,
})
