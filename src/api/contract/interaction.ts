import { z } from 'zod'
import { idSchema } from './common'

// `unknown`: CSDL tương tác (DDInter) có ghi nhận cặp này nhưng chưa rõ mức độ — chỉ hiện nhãn, không chặn bán.
export const interactionSeveritySchema = z.enum(['major', 'moderate', 'minor', 'unknown'])
export type InteractionSeverity = z.infer<typeof interactionSeveritySchema>

export const INTERACTION_SEVERITY_LABELS: Record<InteractionSeverity, string> = {
  major: 'Nghiêm trọng',
  moderate: 'Trung bình',
  minor: 'Nhẹ',
  unknown: 'Chưa rõ mức độ',
}

export const interactionKindSchema = z.enum([
  'drug_drug', 'duplicate_ingredient', 'contraindication', 'allergy', 'condition',
])
export type InteractionKind = z.infer<typeof interactionKindSchema>

export const INTERACTION_KIND_LABELS: Record<InteractionKind, string> = {
  drug_drug: 'Tương tác thuốc',
  duplicate_ingredient: 'Trùng hoạt chất',
  contraindication: 'Chống chỉ định',
  allergy: 'Dị ứng',
  condition: 'Bệnh nền',
}

/** Nguồn của nội dung cảnh báo — UI PHẢI hiện nhãn này. */
export const warningSourceSchema = z.enum(['knowledge_base', 'ai_interpretation'])
export type WarningSource = z.infer<typeof warningSourceSchema>

export const interactionWarningSchema = z.object({
  id: z.string().min(1),
  kind: interactionKindSchema,
  severity: interactionSeveritySchema,
  /** Các thuốc trong giỏ liên quan tới cảnh báo này. */
  drugIds: z.array(idSchema).min(1),
  drugNames: z.array(z.string()).min(1),
  /** Hoạt chất gây ra cảnh báo, đã chuẩn hoá. */
  ingredients: z.array(z.string()),
  description: z.string().min(1),
  recommendation: z.string().min(1),
  /** Nguồn tham khảo, ví dụ 'Dược thư Quốc gia Việt Nam 2022'. */
  reference: z.string().min(1),
  source: warningSourceSchema,
  /** BE thật: thuốc có cặp "cùng người" (hoặc chưa gán "Mua cho"). undefined (mock) = mọi thuốc trong `drugIds`. */
  activeDrugIds: z.array(idSchema).optional(),
  /** BE thật: khoá duyệt của cảnh báo (cặp hoạt chất + đúng tập thuốc tạo ra nó). */
  approvalKey: z.string().optional(),
})
export type InteractionWarning = z.infer<typeof interactionWarningSchema>

/**
 * Bối cảnh bệnh nhân nhập tạm tại quầy. ĐÂY LÀ DỮ LIỆU SỨC KHOẺ:
 * không lưu hồ sơ, không localStorage, không ghi log, không đưa vào audit.
 */
export const patientContextSchema = z.object({
  ageYears: z.number().int().min(0).max(120).optional(),
  isPregnant: z.boolean().optional(),
  isBreastfeeding: z.boolean().optional(),
  conditions: z.array(z.string()).optional(),
  allergies: z.array(z.string()).optional(),
})
export type PatientContext = z.infer<typeof patientContextSchema>

export const checkInteractionsRequestSchema = z.object({
  drugIds: z.array(idSchema).min(1, 'Cần ít nhất một thuốc'),
  patient: patientContextSchema.optional(),
  /** Cặp (thuốc, mã nhóm người mua cho) không trùng; `group` trống = dòng chưa gán. Không gửi tên người. */
  lines: z.array(z.object({ drugId: idSchema, group: z.string().optional() })).optional(),
})
export type CheckInteractionsRequest = z.infer<typeof checkInteractionsRequestSchema>

export const checkInteractionsResponseSchema = z.object({
  warnings: z.array(interactionWarningSchema),
  /** true khi có ít nhất một cảnh báo major → chặn thanh toán. */
  blocking: z.boolean(),
  checkedAt: z.string().min(1),
  /** Thuốc KHÔNG kiểm tra được đầy đủ (BE thật) — không có cảnh báo không có nghĩa là an toàn. */
  unchecked: z
    .array(z.object({ drugId: idSchema, drugName: z.string(), reason: z.string() }))
    .optional(),
})
export type CheckInteractionsResponse = z.infer<typeof checkInteractionsResponseSchema>

/** Ghi đè cảnh báo major, lưu vào hoá đơn. */
export const interactionOverrideSchema = z.object({
  reason: z.string().min(20, 'Lý do phải có ít nhất 20 ký tự'),
  /** Rỗng khi dược sĩ duyệt "kiểm tra thủ công" lúc service tương tác không chạy (BE thật). */
  warningIds: z.array(z.string()),
  /** Mô tả ngắn các cảnh báo bị ghi đè, lưu lại để không mất khi KB đổi. */
  warningSummaries: z.array(z.string()).min(1),
  byUserId: idSchema,
  /** BE thật: tên dược sĩ duyệt (người duyệt có thể khác người bán). */
  byUserName: z.string().optional(),
  /** BE thật: true = duyệt thủ công vì không kiểm tra được tương tác. */
  manual: z.boolean().optional(),
  at: z.string().min(1),
})
export type InteractionOverride = z.infer<typeof interactionOverrideSchema>

/** Dạng client gửi lên: server tự điền byUserId và at, client không được tự khai. */
export const interactionOverrideInputSchema = interactionOverrideSchema
  .omit({ byUserId: true, at: true, byUserName: true })
  .extend({
    /** BE thật: các phiếu duyệt có chữ ký do `POST /sales/interaction-approvals` cấp — gửi kèm khi lập/sửa đơn. */
    approvalTokens: z.array(z.string()).optional(),
    approverName: z.string().optional(),
  })
export type InteractionOverrideInput = z.infer<typeof interactionOverrideInputSchema>

export const verifyPasswordSchema = z.object({
  password: z.string().min(1, 'Nhập mật khẩu để xác nhận'),
})
export type VerifyPasswordInput = z.infer<typeof verifyPasswordSchema>
