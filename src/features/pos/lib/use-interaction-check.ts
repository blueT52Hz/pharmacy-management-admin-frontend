import { useEffect, useMemo, useState } from 'react'
import type {
  CheckInteractionsRequest,
  CheckInteractionsResponse,
  InteractionWarning,
  PatientContext,
} from '@/api/contract'
import { useCheckInteractions } from '@/api/hooks/use-interactions'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { requiredWarnings, toBuyerGroups } from './interaction-approvals'

export type InteractionCheck = {
  /**
   * empty: giỏ trống · checking: chưa có kết quả cho giỏ HIỆN TẠI (đang đợi
   * debounce hoặc đang gọi) · ready: có kết quả · failed: API lỗi.
   */
  status: 'empty' | 'checking' | 'ready' | 'failed'
  warnings: InteractionWarning[]
  /** Cảnh báo chặn bán, cần duyệt (nghiêm trọng và có thể cùng một người dùng). */
  majors: InteractionWarning[]
  /** Thuốc chưa kiểm tra được đầy đủ (BE thật). */
  unchecked: UncheckedDrug[]
  /** Khoá của lần kiểm tra này — dùng để gắn xác nhận thủ công vào đúng giỏ. */
  key: string
}

type UncheckedDrug = NonNullable<CheckInteractionsResponse['unchecked']>[number]

type Outcome = { key: string; warnings?: InteractionWarning[]; unchecked?: UncheckedDrug[]; failed?: boolean }

const DEBOUNCE_MS = 500

/** Chỉ gửi những trường đã nhập thật — không gửi trường rỗng/false. */
function compactPatient(p: PatientContext): PatientContext | undefined {
  const out: PatientContext = {}
  if (p.ageYears !== undefined) out.ageYears = p.ageYears
  if (p.isPregnant) out.isPregnant = true
  if (p.allergies && p.allergies.length > 0) out.allergies = p.allergies
  return Object.keys(out).length > 0 ? out : undefined
}

/**
 * Kiểm tra tương tác cho giỏ: debounce 500ms, chỉ gọi khi giỏ có ≥1 thuốc.
 *
 * Kết quả chỉ được coi là "ready" khi nó thuộc về đúng giỏ + bối cảnh hiện tại;
 * nếu không, trạng thái là "checking" — tránh để kết quả của giỏ cũ mở khoá
 * thanh toán cho giỏ mới trong lúc đang đợi.
 */
export function useInteractionCheck(
  cartLines: { drugId: string; forWhom?: string }[],
  patient: PatientContext
): InteractionCheck {
  const check = useCheckInteractions()
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  const request = useMemo<CheckInteractionsRequest | null>(() => {
    const ids = [...new Set(cartLines.map((l) => l.drugId))].sort()
    if (ids.length === 0) return null
    return { drugIds: ids, lines: toBuyerGroups(cartLines), patient: compactPatient(patient) }
  }, [cartLines, patient])

  // Serialize để debounce so sánh theo giá trị, không theo identity của object.
  const key = request ? JSON.stringify(request) : ''
  const debouncedKey = useDebouncedValue(key, DEBOUNCE_MS)

  useEffect(() => {
    if (!debouncedKey) return
    const req = JSON.parse(debouncedKey) as CheckInteractionsRequest
    // Callback của mutate chỉ chạy cho lần gọi MỚI NHẤT, nên phản hồi về muộn
    // của giỏ cũ không ghi đè kết quả giỏ mới.
    check.mutate(req, {
      onSuccess: (data) =>
        setOutcome({ key: debouncedKey, warnings: data.warnings, unchecked: data.unchecked ?? [] }),
      onError: () => setOutcome({ key: debouncedKey, failed: true }),
    })
    // `check.mutate` ổn định; chỉ chạy lại khi nội dung yêu cầu đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedKey])

  if (!key) return { status: 'empty', warnings: [], majors: [], unchecked: [], key }
  if (!outcome || outcome.key !== key) {
    return { status: 'checking', warnings: [], majors: [], unchecked: [], key }
  }
  if (outcome.failed) return { status: 'failed', warnings: [], majors: [], unchecked: [], key }
  const warnings = outcome.warnings ?? []
  return {
    status: 'ready',
    warnings,
    majors: requiredWarnings(warnings),
    unchecked: outcome.unchecked ?? [],
    key,
  }
}
