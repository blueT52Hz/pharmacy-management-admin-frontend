import { z } from 'zod'
import { idSchema } from './common'
import { lotSchema } from './lot'

export const stockMovementTypeSchema = z.enum([
  'receipt', 'sale', 'return', 'adjustment',
  'transfer_out', 'transfer_in', 'disposal', 'opening', 'internal_use', 'purchase_return',
])
export type StockMovementType = z.infer<typeof stockMovementTypeSchema>

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  receipt: 'Nhập kho',
  sale: 'Bán hàng',
  return: 'Trả hàng',
  adjustment: 'Điều chỉnh',
  transfer_out: 'Chuyển đi',
  transfer_in: 'Chuyển đến',
  // Âm khi Hoàn thành phiếu xuất huỷ, dương khi huỷ phiếu (hoàn đúng lô) — refType phân biệt.
  disposal: 'Xuất huỷ',
  opening: 'Tồn đầu kỳ',
  // Âm khi Hoàn thành phiếu, dương khi huỷ phiếu (hoàn đúng lô) — refType phân biệt.
  internal_use: 'Xuất dùng nội bộ',
  // Âm khi Hoàn thành phiếu trả hàng nhập, dương khi huỷ phiếu (hoàn đúng lô) — refType phân biệt.
  purchase_return: 'Trả hàng nhập',
}

/** Bảng tổng hợp, khóa (branchId, lotId). Luôn suy ra được từ StockMovement. */
export const stockLevelSchema = z.object({
  branchId: idSchema,
  lotId: idSchema,
  drugId: idSchema,
  qtyOnHand: z.number().int(),
})
export type StockLevel = z.infer<typeof stockLevelSchema>

/** Sổ chuyển động kho — NGUỒN SỰ THẬT. qtyDelta âm là giảm tồn. */
export const stockMovementSchema = z.object({
  id: idSchema,
  branchId: idSchema,
  drugId: idSchema,
  lotId: idSchema,
  type: stockMovementTypeSchema,
  qtyDelta: z.number().int(),
  refType: z.string().min(1),
  refId: idSchema,
  occurredAt: z.string().min(1),
  createdBy: idSchema,
})
export type StockMovement = z.infer<typeof stockMovementSchema>

/** Một dòng trên màn hình tồn kho: lô + tồn + thông tin thuốc để hiển thị. */
export const stockRowSchema = z.object({
  branchId: idSchema,
  lot: lotSchema,
  drugId: idSchema,
  drugCode: z.string(),
  drugName: z.string(),
  baseUnitName: z.string(),
  qtyOnHand: z.number().int(),
})
export type StockRow = z.infer<typeof stockRowSchema>
