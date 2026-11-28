import { z } from 'zod'

/**
 * Số liệu kho BE của một chi nhánh cho một hàng — dòng con ▸ của màn Hàng hoá chi nhánh ở chế độ Toàn chuỗi
 * (`GET /stock/branch-products`, phần tử `branches`). Giá theo đơn vị gốc; `null` = chưa có / không được xem giá.
 */
export const branchStockBreakdownSchema = z.object({
  branchId: z.string(),
  branchCode: z.string(),
  branchName: z.string(),
  qtyOnHand: z.number(),
  sellable: z.number(),
  avgCost: z.number().nullable(),
  lastPurchaseCost: z.number().nullable(),
  soldLast30Days: z.number(),
  /** YYYY-MM-DD. */
  stockoutDate: z.string().nullable(),
  nearestExpiry: z.string().nullable(),
  /** Định mức của chi nhánh (rơi về định mức chung). */
  minStock: z.number(),
  maxStock: z.number().nullable(),
})
export type BranchStockBreakdown = z.infer<typeof branchStockBreakdownSchema>

/**
 * Phần số liệu kho BE gắn vào một dòng danh sách hàng hoá (chỉ màn Hàng hoá chi nhánh, khi đọc thẳng BE).
 * Các trường `qtyOnHand/avgCost/lastPurchaseCost/stockoutDate` của dòng vẫn được điền (giá null → 0) để cột cũ dùng
 * chung; cột nào cần phân biệt "chưa có" với 0 thì đọc ở đây.
 */
export const branchStockSchema = z.object({
  sellable: z.number(),
  avgCost: z.number().nullable(),
  lastPurchaseCost: z.number().nullable(),
  soldLast30Days: z.number(),
  nearestExpiry: z.string().nullable(),
  /** Định mức chi nhánh; null ở chế độ Toàn chuỗi (xem `branches`). */
  minStock: z.number().nullable(),
  maxStock: z.number().nullable(),
  /** Chỉ chế độ Toàn chuỗi: các chi nhánh có lô của hàng (xếp theo mã). Chế độ chi nhánh = null. */
  branches: z.array(branchStockBreakdownSchema).nullable(),
})
export type BranchStock = z.infer<typeof branchStockSchema>
