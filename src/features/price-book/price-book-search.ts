import { z } from 'zod'

/** Bộ lọc trang Thiết lập giá trên URL (URL cũ có khoá lạ như bookIds, stock vẫn mở được — z.object bỏ qua). */
export const priceBookSearchSchema = z.object({
  /** Ô "Theo mã, tên hàng": các mã hàng đã chọn (tag) — bảng chỉ còn những hàng này. */
  codes: z.array(z.string()).optional().catch(undefined),
  /** Hàng tìm dưới tiêu đề bảng: "Tìm mã hàng" / "Tìm tên hàng". */
  code: z.string().optional().catch(undefined),
  name: z.string().optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
  categoryIds: z.array(z.string()).optional().catch(undefined),
})
export type PriceBookSearch = z.infer<typeof priceBookSearchSchema>
