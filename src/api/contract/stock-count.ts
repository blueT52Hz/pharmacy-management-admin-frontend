import { z } from 'zod'
import { idSchema } from './common'
import { dqgLockShape } from './dqg'
import { paginatedSchema } from './pagination'

/** 3 trạng thái như KiotViet: phiếu tạm (đang đếm, sửa được) → cân bằng kho | huỷ. */
export const stockCountStatusSchema = z.enum(['draft', 'completed', 'cancelled'])
export type StockCountStatus = z.infer<typeof stockCountStatusSchema>

export const STOCK_COUNT_STATUS_LABELS: Record<StockCountStatus, string> = {
  draft: 'Phiếu tạm',
  completed: 'Đã cân bằng kho',
  cancelled: 'Đã huỷ',
}

/** Một dòng = một LÔ của một thuốc (đếm theo lô — GPP). */
export const stockCountLineSchema = z.object({
  id: idSchema,
  countId: idSchema,
  drugId: idSchema,
  lotId: idSchema,
  /** Tồn hệ thống CHỤP LẠI lúc thuốc được thêm vào phiếu (trên server). Không đổi về sau. */
  systemQty: z.number().int(),
  /** Số đếm thực tế. null khi chưa đếm. */
  countedQty: z.number().int().nonnegative('Số đếm không được âm').nullable(),
  reason: z.string().optional(),
})
export type StockCountLine = z.infer<typeof stockCountLineSchema>

/** Dòng kèm thông tin hiển thị — server ghép sẵn để lô đã về 0 (bán hết) vẫn hiện đúng tên/số lô. */
export const stockCountLineViewSchema = stockCountLineSchema.extend({
  drugCode: z.string(),
  drugName: z.string(),
  unitName: z.string(),
  lotNumber: z.string(),
  expDate: z.string(),
  /** Giá vốn bình quân / đơn vị cơ bản của chi nhánh — tính Giá trị lệch. */
  unitCost: z.number().nonnegative(),
})
export type StockCountLineView = z.infer<typeof stockCountLineViewSchema>

export const stockCountSchema = z.object({
  ...dqgLockShape,
  id: idSchema,
  code: z.string().min(1),
  branchId: idSchema,
  /** Thời gian kiểm (ISO ngày giờ). */
  countDate: z.string().min(1, 'Thiếu thời gian kiểm'),
  status: stockCountStatusSchema,
  note: z.string().optional(),
  createdBy: idSchema,
  createdAt: z.string(),
  completedBy: idSchema.optional(),
  completedAt: z.string().optional(),
  /** Đánh dấu sao ở danh sách; chỉ đổi qua POST /stock-counts/:id/favourite. */
  isFavourite: z.boolean().optional(),
  /** Chế độ BE: lý do lập phiếu (BE bắt buộc ≤1000), lý do huỷ, người/thời điểm huỷ. Mock không có. */
  reason: z.string().optional(),
  cancelReason: z.string().optional(),
  cancelledBy: idSchema.optional(),
  cancelledAt: z.string().optional(),
})
export type StockCount = z.infer<typeof stockCountSchema>

/** Mã phiếu tự gõ (KiotViet): để trống = hệ thống tự sinh KK…. */
const countCodeSchema = z.string().trim().max(40, 'Mã phiếu tối đa 40 ký tự').optional()

/** Số tổng hợp cho cột danh sách (KiotViet: Tổng thực tế, Tổng chênh lệch, SL lệch tăng/giảm). */
export const stockCountTotalsSchema = z.object({
  lineCount: z.number().int(),
  totalCounted: z.number().int(),
  totalDiff: z.number().int(),
  diffUp: z.number().int(),
  /** Tổng lệch giảm, số dương. */
  diffDown: z.number().int(),
  /** Giá trị lệch theo giá vốn bình quân chi nhánh (tổng / phần tăng / phần giảm — giảm là số dương). */
  totalDiffValue: z.number(),
  diffUpValue: z.number(),
  diffDownValue: z.number(),
})
export type StockCountTotals = z.infer<typeof stockCountTotalsSchema>

export const stockCountSummarySchema = stockCountSchema
  .extend(stockCountTotalsSchema.shape)
  .extend({ createdByName: z.string(), completedByName: z.string().optional(), cancelledByName: z.string().optional() })
export type StockCountSummary = z.infer<typeof stockCountSummarySchema>

export const stockCountDetailSchema = stockCountSummarySchema.extend({
  lines: z.array(stockCountLineViewSchema),
})
export type StockCountDetail = z.infer<typeof stockCountDetailSchema>

export const stockCountPageSchema = paginatedSchema(stockCountSummarySchema)

/** Cột sắp xếp được ở danh sách (KiotViet: Mã kiểm kho, Thời gian, Ngày cân bằng). */
export const stockCountSortSchema = z.enum(['code', 'countDate', 'completedAt'])
export type StockCountSort = z.infer<typeof stockCountSortSchema>
export type StockCountPage = z.infer<typeof stockCountPageSchema>

/** Số đếm theo lô — định danh bằng lotId vì phiếu mới chưa có lineId. */
export const countLineInputSchema = z.object({
  lotId: idSchema,
  countedQty: z.number().int().nonnegative('Số đếm không được âm').nullable(),
  reason: z.string().optional(),
})
export type CountLineInput = z.infer<typeof countLineInputSchema>

/** Lưu tạm lần đầu: tạo phiếu, chụp tồn mọi lô còn hàng của drugIds, ghi số đếm. */
export const createStockCountSchema = z.object({
  code: countCodeSchema,
  branchId: idSchema,
  countDate: z.string().min(1, 'Thiếu thời gian kiểm'),
  note: z.string().optional(),
  /** Chế độ BE: lý do lập phiếu (bắt buộc ở BE). */
  reason: z.string().max(1000, 'Lý do tối đa 1000 ký tự').optional(),
  drugIds: z.array(idSchema).min(1, 'Phiếu chưa có hàng nào'),
  lines: z.array(countLineInputSchema),
})
export type CreateStockCountInput = z.infer<typeof createStockCountSchema>

/** Lưu tạm các lần sau: chỉ gửi phần thay đổi. Thuốc thêm mới được chụp tồn lúc lưu. */
export const updateStockCountSchema = z.object({
  code: countCodeSchema,
  countDate: z.string().min(1).optional(),
  note: z.string().optional(),
  addDrugIds: z.array(idSchema).optional(),
  removeDrugIds: z.array(idSchema).optional(),
  lines: z.array(countLineInputSchema).optional(),
})
export type UpdateStockCountInput = z.infer<typeof updateStockCountSchema>

/** Cảnh báo khi hoàn tất: lô mới xuất hiện sau khi tạo phiếu. */
export const countCompletionWarningSchema = z.object({
  newLots: z.array(
    z.object({
      lotId: idSchema,
      lotNumber: z.string(),
      drugName: z.string(),
      qtyOnHand: z.number().int(),
    })
  ),
  movedLots: z.array(
    z.object({
      lotId: idSchema,
      lotNumber: z.string(),
      drugName: z.string(),
      systemQtyAtSnapshot: z.number().int(),
      systemQtyNow: z.number().int(),
    })
  ),
})
export type CountCompletionWarning = z.infer<typeof countCompletionWarningSchema>
