import { z } from 'zod'

/** Bộ lọc bảng Đơn vị tính trên URL — q là từ khoá tìm (query `search` của GET /unit: mã, tên). */
export const unitsSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().max(100).optional().catch(undefined),
})
export type UnitsSearch = z.infer<typeof unitsSearchSchema>
