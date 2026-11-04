import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { SecurityEvents } from '@/features/security-events'

// Audit v2.1: chỉ ADMIN/SUPER_ADMIN có `security-event:read` (BE cũng chặn 403).
export const Route = createFileRoute('/_authenticated/security-events/')({
  beforeLoad: requirePermission('security-event:read'),
  component: SecurityEvents,
})
