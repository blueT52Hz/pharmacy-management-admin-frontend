import { z } from 'zod'
import { idSchema } from './common'

export const stockCountStatusSchema = z.enum([
  'draft', 'counting', 'completed', 'cancelled',
])
export type StockCountStatus = z.infer<typeof stockCountStatusSchema>

export const STOCK_COUNT_STATUS_LABELS: Record<StockCountStatus, string> = {
  draft: 'Nháp',
  counting: 'Đang kiểm',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã huỷ',
}

export const stockCountLineSchema = z.object({
  id: idSchema,
  countId: idSchema,
  drugId: idSchema,
  lotId: idSchema,
  /** Tồn hệ thống CHỤP LẠI lúc tạo phiếu. Không đổi về sau. */
  systemQty: z.number().int(),
  /** Số đếm thực tế. null khi chưa đếm. */
  countedQty: z.number().int().nonnegative('Số đếm không được âm').nullable(),
  reason: z.string().optional(),
})
export type StockCountLine = z.infer<typeof stockCountLineSchema>

export const stockCountScopeSchema = z.enum(['all', 'category', 'drugs'])
export type StockCountScope = z.infer<typeof stockCountScopeSchema>

export const STOCK_COUNT_SCOPE_LABELS: Record<StockCountScope, string> = {
  all: 'Toàn bộ',
  category: 'Theo nhóm',
  drugs: 'Chọn thuốc',
}

export const stockCountSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  branchId: idSchema,
  countDate: z.string().min(1, 'Thiếu ngày kiểm kê'),
  status: stockCountStatusSchema,
  scope: stockCountScopeSchema,
  /** Lưu lại lựa chọn phạm vi để tính cảnh báo đúng sau khi reload. */
  categoryIds: z.array(idSchema).optional(),
  drugIds: z.array(idSchema).optional(),
  note: z.string().optional(),
  createdBy: idSchema,
  completedBy: idSchema.optional(),
  completedAt: z.string().optional(),
})
export type StockCount = z.infer<typeof stockCountSchema>

export const stockCountDetailSchema = stockCountSchema.extend({
  lines: z.array(stockCountLineSchema),
})
export type StockCountDetail = z.infer<typeof stockCountDetailSchema>

export const createStockCountSchema = z.object({
  branchId: idSchema,
  countDate: z.string().min(1, 'Thiếu ngày kiểm kê'),
  scope: stockCountScopeSchema,
  /** Bắt buộc khi scope = 'category'. */
  categoryIds: z.array(idSchema).optional(),
  /** Bắt buộc khi scope = 'drugs'. */
  drugIds: z.array(idSchema).optional(),
  note: z.string().optional(),
})
export type CreateStockCountInput = z.infer<typeof createStockCountSchema>

/** Nhập số đếm. Gửi từng phần được — thủ kho đếm dần, không đếm một lượt. */
export const updateCountLinesSchema = z.object({
  lines: z
    .array(
      z.object({
        lineId: idSchema,
        countedQty: z.number().int().nonnegative('Số đếm không được âm').nullable(),
        reason: z.string().optional(),
      })
    )
    .min(1),
})
export type UpdateCountLinesInput = z.infer<typeof updateCountLinesSchema>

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
