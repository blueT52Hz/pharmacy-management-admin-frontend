import { z } from 'zod'

/** Bọc danh sách có phân trang. Mọi endpoint trả list đều dùng hình này. */
export const paginatedSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
  })
