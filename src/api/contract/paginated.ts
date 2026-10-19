import { z } from 'zod'

/**
 * Bọc danh sách phân trang phía server của BE: `{ hits, total, page, totalPages, limit }`.
 * (`paginatedSchema` ở `pagination.ts` là hình `items/pageSize` của các domain mock cũ — giữ riêng.)
 */
export const bePageSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    hits: z.array(item),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    totalPages: z.number().int().nonnegative(),
    limit: z.number().int().positive(),
  })

export type BePage<T> = {
  hits: T[]
  total: number
  page: number
  totalPages: number
  limit: number
}
