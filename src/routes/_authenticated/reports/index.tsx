import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { Reports } from '@/features/reports'

// `low-stock`/`movement` chỉ có khi domain report-stock thật (mock: quy về sales). `tab` nằm trên URL để trang tổng quan dẫn thẳng tới tab cận hạn.
// Cần report:read: chặn ở route, ở UI và ở handler (403).
const searchSchema = z.object({
  tab: z.enum(['sales', 'inventory', 'expiring', 'low-stock', 'movement']).optional(),
})

export const Route = createFileRoute('/_authenticated/reports/')({
  beforeLoad: requirePermission('report:read'),
  component: Reports,
  validateSearch: searchSchema,
})
