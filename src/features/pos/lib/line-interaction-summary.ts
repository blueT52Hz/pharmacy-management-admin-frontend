import type { InteractionWarning } from '@/api/contract'
import type { DrugSafetyNotes } from '@/api/hooks/use-drug-safety-notes'
import { requiredWarnings } from './interaction-approvals'
import type { InteractionCheck } from './use-interaction-check'

export type DetailTab = 'drug' | 'disease' | 'food'

export type LineInteractionSummary = {
  /** Cảnh báo có thể xảy ra thật (cùng người hoặc chưa gán "Mua cho"). */
  real: InteractionWarning[]
  /** Chỉ là nguy cơ: các thuốc mua cho người khác nhau. */
  risk: InteractionWarning[]
  /** Có cặp cần duyệt và đã duyệt hết. */
  allApproved: boolean
  diseaseCount: number
  foodCount: number
  uncheckedReason?: string
}

/** Gộp kết quả kiểm tra và lưu ý bệnh / thức ăn của MỘT thuốc trong giỏ. */
export function summarizeDrugLine(
  drugId: string,
  check: InteractionCheck,
  notes: DrugSafetyNotes | undefined,
  isApproved: (w: InteractionWarning) => boolean
): LineInteractionSummary {
  const related = check.warnings.filter((w) => w.drugIds.includes(drugId))
  const real = related.filter((w) => w.activeDrugIds === undefined || w.activeDrugIds.includes(drugId))
  const required = requiredWarnings(real)
  return {
    real,
    risk: related.filter((w) => !real.includes(w)),
    allApproved: required.length > 0 && required.every(isApproved),
    diseaseCount: notes?.diseases.length ?? 0,
    foodCount: notes?.foods.length ?? 0,
    uncheckedReason: check.unchecked.find((u) => u.drugId === drugId)?.reason,
  }
}
