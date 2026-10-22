import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import { api } from '@/api/client'

/**
 * Lấy MỌI bản ghi của một list BE phân trang (`limit=100` — mức tối đa BE cho). Lặp tới `totalPages`;
 * vượt `maxPages` thì cảnh báo và trả phần đã lấy (tránh vòng lặp vô tận khi dữ liệu lớn bất thường).
 */
export async function fetchAllBePages<T extends z.ZodTypeAny>(
  path: string,
  itemSchema: T,
  params: Record<string, unknown> = {},
  maxPages = 50
): Promise<z.infer<T>[]> {
  const out: z.infer<T>[] = []
  for (let page = 1; ; page++) {
    const res = bePageSchema(itemSchema).parse((await api.get(path, { params: { ...params, page, limit: 100 } })).data)
    out.push(...res.hits)
    if (page >= res.totalPages) break
    if (page >= maxPages) {
      console.warn(`[fetchAllBePages] ${path}: quá ${maxPages} trang, chỉ lấy ${out.length}/${res.total}`)
      break
    }
  }
  return out
}
