import { z } from 'zod'

/**
 * Hit `GET /order/pos-products` (tra hàng POS). `sellableQuantity` = AVAILABLE còn hạn đã trừ phần BE đang giữ;
 * BE không lọc SP hết hàng → FE tự khoá. `matchedUnitId` chỉ có khi tra bằng `barcode`.
 */
const num = z.coerce.number()

export const bePosProductUnitSchema = z.object({
  /** = productUnitId BE = `DrugUnitConversion.id` FE. */
  id: z.string(),
  unitName: z.string(),
  conversionRate: num,
  salePrice: num,
  /** Giá trong bảng giá đang chọn; null = hàng không có trong bảng (hoặc không chọn bảng). */
  bookPrice: num.nullish(),
  outOfBook: z.boolean().default(false),
  barcode: z.string().nullish(),
  isBaseUnit: z.boolean().optional(),
  sellableQuantity: num,
})

export const bePosProductSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  imageUrl: z.string().nullish(),
  requiresPrescription: z.boolean().default(false),
  /** BE vòng 2: thuốc kiểm soát đặc biệt (đơn phải có SĐT khách). */
  isControlled: z.boolean().default(false),
  sellableBaseQuantity: num,
  units: z.array(bePosProductUnitSchema),
  matchedUnitId: z.string().nullish(),
})
export type BePosProduct = z.infer<typeof bePosProductSchema>
export type BePosProductUnit = z.infer<typeof bePosProductUnitSchema>
