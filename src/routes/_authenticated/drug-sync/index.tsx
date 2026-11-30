import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { DrugSync } from '@/features/drug-sync'

const drugSyncSearchSchema = z.object({
  run: z.string().optional().catch(undefined),
})

// ADMIN và SUPER_ADMIN có `drug:conflict:read` (xem lịch sử + xung đột); tạo/tạm dừng/dừng cần `drug:sync`.
export const Route = createFileRoute('/_authenticated/drug-sync/')({
  validateSearch: drugSyncSearchSchema,
  beforeLoad: requirePermission('drug:conflict:read'),
  component: DrugSync,
})
