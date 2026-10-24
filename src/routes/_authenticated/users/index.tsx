import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Users } from '@/features/users'
import { usersSearchSchema } from '@/features/users/users-search'

// Lọc/tìm/phân trang ở server; trạng thái nằm trên URL.
export const Route = createFileRoute('/_authenticated/users/')({
  beforeLoad: requirePermission('user:read'),
  component: Users,
  validateSearch: usersSearchSchema,
})
