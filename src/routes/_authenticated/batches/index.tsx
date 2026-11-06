import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Batches } from '@/features/batches'

// Xem lô cần `stock:read` (BE `/stock/batches` cũng chặn); cách ly / thu hồi cần thêm `stock-batch:block`.
export const Route = createFileRoute('/_authenticated/batches/')({
  beforeLoad: requirePermission('stock:read'),
  component: Batches,
})
