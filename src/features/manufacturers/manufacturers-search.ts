import { z } from 'zod'
import { branchStatusSchema } from '@/api/contract'

/** Bộ lọc bảng Nhà sản xuất trên URL — q là từ khoá tìm (query `search` của GET /manufacturer: mã, tên, quốc gia). */
export const manufacturersSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  status: branchStatusSchema.optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().max(100).optional().catch(undefined),
})
export type ManufacturersSearch = z.infer<typeof manufacturersSearchSchema>
