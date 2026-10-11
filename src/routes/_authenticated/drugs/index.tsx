import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { dosageFormSchema, drugStatusSchema } from '@/api/contract'
import { requirePermission } from '@/lib/require-permission'
import { Drugs } from '@/features/drugs'

// Key phải khớp searchKey trong features/drugs/components/drugs-table.tsx,
// nếu không useTableUrlState không đọc được filter từ URL (refresh sẽ mất lọc).
const searchSchema = z.object({
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().optional(),
  filter: z.string().optional(),
  categoryIds: z.array(z.string()).optional(),
  dosageForms: z.array(dosageFormSchema).optional(),
  statuses: z.array(drugStatusSchema).optional(),
})

// Cần drug:view để vào. Quyền sửa chặn ở handler (403) và ẩn nút ở UI.
export const Route = createFileRoute('/_authenticated/drugs/')({
  beforeLoad: requirePermission('drug:view'),
  component: Drugs,
  validateSearch: searchSchema,
})
