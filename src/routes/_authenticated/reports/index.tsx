import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Reports } from '@/features/reports'

// `tab` nằm trên URL để trang tổng quan dẫn thẳng tới tab cận hạn.
// Cần report:view: chặn ở route, ở UI và ở handler (403).
const searchSchema = z.object({
  tab: z.enum(['sales', 'inventory', 'expiring']).optional(),
})

export const Route = createFileRoute('/_authenticated/reports/')({
  beforeLoad: requirePermission('report:view'),
  component: Reports,
  validateSearch: searchSchema,
})
