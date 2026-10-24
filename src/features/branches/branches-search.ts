import { z } from 'zod'
import { branchStatusSchema } from '@/api/contract'

/** Bộ lọc bảng Chi nhánh trên URL — q là từ khoá tìm (query `search` của GET /branch: mã, tên, SĐT). */
export const branchesSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  status: branchStatusSchema.optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().max(100).optional().catch(undefined),
})
export type BranchesSearch = z.infer<typeof branchesSearchSchema>
