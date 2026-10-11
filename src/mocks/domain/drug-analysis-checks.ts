import type { AnalysisCheck, InteractionWarning, PatientProfile } from '@/api/contract'
import { normalizeVi } from '@/lib/text'

/**
 * Dựng danh sách "phạm vi đã kiểm tra" cho báo cáo phân tích. Mục đích chính
 * là nói rõ cái gì KHÔNG được kiểm: một báo cáo không có cảnh báo trông giống
 * hệt "an toàn", trong khi có thể chỉ vì thiếu dữ liệu hoặc thiếu luật.
 *
 * Phân loại cảnh báo dựa trên `kind` và tiền tố `id` do interaction.ts /
 * interaction-patient-rules.ts sinh ra (cùng tầng mock) — đổi id ở đó thì sửa ở đây.
 */

const UNSUPPORTED_DETAIL = 'CSDL chưa có luật cho yếu tố này. Dược sĩ cần tự đối chiếu.'

const AGE_RULE_PREFIXES = ['contra-aspirin-child-', 'contra-codein-minor-', 'contra-nsaid-elderly-']

function countFlagged(n: number, noun: string): string {
  return `Phát hiện ${n} ${noun}, xem chi tiết bên trên.`
}

export function buildAnalysisChecks(
  drugCount: number,
  profile: PatientProfile | undefined,
  warnings: InteractionWarning[]
): AnalysisCheck[] {
  const checks: AnalysisCheck[] = []
  const single = drugCount < 2

  const dup = warnings.filter((w) => w.kind === 'duplicate_ingredient').length
  checks.push({
    key: 'duplicate',
    label: 'Trùng hoạt chất',
    status: single ? 'skipped' : dup > 0 ? 'flagged' : 'passed',
    detail: single
      ? 'Chỉ có một thuốc.'
      : dup > 0
        ? countFlagged(dup, 'hoạt chất bị trùng')
        : 'Không có hai thuốc nào cùng hoạt chất.',
  })

  const pairs = warnings.filter((w) => w.kind === 'drug_drug').length
  checks.push({
    key: 'drug-drug',
    label: 'Tương tác giữa các thuốc',
    status: single ? 'skipped' : pairs > 0 ? 'flagged' : 'passed',
    detail: single
      ? 'Chỉ có một thuốc.'
      : pairs > 0
        ? countFlagged(pairs, 'cặp tương tác')
        : 'Không có cặp nào trong CSDL tương tác.',
  })

  const pregnancy = warnings.filter((w) => w.id.startsWith('contra-pregnancy-')).length
  checks.push({
    key: 'pregnancy',
    label: 'Thai kỳ',
    ...(profile?.isPregnant === undefined
      ? {
          status: 'skipped' as const,
          detail:
            profile?.sex === 'male' ? 'Bệnh nhân nam.' : 'Mô tả không nêu tình trạng thai kỳ.',
        }
      : !profile.isPregnant
        ? { status: 'passed' as const, detail: 'Không có thai.' }
        : pregnancy > 0
          ? { status: 'flagged' as const, detail: countFlagged(pregnancy, 'thuốc cần tránh khi có thai') }
          : { status: 'passed' as const, detail: 'Không thuốc nào nằm trong danh sách cần tránh khi có thai.' }),
  })

  const ageHits = warnings.filter((w) => AGE_RULE_PREFIXES.some((p) => w.id.startsWith(p))).length
  checks.push({
    key: 'age',
    label: 'Độ tuổi',
    ...(profile?.ageYears === undefined
      ? { status: 'skipped' as const, detail: 'Mô tả không nêu tuổi.' }
      : ageHits > 0
        ? { status: 'flagged' as const, detail: countFlagged(ageHits, 'chống chỉ định theo tuổi') }
        : {
            status: 'passed' as const,
            detail: `Đã đối chiếu ${profile.ageYears} tuổi với các luật trẻ em và người cao tuổi.`,
          }),
  })

  const allergies = profile?.allergies ?? []
  if (allergies.length === 0) {
    checks.push({ key: 'allergy', label: 'Dị ứng', status: 'skipped', detail: 'Mô tả không nêu dị ứng.' })
  }
  for (const a of allergies) {
    const hit = warnings.some((w) => w.kind === 'allergy' && w.id.endsWith(`-${normalizeVi(a)}`))
    checks.push({
      key: `allergy-${normalizeVi(a)}`,
      label: `Dị ứng: ${a}`,
      status: hit ? 'flagged' : 'passed',
      // Chỉ so với HOẠT CHẤT: tá dược (lactose, gelatin, chất màu...) chưa có trong CSDL.
      detail: hit
        ? countFlagged(1, 'thuốc có thành phần trùng')
        : 'Không thuốc nào có hoạt chất trùng. Chưa đối chiếu tá dược.',
    })
  }

  if (profile?.isBreastfeeding) {
    checks.push({ key: 'breastfeeding', label: 'Cho con bú', status: 'unsupported', detail: UNSUPPORTED_DETAIL })
  }
  for (const c of profile?.conditions ?? []) {
    checks.push({ key: `condition-${normalizeVi(c)}`, label: c, status: 'unsupported', detail: UNSUPPORTED_DETAIL })
  }

  return checks
}
