import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { AuditLogs } from '@/features/audit-logs'

// Key phải khớp searchKey trong features/audit-logs/components/audit-logs-table.tsx,
// nếu không useTableUrlState không đọc được filter từ URL (refresh sẽ mất lọc).
const searchSchema = z.object({
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().optional(),
  filter: z.string().optional(),
  entityType: z.string().optional(),
  action: z.string().optional(),
  branchIds: z.array(z.string()).optional(),
})

// Cần audit-log:read: chặn ở route, ở UI và ở handler (403).
export const Route = createFileRoute('/_authenticated/audit-logs/')({
  beforeLoad: requirePermission('audit-log:read'),
  component: AuditLogs,
  validateSearch: searchSchema,
})
