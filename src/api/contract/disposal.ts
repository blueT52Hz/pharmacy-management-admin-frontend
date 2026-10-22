import { z } from 'zod'
import { idSchema } from './common'
import { dqgTxStatusSchema, type DqgTxStatus } from './dqg'
import { paginatedSchema } from './pagination'

/** 3 trạng thái như KiotViet: Phiếu tạm (sửa được) → Hoàn thành (đã trừ tồn) | Đã hủy. */
export const disposalStatusSchema = z.enum(['draft', 'completed', 'cancelled'])
export type DisposalStatus = z.infer<typeof disposalStatusSchema>

export const DISPOSAL_STATUS_LABELS: Record<DisposalStatus, string> = {
  draft: 'Phiếu tạm',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
}

/**
 * Giao dịch DQG ở các trạng thái này coi như DQG CHƯA ghi nhận → phiếu Hoàn thành còn hủy được.
 * Còn lại (accepted/processing/completed/error) phải hủy trên cổng DQG.
 */
export const DISPOSAL_CANCELLABLE_DQG: DqgTxStatus[] = ['not_sent', 'skipped', 'rejected']

/** Một dòng = một LÔ của một thuốc; SL theo đơn vị gốc. Lô hết hạn được phép (mục đích chính của xuất hủy). */
export const disposalLineSchema = z.object({
  id: idSchema,
  disposalId: idSchema,
  drugId: idSchema,
  lotId: idSchema,
  qty: z.number().int().positive(),
  /** Giá vốn bình quân / đơn vị gốc CHỤP lúc Hoàn thành; null khi còn phiếu tạm. */
  unitCost: z.number().nonnegative().nullable(),
})
export type DisposalLine = z.infer<typeof disposalLineSchema>

/** Dòng kèm thông tin hiển thị — server ghép sẵn để lô đã hết tồn vẫn hiện đúng tên/số lô. */
export const disposalLineViewSchema = disposalLineSchema.extend({
  drugCode: z.string(),
  drugName: z.string(),
  unitName: z.string(),
  lotNumber: z.string(),
  expDate: z.string(),
  /** Giá vốn để hiển thị: đã chụp (Hoàn thành) hoặc giá vốn hiện tại (phiếu tạm). */
  displayCost: z.number().nonnegative(),
})
export type DisposalLineView = z.infer<typeof disposalLineViewSchema>

export const disposalSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  branchId: idSchema,
  /** Thời gian xuất hủy (ISO ngày giờ). */
  disposedAt: z.string().min(1, 'Thiếu thời gian xuất hủy'),
  status: disposalStatusSchema,
  issuerId: idSchema,
  note: z.string().optional(),
  /** Ghi chú theo dòng hàng (KiotViet "Ghi chú..." dưới tên hàng): drugId → ghi chú. Không gửi DQG. */
  itemNotes: z.record(z.string(), z.string()).optional(),
  createdBy: idSchema,
  createdAt: z.string(),
  completedBy: idSchema.optional(),
  completedAt: z.string().optional(),
  cancelledBy: idSchema.optional(),
  cancelledAt: z.string().optional(),
  isFavourite: z.boolean().optional(),
  /** Chế độ BE: lý do xuất huỷ (BE bắt buộc ≤1000), lý do huỷ phiếu. Mock không có. */
  reason: z.string().optional(),
  cancelReason: z.string().optional(),
})
export type Disposal = z.infer<typeof disposalSchema>

export const disposalSummarySchema = disposalSchema.extend({
  issuerName: z.string(),
  createdByName: z.string(),
  branchName: z.string(),
  completedByName: z.string().optional(),
  cancelledByName: z.string().optional(),
  /** Số mặt hàng (không phải số lô). */
  lineCount: z.number().int(),
  totalQty: z.number().int(),
  totalValue: z.number(),
  /** Trạng thái liên thông DQG nếu đã xếp hàng đợi. */
  dqgStatus: dqgTxStatusSchema.optional(),
})
export type DisposalSummary = z.infer<typeof disposalSummarySchema>

export const disposalDetailSchema = disposalSummarySchema.extend({
  lines: z.array(disposalLineViewSchema),
})
export type DisposalDetail = z.infer<typeof disposalDetailSchema>

export const disposalPageSchema = paginatedSchema(disposalSummarySchema)
export type DisposalPage = z.infer<typeof disposalPageSchema>

/** Cột sắp xếp được (KiotViet: Mã xuất hủy, Thời gian). */
export const disposalSortSchema = z.enum(['code', 'disposedAt'])
export type DisposalSort = z.infer<typeof disposalSortSchema>

export const disposalLineInputSchema = z.object({
  lotId: idSchema,
  qty: z.number().int().positive('Số lượng phải lớn hơn 0'),
})
export type DisposalLineInput = z.infer<typeof disposalLineInputSchema>

/** Mã tự gõ (KiotViet): để trống = hệ thống tự sinh XH…. */
const codeSchema = z.string().trim().max(40, 'Mã phiếu tối đa 40 ký tự').optional()

export const createDisposalSchema = z.object({
  code: codeSchema,
  branchId: idSchema,
  disposedAt: z.string().min(1, 'Thiếu thời gian xuất hủy'),
  issuerId: idSchema,
  note: z.string().max(500, 'Ghi chú tối đa 500 ký tự').optional(),
  /** Chế độ BE: lý do xuất huỷ (bắt buộc ở BE). */
  reason: z.string().max(1000, 'Lý do tối đa 1000 ký tự').optional(),
  itemNotes: z.record(z.string(), z.string().trim().max(200, 'Ghi chú hàng tối đa 200 ký tự')).optional(),
  lines: z.array(disposalLineInputSchema).min(1, 'Phiếu chưa có hàng nào'),
})
export type CreateDisposalInput = z.infer<typeof createDisposalSchema>

/** Lưu tạm các lần sau: THAY TOÀN BỘ header + dòng. Mã rỗng = giữ mã cũ. */
export const updateDisposalSchema = createDisposalSchema.omit({ branchId: true })
export type UpdateDisposalInput = z.infer<typeof updateDisposalSchema>

/** details của lỗi INSUFFICIENT_STOCK. */
export const disposalShortageSchema = z.object({
  lotId: idSchema,
  lotNumber: z.string(),
  drugName: z.string(),
  requested: z.number().int(),
  available: z.number().int(),
})
export type DisposalShortage = z.infer<typeof disposalShortageSchema>
