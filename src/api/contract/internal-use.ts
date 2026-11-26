import { z } from 'zod'
import { idSchema } from './common'
import { dqgTxStatusSchema, type DqgTxStatus } from './dqg'
import { paginatedSchema } from './pagination'

/** 3 trạng thái như KiotViet: Phiếu tạm (sửa được) → Hoàn thành (đã trừ tồn) | Đã huỷ. */
export const internalUseStatusSchema = z.enum(['draft', 'completed', 'cancelled'])
export type InternalUseStatus = z.infer<typeof internalUseStatusSchema>

export const INTERNAL_USE_STATUS_LABELS: Record<InternalUseStatus, string> = {
  draft: 'Phiếu tạm',
  completed: 'Hoàn thành',
  cancelled: 'Đã huỷ',
}

/**
 * Giao dịch DQG ở các trạng thái này coi như DQG CHƯA ghi nhận → phiếu Hoàn thành còn huỷ được.
 * `rejected`: DQG từ chối, không ghi sổ. Còn lại (accepted/processing/completed/error) phải huỷ trên cổng.
 */
export const INTERNAL_USE_CANCELLABLE_DQG: DqgTxStatus[] = ['not_sent', 'skipped', 'rejected']

/** Loại xuất (KiotViet "Loại xuất") — danh mục dùng chung toàn nhà thuốc. */
export const internalUseTypeSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1, 'Nhập tên loại xuất').max(100, 'Tên tối đa 100 ký tự'),
  createdAt: z.string(),
})
export type InternalUseType = z.infer<typeof internalUseTypeSchema>
export const internalUseTypeInputSchema = internalUseTypeSchema.pick({ name: true })
export type InternalUseTypeInput = z.infer<typeof internalUseTypeInputSchema>

/** Một dòng = một LÔ của một thuốc; SL theo đơn vị gốc. */
export const internalUseLineSchema = z.object({
  id: idSchema,
  internalUseId: idSchema,
  drugId: idSchema,
  lotId: idSchema,
  qty: z.number().int().positive(),
  /** Giá vốn bình quân / đơn vị gốc CHỤP lúc Hoàn thành; null khi còn phiếu tạm. */
  unitCost: z.number().nonnegative().nullable(),
})
export type InternalUseLine = z.infer<typeof internalUseLineSchema>

/** Dòng kèm thông tin hiển thị — server ghép sẵn để lô đã hết tồn vẫn hiện đúng tên/số lô. */
export const internalUseLineViewSchema = internalUseLineSchema.extend({
  drugCode: z.string(),
  drugName: z.string(),
  unitName: z.string(),
  lotNumber: z.string(),
  expDate: z.string(),
  /** Giá vốn để hiển thị: đã chụp (Hoàn thành) hoặc giá vốn hiện tại (phiếu tạm). */
  displayCost: z.number().nonnegative(),
})
export type InternalUseLineView = z.infer<typeof internalUseLineViewSchema>

export const internalUseSchema = z.object({
  id: idSchema,
  code: z.string().min(1),
  branchId: idSchema,
  /** Thời gian xuất (ISO ngày giờ). */
  usedAt: z.string().min(1, 'Thiếu thời gian xuất'),
  status: internalUseStatusSchema,
  typeId: idSchema.optional(),
  issuerId: idSchema,
  receiverId: idSchema.optional(),
  note: z.string().optional(),
  createdBy: idSchema,
  createdAt: z.string(),
  completedBy: idSchema.optional(),
  completedAt: z.string().optional(),
  cancelledBy: idSchema.optional(),
  cancelledAt: z.string().optional(),
  isFavourite: z.boolean().optional(),
  /** Chế độ BE: lý do xuất (BE bắt buộc ≤1000), lý do huỷ phiếu. Mock không có. */
  reason: z.string().optional(),
  cancelReason: z.string().optional(),
})
export type InternalUse = z.infer<typeof internalUseSchema>

export const internalUseSummarySchema = internalUseSchema.extend({
  typeName: z.string().optional(),
  issuerName: z.string(),
  receiverName: z.string().optional(),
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
export type InternalUseSummary = z.infer<typeof internalUseSummarySchema>

export const internalUseDetailSchema = internalUseSummarySchema.extend({
  lines: z.array(internalUseLineViewSchema),
})
export type InternalUseDetail = z.infer<typeof internalUseDetailSchema>

export const internalUsePageSchema = paginatedSchema(internalUseSummarySchema)
export type InternalUsePage = z.infer<typeof internalUsePageSchema>

/** Cột sắp xếp được (KiotViet: Mã xuất dùng nội bộ, Thời gian). */
export const internalUseSortSchema = z.enum(['code', 'usedAt'])
export type InternalUseSort = z.infer<typeof internalUseSortSchema>

export const internalUseLineInputSchema = z.object({
  lotId: idSchema,
  qty: z.number().int().positive('Số lượng phải lớn hơn 0'),
})
export type InternalUseLineInput = z.infer<typeof internalUseLineInputSchema>

/** Mã tự gõ (KiotViet): để trống = hệ thống tự sinh XNB…. */
const codeSchema = z.string().trim().max(40, 'Mã phiếu tối đa 40 ký tự').optional()

/** Lưu tạm lần đầu. Loại xuất chưa bắt buộc (bắt buộc lúc Hoàn thành). */
export const createInternalUseSchema = z.object({
  code: codeSchema,
  branchId: idSchema,
  usedAt: z.string().min(1, 'Thiếu thời gian xuất'),
  typeId: idSchema.optional(),
  issuerId: idSchema,
  receiverId: idSchema.optional(),
  note: z.string().max(500, 'Ghi chú tối đa 500 ký tự').optional(),
  /** Chế độ BE: lý do xuất (bắt buộc ở BE). */
  reason: z.string().max(1000, 'Lý do tối đa 1000 ký tự').optional(),
  lines: z.array(internalUseLineInputSchema).min(1, 'Phiếu chưa có hàng nào'),
})
export type CreateInternalUseInput = z.infer<typeof createInternalUseSchema>

/** Lưu tạm các lần sau: THAY TOÀN BỘ header + dòng (phiếu xuất ít dòng, gửi cả cho đơn giản). Mã rỗng = giữ mã cũ. */
export const updateInternalUseSchema = createInternalUseSchema.omit({ branchId: true })
export type UpdateInternalUseInput = z.infer<typeof updateInternalUseSchema>

/** details của lỗi INSUFFICIENT_STOCK. */
export const internalUseShortageSchema = z.object({
  lotId: idSchema,
  lotNumber: z.string(),
  drugName: z.string(),
  requested: z.number().int(),
  available: z.number().int(),
})
export type InternalUseShortage = z.infer<typeof internalUseShortageSchema>
