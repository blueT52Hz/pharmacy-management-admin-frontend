import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { InternalUses } from '@/features/internal-uses'
import { internalUsesSearchSchema } from '@/features/internal-uses/internal-uses-search'

// Cần stock-adjustment:read; mỗi thao tác chặn ở handler (403) và ẩn nút ở UI (@/lib/internal-use-permissions).
export const Route = createFileRoute('/_authenticated/internal-uses/')({
  beforeLoad: requirePermission('stock-adjustment:read'),
  component: InternalUses,
  validateSearch: internalUsesSearchSchema,
})
