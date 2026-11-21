import { useCallback, useState } from 'react'
import type { InteractionOverrideInput } from '@/api/contract'
import { isRealInteractions } from '@/api/hooks/use-interactions'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { useInteractionCheck } from './use-interaction-check'

/** Ghi đè kèm khoá của lần kiểm tra lúc ghi đè — giỏ đổi thì khoá đổi. */
type KeyedOverride = { key: string; value: InteractionOverrideInput }

/**
 * Gộp kiểm tra tương tác + xác nhận thủ công + ghi đè major thành MỘT quyết
 * định cho giỏ: có chặn thanh toán không, và vì sao.
 *
 * BE thật (`interactions`): ghi đè = phiếu duyệt của dược sĩ, BE ký theo ĐÚNG giỏ lúc duyệt → giỏ đổi (kể cả thêm
 * hàng không gây cảnh báo) là phiếu hết hiệu lực. Không kiểm tra được thì cũng phải có dược sĩ duyệt (thủ công) —
 * BE chặn thu tiền nếu thiếu, nên ô "đã kiểm tra thủ công" không đủ.
 */
export function useInteractionGate(drugIds: string[]) {
  const realMode = isRealInteractions()
  const patient = usePatientContextStore((s) => s.patient)
  const check = useInteractionCheck(drugIds, patient)

  // Khoá của lần kiểm tra mà dược sĩ đã tự xác nhận. Đổi giỏ/bối cảnh → khoá
  // đổi → xác nhận cũ tự mất hiệu lực, phải xác nhận lại.
  const [manualKey, setManualKey] = useState<string | null>(null)
  const [rawOverride, setRawOverride] = useState<KeyedOverride | null>(null)
  // Đổi sau mỗi ca bán → dialog ghi đè mount lại, lý do cũ không dính sang ca sau.
  const [saleNo, setSaleNo] = useState(0)

  const override = realMode ? realModeOverride(rawOverride, check) : mockModeOverride(rawOverride, check)

  /** Lý do chặn thanh toán do tương tác; null nếu không chặn. */
  let blocker: string | null = null
  if (check.status === 'checking') {
    blocker = 'Đang kiểm tra tương tác thuốc...'
  } else if (check.status === 'failed') {
    if (realMode && !override) {
      blocker = 'Không kiểm tra được tương tác — cần dược sĩ duyệt (xác nhận đã kiểm tra thủ công)'
    } else if (!realMode && manualKey !== check.key) {
      blocker = 'Không kiểm tra được tương tác — dược sĩ cần xác nhận đã kiểm tra thủ công'
    }
  } else if (check.status === 'ready' && check.majors.length > 0 && !override) {
    blocker = realMode
      ? 'Có cảnh báo tương tác nghiêm trọng — cần dược sĩ duyệt bằng tài khoản của dược sĩ'
      : 'Có cảnh báo tương tác nghiêm trọng — cần dược sĩ/quản lý ghi đè kèm lý do'
  }

  const resetLocal = useCallback(() => {
    setManualKey(null)
    setRawOverride(null)
    setSaleNo((n) => n + 1)
  }, [])

  return {
    realMode,
    check,
    override,
    blocker,
    saleNo,
    manualConfirmed: manualKey === check.key,
    setManualConfirmed: (v: boolean) => setManualKey(v ? check.key : null),
    setOverride: (value: InteractionOverrideInput | null) =>
      setRawOverride(value ? { key: check.key, value } : null),
    resetLocal,
  }
}

type Check = ReturnType<typeof useInteractionCheck>

/** Mock: ghi đè còn hiệu lực khi bao phủ MỌI cảnh báo major hiện tại (đổi giỏ làm có major mới thì mất). */
function mockModeOverride(raw: KeyedOverride | null, check: Check): InteractionOverrideInput | undefined {
  if (!raw || check.status !== 'ready' || check.majors.length === 0) return undefined
  return check.majors.every((w) => raw.value.warningIds.includes(w.id)) ? raw.value : undefined
}

/** BE thật: phiếu duyệt chỉ dùng cho đúng giỏ lúc duyệt (cùng khoá kiểm tra). */
function realModeOverride(raw: KeyedOverride | null, check: Check): InteractionOverrideInput | undefined {
  if (!raw || raw.key !== check.key) return undefined
  if (check.status === 'failed') return raw.value.manual ? raw.value : undefined
  if (check.status !== 'ready' || check.majors.length === 0) return undefined
  return check.majors.every((w) => raw.value.warningIds.includes(w.id)) ? raw.value : undefined
}
