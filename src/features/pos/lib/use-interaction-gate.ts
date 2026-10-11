import { useCallback, useState } from 'react'
import type { InteractionOverrideInput } from '@/api/contract'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { useInteractionCheck } from './use-interaction-check'

/**
 * Gộp kiểm tra tương tác + xác nhận thủ công + ghi đè major thành MỘT quyết
 * định cho giỏ: có chặn thanh toán không, và vì sao.
 */
export function useInteractionGate(drugIds: string[]) {
  const patient = usePatientContextStore((s) => s.patient)
  const check = useInteractionCheck(drugIds, patient)

  // Khoá của lần kiểm tra mà dược sĩ đã tự xác nhận. Đổi giỏ/bối cảnh → khoá
  // đổi → xác nhận cũ tự mất hiệu lực, phải xác nhận lại.
  const [manualKey, setManualKey] = useState<string | null>(null)
  const [rawOverride, setRawOverride] = useState<InteractionOverrideInput | null>(null)
  // Đổi sau mỗi ca bán → dialog ghi đè mount lại, lý do cũ không dính sang ca sau.
  const [saleNo, setSaleNo] = useState(0)

  // Ghi đè chỉ có hiệu lực khi còn bao phủ MỌI cảnh báo major hiện tại: đổi giỏ
  // làm xuất hiện cảnh báo major mới thì ghi đè cũ không được áp sang nó.
  const override =
    rawOverride &&
    check.status === 'ready' &&
    check.majors.length > 0 &&
    check.majors.every((w) => rawOverride.warningIds.includes(w.id))
      ? rawOverride
      : undefined

  /** Lý do chặn thanh toán do tương tác; null nếu không chặn. */
  let blocker: string | null = null
  if (check.status === 'checking') {
    blocker = 'Đang kiểm tra tương tác thuốc...'
  } else if (check.status === 'failed' && manualKey !== check.key) {
    blocker = 'Không kiểm tra được tương tác — dược sĩ cần xác nhận đã kiểm tra thủ công'
  } else if (check.status === 'ready' && check.majors.length > 0 && !override) {
    blocker = 'Có cảnh báo tương tác nghiêm trọng — cần dược sĩ/quản lý ghi đè kèm lý do'
  }

  const resetLocal = useCallback(() => {
    setManualKey(null)
    setRawOverride(null)
    setSaleNo((n) => n + 1)
  }, [])

  return {
    check,
    override,
    blocker,
    saleNo,
    manualConfirmed: manualKey === check.key,
    setManualConfirmed: (v: boolean) => setManualKey(v ? check.key : null),
    setOverride: setRawOverride,
    resetLocal,
  }
}
