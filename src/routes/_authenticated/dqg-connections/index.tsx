import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { DqgConnections } from '@/features/dqg-connections'

// Cần dqg:read để xem; nhập tài khoản chuỗi, kết nối/huỷ chỉ Quản trị toàn hệ thống (BE chặn 403, UI ẩn nút theo `canManage`).
export const Route = createFileRoute('/_authenticated/dqg-connections/')({
  beforeLoad: requirePermission('dqg:read'),
  component: DqgConnections,
})
