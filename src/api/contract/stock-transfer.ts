import { z } from 'zod'
import { idSchema } from './common'
import { dqgLockShape } from './dqg'

export const transferStatusSchema = z.enum([
  'draft', 'pending', 'in_transit', 'received', 'cancelled',
])
export type TransferStatus = z.infer<typeof transferStatusSchema>

export const TRANSFER_STATUS_LABELS: Record<TransferStatus, string> = {
  draft: 'Nháp',
  pending: 'Chờ duyệt',
  in_transit: 'Đang chuyển',
  received: 'Đã nhận',
  cancelled: 'Đã huỷ',
}

export const stockTransferLineSchema = z.object({
  id: idSchema,
  transferId: idSchema,
  drugId: idSchema,
  lotId: idSchema,
  qtyInBase: z.number().int().positive('Số lượng phải lớn hơn 0'),
  /** Số thực nhận, chỉ có sau khi nhận hàng. */
  qtyReceived: z.number().int().nonnegative().optional(),
  /** Lý do lệch, bắt buộc khi qtyReceived khác qtyInBase. */
  varianceReason: z.string().optional(),
  // Chỉ chế độ BE điền (dòng phiếu BE kèm sẵn thuốc/lô) — mock để trống, UI tra như cũ.
  drugCode: z.string().optional(),
  drugName: z.string().optional(),
  lotNumber: z.string().optional(),
  expDate: z.string().optional(),
  note: z.string().optional(),
})
export type StockTransferLine = z.infer<typeof stockTransferLineSchema>

export const stockTransferSchema = z.object({
  ...dqgLockShape,
  id: idSchema,
  code: z.string().min(1),
  fromBranchId: idSchema,
  toBranchId: idSchema,
  status: transferStatusSchema,
  requestedAt: z.string().min(1),
  approvedAt: z.string().optional(),
  receivedAt: z.string().optional(),
  createdBy: idSchema,
  approvedBy: idSchema.optional(),
  note: z.string().optional(),
  // Chỉ chế độ BE điền: lý do/thời điểm huỷ và tên người thao tác từng bước.
  cancelReason: z.string().optional(),
  cancelledAt: z.string().optional(),
  createdByName: z.string().optional(),
  shippedByName: z.string().optional(),
  receivedByName: z.string().optional(),
  cancelledByName: z.string().optional(),
})
export type StockTransfer =z.infer<typeof stockTransferSchema>

export const stockTransferDetailSchema = stockTransferSchema.extend({
  lines: z.array(stockTransferLineSchema),
  /**
   * F10: dòng danh sách BE dựng từ bản tóm tắt (`GET /transfer`) — chưa tải dòng hàng (`lines` rỗng), chỉ có số dòng.
   * Bảng tải chi tiết các phiếu đang hiện, dialog tải chi tiết phiếu đang mở. Thiếu = đã đủ dòng.
   */
  summaryItemCount: z.number().int().optional(),
})
export type StockTransferDetail = z.infer<typeof stockTransferDetailSchema>

export const transferLineInputSchema = z.object({
  drugId: idSchema,
  lotId: idSchema,
  qtyInBase: z.number().int().positive('Số lượng phải lớn hơn 0'),
})
export type TransferLineInput = z.infer<typeof transferLineInputSchema>

export const createStockTransferSchema = z
  .object({
    fromBranchId: idSchema,
    toBranchId: idSchema,
    note: z.string().optional(),
    lines: z.array(transferLineInputSchema).min(1, 'Phiếu phải có ít nhất một dòng'),
  })
  .refine((v) => v.fromBranchId !== v.toBranchId, {
    message: 'Không thể chuyển về chính chi nhánh gửi',
    path: ['toBranchId'],
  })
export type CreateStockTransferInput = z.infer<typeof createStockTransferSchema>

/** Payload khi nhận hàng: số thực nhận từng dòng. */
export const receiveTransferSchema = z.object({
  lines: z
    .array(
      z.object({
        lineId: idSchema,
        qtyReceived: z.number().int().nonnegative('Số nhận không được âm'),
        varianceReason: z.string().optional(),
      })
    )
    .min(1),
})
export type ReceiveTransferInput = z.infer<typeof receiveTransferSchema>

/** Một dòng hàng đang đi đường, hiện trên màn hình tồn kho. */
export const inTransitRowSchema = z.object({
  transferId: idSchema,
  transferCode: z.string(),
  direction: z.enum(['incoming', 'outgoing']),
  fromBranchId: idSchema,
  toBranchId: idSchema,
  drugId: idSchema,
  drugName: z.string(),
  lotNumber: z.string(),
  expDate: z.string(),
  qtyInBase: z.number().int(),
})
export type InTransitRow = z.infer<typeof inTransitRowSchema>
