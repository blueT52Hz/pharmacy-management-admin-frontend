import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { DqgConnections } from '@/features/dqg-connections'

// Cần dqg:read để xem; kết nối/huỷ (dqg:connect) chặn ở handler (403) và ẩn nút ở UI.
export const Route = createFileRoute('/_authenticated/dqg-connections/')({
  beforeLoad: requirePermission('dqg:read'),
  component: DqgConnections,
})
