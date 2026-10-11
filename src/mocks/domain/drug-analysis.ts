import type {
  AnalysisVerdict,
  Drug,
  DrugAnalysisResponse,
  InteractionWarning,
  PatientContext,
} from '@/api/contract'
import { store } from '@/mocks/store'
import { buildAnalysisChecks } from './drug-analysis-checks'
import { checkInteractions } from './interaction'
import { parsePatientText } from './patient-text-parser'

/** Cảnh báo nặng nhất quyết định kết luận. Minor vẫn là "thận trọng": đã có cảnh báo thì không nói "không vấn đề". */
function verdictOf(warnings: InteractionWarning[]): AnalysisVerdict {
  if (warnings.some((w) => w.severity === 'major')) return 'avoid'
  if (warnings.length > 0) return 'caution'
  return 'ok'
}

/**
 * Phân tích một hoặc nhiều thuốc cho một bệnh nhân mô tả bằng câu tự nhiên.
 * Hàm thuần: KHÔNG ghi store, KHÔNG log `patientText`.
 *
 * Tái dùng nguyên checkInteractions (cùng luật với POS) — chỉ thêm lớp hiểu
 * câu mô tả và lớp báo cáo, không có luật y khoa mới ở đây.
 */
export function analyzeDrugs(drugIds: string[], patientText?: string): DrugAnalysisResponse {
  const text = patientText?.trim()
  const parsed = text ? parsePatientText(text) : null
  const profile = parsed?.profile

  // Chỉ chuyển những trường ĐÃ có luật. Bệnh nền / cho con bú nằm ở `checks`
  // dưới dạng "chưa có luật", không giả vờ là đã kiểm.
  const patient: PatientContext | undefined = profile
    ? { ageYears: profile.ageYears, isPregnant: profile.isPregnant, allergies: profile.allergies }
    : undefined

  const { warnings } = checkInteractions(drugIds, patient)

  const drugs = [...new Set(drugIds)]
    .map((id) => store.drugs.find((d) => d.id === id))
    .filter((d): d is Drug => d !== undefined)

  return {
    patient: parsed,
    verdict: verdictOf(warnings),
    drugs: drugs.map((d) => ({
      drugId: d.id,
      drugName: d.name,
      genericName: d.genericName,
      strength: d.strength,
      isPrescriptionOnly: d.isPrescriptionOnly,
      verdict: verdictOf(warnings.filter((w) => w.drugIds.includes(d.id))),
    })),
    warnings,
    checks: buildAnalysisChecks(drugs.length, profile, warnings),
    checkedAt: new Date().toISOString(),
  }
}
