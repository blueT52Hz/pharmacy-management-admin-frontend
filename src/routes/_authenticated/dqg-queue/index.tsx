import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { DqgQueue } from '@/features/dqg-queue'

// Cần dqg:read để xem danh sách; nút Gửi/Kiểm tra chỉ có với người có dqg:send (ADMIN, SUPER_ADMIN; UI ẩn,
// BE chặn 403). Payload chỉ vai trò toàn chuỗi xem được.
// `branchId`: lọc sẵn khi mở từ màn Kết nối CSDL Dược.
const searchSchema = z.object({ branchId: z.string().optional() })

export const Route = createFileRoute('/_authenticated/dqg-queue/')({
  beforeLoad: requirePermission('dqg:read'),
  validateSearch: searchSchema,
  component: DqgQueueRoute,
})

function DqgQueueRoute() {
  const { branchId } = Route.useSearch()
  return <DqgQueue initialBranchId={branchId} />
}
