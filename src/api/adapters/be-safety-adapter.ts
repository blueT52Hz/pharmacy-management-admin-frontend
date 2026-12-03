import { z } from 'zod'
import type { CheckInteractionsResponse, InteractionWarning } from '@/api/contract'

/**
 * Kết quả `POST /sales/safety-check` của BE (dữ liệu DDInter qua service TTT-BE) → dạng `CheckInteractionsResponse`
 * mà màn POS đang dùng. `drugId` của giỏ chính là id hàng hoá BE.
 */
const productRefSchema = z.object({ productId: z.string(), name: z.string() })

export const beSafetyCheckSchema = z.object({
  warnings: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(['DRUG_DRUG', 'DUPLICATE_INGREDIENT']),
      severity: z.enum(['major', 'moderate', 'minor', 'unknown']),
      products: z.array(productRefSchema),
      ingredients: z.array(z.string()),
      description: z.string(),
      management: z.string(),
      summary: z.string(),
      activeProductIds: z.array(z.string()),
      approvalKey: z.string(),
    })
  ),
  hasMajor: z.boolean(),
  unchecked: z.array(productRefSchema.extend({ reason: z.string() })),
  checkedAt: z.string(),
})

export type BeSafetyCheck = z.infer<typeof beSafetyCheckSchema>

const UNCHECKED_REASON_LABELS: Record<string, string> = {
  NOT_IN_INTERACTION_DATA: 'Chưa có trong CSDL tương tác',
  INCOMPLETE_DATA: 'Có hoạt chất chưa có dữ liệu tương tác',
  NO_REGISTRATION_NUMBER: 'Thuốc chưa có số đăng ký',
}

/** DDInter chỉ có văn bản tiếng Anh, nhiều cặp không có cơ chế/xử trí → dùng câu mặc định cho trường bắt buộc. */
function toWarning(w: BeSafetyCheck['warnings'][number]): InteractionWarning {
  const isDuplicate = w.kind === 'DUPLICATE_INGREDIENT'
  return {
    id: w.id,
    kind: isDuplicate ? 'duplicate_ingredient' : 'drug_drug',
    severity: w.severity,
    drugIds: w.products.map((p) => p.productId),
    drugNames: w.products.map((p) => p.name),
    ingredients: w.ingredients,
    description: w.description || w.summary,
    recommendation:
      w.management ||
      (isDuplicate ? 'Kiểm tra tổng liều hoạt chất, tránh dùng trùng' : 'Tham khảo ý kiến dược sĩ trước khi bán'),
    reference: 'DDInter 2.0',
    source: 'knowledge_base',
    activeDrugIds: w.activeProductIds,
    approvalKey: w.approvalKey,
  }
}

export function fromBeSafetyCheck(raw: unknown): CheckInteractionsResponse {
  const data = beSafetyCheckSchema.parse(raw)
  return {
    warnings: data.warnings.map(toWarning),
    blocking: data.hasMajor,
    checkedAt: data.checkedAt,
    unchecked: data.unchecked.map((u) => ({
      drugId: u.productId,
      drugName: u.name,
      reason: UNCHECKED_REASON_LABELS[u.reason] ?? u.reason,
    })),
  }
}
