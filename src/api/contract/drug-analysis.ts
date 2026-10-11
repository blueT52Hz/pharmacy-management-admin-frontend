import { z } from 'zod'
import { idSchema } from './common'
import { interactionWarningSchema, patientContextSchema } from './interaction'

/**
 * Phân tích thuốc cho một bệnh nhân: một hoặc nhiều thuốc + câu mô tả bệnh
 * nhân bằng ngôn ngữ tự nhiên ("nữ, 45 tuổi, dị ứng tôm").
 *
 * Giống NLU tìm thuốc: mock hiện khớp theo luật, contract đủ để backend thay
 * bằng LLM mà frontend không phải sửa.
 *
 * `patientText` và mọi thứ tách ra từ nó là DỮ LIỆU SỨC KHOẺ: không lưu, không
 * log, không đưa vào queryKey, chỉ trả về đúng client đã gửi.
 */

export const patientSexSchema = z.enum(['male', 'female'])
export type PatientSex = z.infer<typeof patientSexSchema>

export const PATIENT_SEX_LABELS: Record<PatientSex, string> = {
  male: 'Nam',
  female: 'Nữ',
}

/** PatientContext + giới tính (giới tính chỉ để hiển thị, chưa có luật nào dùng). */
export const patientProfileSchema = patientContextSchema.extend({
  sex: patientSexSchema.optional(),
})
export type PatientProfile = z.infer<typeof patientProfileSchema>

export const parsedPatientSchema = z.object({
  profile: patientProfileSchema,
  /** Nhãn của từng ý đã hiểu, để hiện chip: 'Nữ', '45 tuổi', 'Dị ứng: tôm'. */
  recognized: z.array(z.string()),
  /** Cụm KHÔNG hiểu. UI phải hiện để dược sĩ biết hệ thống đã bỏ qua gì. */
  unrecognized: z.array(z.string()),
})
export type ParsedPatient = z.infer<typeof parsedPatientSchema>

export const drugAnalysisRequestSchema = z.object({
  drugIds: z.array(idSchema).min(1, 'Cần ít nhất một thuốc'),
  patientText: z.string().max(500, 'Mô tả bệnh nhân tối đa 500 ký tự').optional(),
})
export type DrugAnalysisRequest = z.infer<typeof drugAnalysisRequestSchema>

export const analysisVerdictSchema = z.enum(['ok', 'caution', 'avoid'])
export type AnalysisVerdict = z.infer<typeof analysisVerdictSchema>

export const ANALYSIS_VERDICT_LABELS: Record<AnalysisVerdict, string> = {
  ok: 'Chưa phát hiện vấn đề',
  caution: 'Cần thận trọng',
  avoid: 'Không nên dùng',
}

/**
 * - passed: đã kiểm, không có vấn đề
 * - flagged: đã kiểm, có cảnh báo
 * - skipped: không đủ dữ liệu để kiểm (ví dụ chỉ có một thuốc, không nêu tuổi)
 * - unsupported: nhận ra yếu tố nhưng CSDL chưa có luật → dược sĩ tự đối chiếu
 */
export const analysisCheckStatusSchema = z.enum(['passed', 'flagged', 'skipped', 'unsupported'])
export type AnalysisCheckStatus = z.infer<typeof analysisCheckStatusSchema>

export const analysisCheckSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  status: analysisCheckStatusSchema,
  detail: z.string().min(1),
})
export type AnalysisCheck = z.infer<typeof analysisCheckSchema>

export const drugAnalysisItemSchema = z.object({
  drugId: idSchema,
  drugName: z.string().min(1),
  genericName: z.string().min(1),
  strength: z.string(),
  isPrescriptionOnly: z.boolean(),
  /** Theo cảnh báo nặng nhất có liên quan tới thuốc này. */
  verdict: analysisVerdictSchema,
})
export type DrugAnalysisItem = z.infer<typeof drugAnalysisItemSchema>

export const drugAnalysisResponseSchema = z.object({
  /** null khi không gửi mô tả bệnh nhân. */
  patient: parsedPatientSchema.nullable(),
  verdict: analysisVerdictSchema,
  drugs: z.array(drugAnalysisItemSchema),
  warnings: z.array(interactionWarningSchema),
  /** Phạm vi đã kiểm tra — cả những gì KHÔNG kiểm được, để không ai hiểu nhầm là đã kiểm. */
  checks: z.array(analysisCheckSchema),
  checkedAt: z.string().min(1),
})
export type DrugAnalysisResponse = z.infer<typeof drugAnalysisResponseSchema>
