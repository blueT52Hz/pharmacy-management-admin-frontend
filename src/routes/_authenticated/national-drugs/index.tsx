import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { nationalSearchFieldSchema } from '@/api/contract'
import { requirePermission } from '@/lib/require-permission'
import { NationalDrugs } from '@/features/national-drugs'

// Tra cứu danh mục Dược quốc gia (chỉ đọc).
export const Route = createFileRoute('/_authenticated/national-drugs/')({
  beforeLoad: requirePermission('product:read'),
  component: NationalDrugs,
  validateSearch: z.object({
    page: z.number().int().positive().optional(),
    pageSize: z.number().int().positive().optional(),
    filter: z.string().optional(),
    searchField: nationalSearchFieldSchema.optional(),
  }),
})
