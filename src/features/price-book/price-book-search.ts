import { z } from 'zod'
import { priceCompareBaseSchema, priceCompareOpSchema, priceStockFilterSchema } from '@/api/contract'

/** Bộ lọc trang Thiết lập giá trên URL. bookIds = các bảng riêng đang hiện cột (Bảng giá chung luôn hiện). */
export const priceBookSearchSchema = z.object({
  /** Ô "Theo mã, tên hàng": các mã hàng đã chọn (tag) — bảng chỉ còn những hàng này. */
  codes: z.array(z.string()).optional().catch(undefined),
  /** Hàng tìm dưới tiêu đề bảng: "Tìm mã hàng" / "Tìm tên hàng". */
  code: z.string().optional().catch(undefined),
  name: z.string().optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
  bookIds: z.array(z.string()).optional().catch(undefined),
  categoryIds: z.array(z.string()).optional().catch(undefined),
  stock: priceStockFilterSchema.optional().catch(undefined),
  priceOp: priceCompareOpSchema.optional().catch(undefined),
  priceCompare: priceCompareBaseSchema.optional().catch(undefined),
})
export type PriceBookSearch = z.infer<typeof priceBookSearchSchema>
