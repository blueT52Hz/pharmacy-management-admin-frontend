import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Users } from '@/features/users'

export const Route = createFileRoute('/_authenticated/users/')({
  beforeLoad: requirePermission('user:read'),
  component: Users,
})
