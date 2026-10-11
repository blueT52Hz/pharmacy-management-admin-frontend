import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { DqgQueue } from '@/features/dqg-queue'

// Cần dqg:view để xem danh sách; nút Gửi/Tra trạng thái và payload chỉ có với
// người có dqg:write (UI ẩn, handler chặn ghi bằng 403).
export const Route = createFileRoute('/_authenticated/dqg-queue/')({
  beforeLoad: requirePermission('dqg:view'),
  component: DqgQueue,
})
