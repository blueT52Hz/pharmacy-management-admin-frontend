import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Disposals } from '@/features/disposals'
import { disposalsSearchSchema } from '@/features/disposals/disposals-search'

// Cần stock-adjustment:read; mỗi thao tác chặn ở handler (403) và ẩn nút ở UI (@/lib/disposal-permissions).
export const Route = createFileRoute('/_authenticated/disposals/')({
  beforeLoad: requirePermission('stock-adjustment:read'),
  component: Disposals,
  validateSearch: disposalsSearchSchema,
})
