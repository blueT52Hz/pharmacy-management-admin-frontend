import { z } from 'zod'
import { idSchema } from './common'

/** Cột bấm tiêu đề để sắp xếp (như KiotViet). 'favourite' = hàng đánh dấu sao lên đầu. */
// lastPurchaseCost / stockoutDate: chỉ màn Hàng hoá chi nhánh (BE `/stock/branch-products`); Danh mục bỏ qua.
export const drugSortKeySchema = z.enum([
  'favourite', 'code', 'name', 'shortName', 'price', 'avgCost', 'qtyOnHand', 'createdAt', 'lastPurchaseCost', 'stockoutDate',
])
export type DrugSortKey = z.infer<typeof drugSortKeySchema>
export const sortDirSchema = z.enum(['asc', 'desc'])
export type SortDir = z.infer<typeof sortDirSchema>

/** Dòng tổng đầu bảng: cộng trên TOÀN BỘ kết quả lọc, không chỉ trang hiện tại. */
export const drugListSummarySchema = z.object({
  qtyOnHand: z.number().int(),
})
export type DrugListSummary = z.infer<typeof drugListSummarySchema>

export const drugFavouriteInputSchema = z.object({ isFavourite: z.boolean() })

/** Thao tác hàng loạt trên các hàng đã chọn (menu "…" khi tick checkbox). */
export const drugBulkActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('activate'), ids: z.array(idSchema).min(1) }),
  z.object({ action: z.literal('deactivate'), ids: z.array(idSchema).min(1) }),
  z.object({ action: z.literal('delete'), ids: z.array(idSchema).min(1) }),
  z.object({ action: z.literal('change_category'), ids: z.array(idSchema).min(1), categoryId: idSchema }),
])
export type DrugBulkAction = z.infer<typeof drugBulkActionSchema>

/** Làm được bao nhiêu, hàng nào bị từ chối và vì sao (vd. xoá hàng đã có phát sinh). */
export const drugBulkResultSchema = z.object({
  succeeded: z.number().int().nonnegative(),
  failed: z.array(z.object({ id: idSchema, code: z.string(), message: z.string() })),
})
export type DrugBulkResult = z.infer<typeof drugBulkResultSchema>
