import { z } from 'zod'
import { idSchema } from './common'

/**
 * Ngưỡng tồn tối thiểu RIÊNG của một chi nhánh cho một sản phẩm (BE `GET /branch-product`).
 * Không có dòng = chi nhánh dùng ngưỡng chung của sản phẩm. BE trả thêm `createdAt`, `updatedAt`… — zod bỏ qua.
 */
export const branchProductSchema = z.object({
  id: idSchema,
  branchId: idSchema,
  productId: idSchema,
  minStockLevel: z.number().int().nonnegative(),
  branch: z.object({ id: idSchema, code: z.string(), name: z.string() }),
  product: z.object({ id: idSchema, code: z.string(), name: z.string(), minStockLevel: z.number() }),
})
export type BranchProduct = z.infer<typeof branchProductSchema>

/** Cùng luật `UpsertBranchProductRequest` của BE (`MAX_BASE_QUANTITY` = 10_000_000). */
export const upsertBranchProductSchema = z.object({
  branchId: idSchema,
  productId: idSchema,
  minStockLevel: z
    .number('Nhập số')
    .int('Ngưỡng phải là số nguyên')
    .min(0, 'Ngưỡng không được âm')
    .max(10_000_000, 'Ngưỡng tối đa 10.000.000'),
})
export type UpsertBranchProductInput = z.infer<typeof upsertBranchProductSchema>
