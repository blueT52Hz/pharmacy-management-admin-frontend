import { z } from 'zod'
import { idSchema } from './common'
import { lotSchema } from './lot'
import { stockMovementTypeSchema } from './stock'
import { batchStatusSchema } from './stock-batch'

/** Giá vốn theo (chi nhánh, hàng), tính trên 1 đơn vị gốc. */
export const drugCostSchema = z.object({
  branchId: idSchema,
  drugId: idSchema,
  avgCost: z.number().nonnegative(),
  lastPurchaseCost: z.number().nonnegative(),
  updatedAt: z.string(),
})
export type DrugCost = z.infer<typeof drugCostSchema>

/** Một dòng Thẻ kho. balanceAfter = tồn (mọi lô) của hàng tại chi nhánh sau giao dịch. */
export const drugMovementRowSchema = z.object({
  id: idSchema,
  occurredAt: z.string(),
  type: stockMovementTypeSchema,
  refCode: z.string(),
  lotNumber: z.string(),
  qtyDelta: z.number().int(),
  balanceAfter: z.number().int(),
})
export type DrugMovementRow = z.infer<typeof drugMovementRowSchema>

export const drugLotRowSchema = z.object({
  lot: lotSchema,
  qtyOnHand: z.number().int(),
  /** Chỉ BE (stock thật): trạng thái lô. Mock không có. */
  status: batchStatusSchema.optional(),
})
export type DrugLotRow = z.infer<typeof drugLotRowSchema>

export const drugBranchStockRowSchema = z.object({
  branchId: idSchema,
  branchName: z.string(),
  qtyOnHand: z.number().int(),
  /** Chỉ BE (stock thật): đang giữ, bán được, ngưỡng áp dụng, dưới ngưỡng. */
  reserved: z.number().optional(),
  sellable: z.number().optional(),
  minStockLevel: z.number().optional(),
  isLow: z.boolean().optional(),
})
export type DrugBranchStockRow = z.infer<typeof drugBranchStockRowSchema>
