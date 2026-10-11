import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { requirePermission } from '@/lib/require-permission'
import { DqgQueue } from '@/features/dqg-queue'

// Cần dqg:view để xem danh sách; nút Gửi/Tra trạng thái và payload chỉ có với
// người có dqg:write (UI ẩn, handler chặn ghi bằng 403).
// `branchId`: lọc sẵn khi mở từ màn Kết nối CSDL Dược.
const searchSchema = z.object({ branchId: z.string().optional() })

export const Route = createFileRoute('/_authenticated/dqg-queue/')({
  beforeLoad: requirePermission('dqg:view'),
  validateSearch: searchSchema,
  component: DqgQueueRoute,
})

function DqgQueueRoute() {
  const { branchId } = Route.useSearch()
  return <DqgQueue initialBranchId={branchId} />
}
