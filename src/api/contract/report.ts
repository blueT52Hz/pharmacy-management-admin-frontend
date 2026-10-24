import { z } from 'zod'
import { idSchema } from './common'
import { batchStatusSchema } from './stock-batch'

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
  /** Chỉ có khi đọc BE (đợt 8): id lô + trạng thái lô. */
  batchId: idSchema.optional(),
  status: batchStatusSchema.optional(),
})
export type ExpiringLotRow = z.infer<typeof expiringLotRowSchema>

/** Dòng "Sắp hết hàng" (BE `/stock/reports/low-stock`, một chi nhánh). `shortage` = ngưỡng − bán được. */
export const lowStockRowSchema = z.object({
  branchId: idSchema,
  branchCode: z.string(),
  drugId: idSchema,
  drugCode: z.string(),
  drugName: z.string(),
  onHand: z.number(),
  reserved: z.number(),
  sellable: z.number(),
  nearestExpiry: z.string().nullable(),
  minStockLevel: z.number(),
  shortage: z.number(),
})
export type LowStockRow = z.infer<typeof lowStockRowSchema>

/** Dòng xuất nhập tồn theo hàng (đơn vị gốc). `inQty/outQty` = tổng nhập/xuất; các `*Qty` còn lại theo loại phát sinh. */
export const movementSummaryRowSchema = z.object({
  drugId: idSchema,
  drugCode: z.string(),
  drugName: z.string(),
  /** Đơn vị gốc (đơn vị đếm SL). */
  baseUnitName: z.string(),
  opening: z.number(),
  inQty: z.number(),
  outQty: z.number(),
  closing: z.number(),
  /** Giá trị tiền (đồng) theo giá vốn trên từng bút toán. */
  openingValue: z.number(),
  inValue: z.number(),
  outValue: z.number(),
  closingValue: z.number(),
  importQty: z.number(),
  saleQty: z.number(),
  transferInQty: z.number(),
  transferOutQty: z.number(),
  adjustQty: z.number(),
  disposeQty: z.number(),
  returnInQty: z.number(),
  returnOutQty: z.number(),
})
export type MovementSummaryRow = z.infer<typeof movementSummaryRowSchema>

/** `branchId` null = toàn chuỗi. */
export const movementSummarySchema = z.object({
  branchId: z.string().nullable(),
  fromDate: z.string(),
  toDate: z.string(),
  rows: z.array(movementSummaryRowSchema),
})
export type MovementSummary = z.infer<typeof movementSummarySchema>

/** BE từ chối kỳ dài hơn mức này (400) — client chặn trước khi gọi. */
export const MOVEMENT_SUMMARY_MAX_DAYS = 366
