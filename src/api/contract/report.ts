import { z } from 'zod'
import { idSchema } from './common'

export const reportRangeSchema = z.object({
  from: z.string().min(1, 'Thiếu ngày bắt đầu'),
  to: z.string().min(1, 'Thiếu ngày kết thúc'),
  /** Rỗng = gộp mọi chi nhánh user được xem. */
  branchIds: z.array(idSchema).optional(),
})
export type ReportRange = z.infer<typeof reportRangeSchema>

export const salesReportSchema = z.object({
  totalRevenue: z.number(),
  orderCount: z.number().int(),
  avgOrderValue: z.number(),
  /** Doanh thu theo ngày, để vẽ biểu đồ. */
  daily: z.array(z.object({ date: z.string(), revenue: z.number(), orders: z.number().int() })),
  byBranch: z.array(
    z.object({
      branchId: idSchema,
      branchName: z.string(),
      revenue: z.number(),
      orderCount: z.number().int(),
    })
  ),
  topDrugs: z.array(
    z.object({
      drugId: idSchema,
      drugName: z.string(),
      qtyInBase: z.number().int(),
      revenue: z.number(),
    })
  ),
})
export type SalesReport = z.infer<typeof salesReportSchema>

export const inventoryReportSchema = z.object({
  lotCount: z.number().int(),
  drugCount: z.number().int(),
  /** Ước tính — xem ghi chú trên UI. */
  estimatedValue: z.number(),
  inTransitQty: z.number().int(),
  byBranch: z.array(
    z.object({
      branchId: idSchema,
      branchName: z.string(),
      lotCount: z.number().int(),
      estimatedValue: z.number(),
    })
  ),
  expirySummary: z.object({
    expired: z.number().int(),
    critical: z.number().int(),
    warning: z.number().int(),
    info: z.number().int(),
    ok: z.number().int(),
  }),
})
export type InventoryReport = z.infer<typeof inventoryReportSchema>

export const expiringLotRowSchema = z.object({
  branchId: idSchema,
  branchName: z.string(),
  drugId: idSchema,
  drugName: z.string(),
  lotNumber: z.string(),
  expDate: z.string(),
  daysLeft: z.number().int(),
  qtyOnHand: z.number().int(),
  estimatedValue: z.number(),
})
export type ExpiringLotRow = z.infer<typeof expiringLotRowSchema>
