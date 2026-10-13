import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { InternalUses } from '@/features/internal-uses'
import { internalUsesSearchSchema } from '@/features/internal-uses/internal-uses-search'

// Cần internal_use:view; mỗi thao tác chặn ở handler (403) và ẩn nút ở UI (@/lib/internal-use-permissions).
export const Route = createFileRoute('/_authenticated/internal-uses/')({
  beforeLoad: requirePermission('internal_use:view'),
  component: InternalUses,
  validateSearch: internalUsesSearchSchema,
})
