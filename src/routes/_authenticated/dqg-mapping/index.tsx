import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { DqgMapping } from '@/features/dqg-mapping'

// Cần dqg:read để vào; ghi ghép mã (dqg:write) chặn ở handler (403) và ẩn nút ở UI.
// Lọc ở client nên không cần validateSearch.
export const Route = createFileRoute('/_authenticated/dqg-mapping/')({
  beforeLoad: requirePermission('dqg:read'),
  component: DqgMapping,
})
