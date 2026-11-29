import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { DrugSync } from '@/features/drug-sync'

// Chỉ SUPER_ADMIN có `drug:sync` (BE cũng chặn 403).
export const Route = createFileRoute('/_authenticated/drug-sync/')({
  beforeLoad: requirePermission('drug:sync'),
  component: DrugSync,
})
