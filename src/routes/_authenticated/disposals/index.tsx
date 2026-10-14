import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Disposals } from '@/features/disposals'
import { disposalsSearchSchema } from '@/features/disposals/disposals-search'

// Cần disposal:view; mỗi thao tác chặn ở handler (403) và ẩn nút ở UI (@/lib/disposal-permissions).
export const Route = createFileRoute('/_authenticated/disposals/')({
  beforeLoad: requirePermission('disposal:view'),
  component: Disposals,
  validateSearch: disposalsSearchSchema,
})
