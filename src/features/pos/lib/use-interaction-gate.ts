import { useCallback, useState } from 'react'
import type { InteractionOverrideInput, InteractionWarning } from '@/api/contract'
import { isRealInteractions } from '@/api/hooks/use-interactions'
import { useCartStore } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'
import { approvalKeyOf, toOverride, type CartApproval } from './interaction-approvals'
import { useCartApprovals } from './use-cart-approvals'
import { useInteractionCheck } from './use-interaction-check'

/** Ghi đè (mock) kèm khoá của lần kiểm tra lúc ghi đè. */
type KeyedOverride = { key: string; value: InteractionOverrideInput }

/**
 * Gộp kiểm tra tương tác + xác nhận thủ công + duyệt cặp nghiêm trọng thành MỘT quyết định cho giỏ: có chặn thanh
 * toán không, và vì sao.
 *
 * BE thật (`interactions`): duyệt theo từng cặp, mỗi lần duyệt một phiếu BE ký (lưu theo hoá đơn trong cart-store).
 * Không kiểm tra được thì phải có phiếu duyệt thủ công cho ĐÚNG giỏ — BE chặn thu tiền nếu thiếu, nên ô "đã kiểm tra
 * thủ công" không đủ. Mock: một lần ghi đè cho cả giỏ như trước.
 */
export function useInteractionGate(lines: { drugId: string; forWhom?: string }[]) {
  const realMode = isRealInteractions()
  const patient = usePatientContextStore((s) => s.patient)
  const check = useInteractionCheck(lines, patient)
  const approvals = useCartApprovals(check, realMode)

  // Khoá của lần kiểm tra mà dược sĩ đã tự xác nhận. Đổi giỏ/bối cảnh → khoá
  // đổi → xác nhận cũ tự mất hiệu lực, phải xác nhận lại.
  const [manualKey, setManualKey] = useState<string | null>(null)
  const [rawOverride, setRawOverride] = useState<KeyedOverride | null>(null)
  // Đổi sau mỗi ca bán → dialog duyệt mount lại, lý do cũ không dính sang ca sau.
  const [saleNo, setSaleNo] = useState(0)

  const mockOverride = realMode ? undefined : mockModeOverride(rawOverride, check)
  const approvalOf = (w: InteractionWarning): CartApproval | undefined =>
    approvals.find((a) => a.keys.includes(approvalKeyOf(w)))
  const isApproved = (w: InteractionWarning) => (realMode ? !!approvalOf(w) : !!mockOverride)
  const pending = check.majors.filter((w) => !isApproved(w))
  const manualApproval = approvals.find((a) => a.manualKey === check.key)

  let override = mockOverride
  if (realMode && check.status === 'failed' && manualApproval) {
    // Gửi cả phiếu theo cặp còn hạn: lúc thu tiền BE tra lại được thì vẫn cần chúng (thiếu → 1804).
    override = toOverride(approvals.filter((a) => !a.manualKey || a.manualKey === check.key), [])
  } else if (realMode && check.status === 'ready' && check.majors.length > 0 && pending.length === 0) {
    const used = approvals.filter((a) => check.majors.some((w) => approvalOf(w) === a))
    override = toOverride(used, check.majors)
  }

  /** Lý do chặn thanh toán do tương tác; null nếu không chặn. */
  let blocker: string | null = null
  if (check.status === 'checking') {
    blocker = 'Đang kiểm tra tương tác thuốc...'
  } else if (check.status === 'failed') {
    if (realMode && !override) {
      blocker = 'Không kiểm tra được tương tác - cần dược sĩ duyệt (xác nhận đã kiểm tra thủ công)'
    } else if (!realMode && manualKey !== check.key) {
      blocker = 'Không kiểm tra được tương tác - dược sĩ cần xác nhận đã kiểm tra thủ công'
    }
  } else if (check.status === 'ready' && pending.length > 0) {
    blocker = `Còn ${pending.length} cặp tương tác nghiêm trọng chưa được duyệt`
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
    /** Cặp nghiêm trọng chưa duyệt. */
    pending,
    /** Thanh toán đang vướng đúng chỗ giải quyết được bằng hộp duyệt. */
    needsApproval: (check.status === 'ready' && pending.length > 0) || (realMode && check.status === 'failed' && !override),
    approvalOf,
    isApproved,
    addApproval: (a: CartApproval) => {
      const cart = useCartStore.getState()
      cart.patch({ interactionApprovals: [...(cart.interactionApprovals ?? []), a] })
    },
    saleNo,
    manualConfirmed: manualKey === check.key,
    setManualConfirmed: (v: boolean) => setManualKey(v ? check.key : null),
    /** Chỉ chế độ mock. */
    setOverride: (value: InteractionOverrideInput | null) =>
      setRawOverride(value ? { key: check.key, value } : null),
    resetLocal,
  }
}

export type InteractionGate = ReturnType<typeof useInteractionGate>

type Check = ReturnType<typeof useInteractionCheck>

/** Mock: ghi đè còn hiệu lực khi bao phủ MỌI cảnh báo major hiện tại (đổi giỏ làm có major mới thì mất). */
function mockModeOverride(raw: KeyedOverride | null, check: Check): InteractionOverrideInput | undefined {
  if (!raw || check.status !== 'ready' || check.majors.length === 0) return undefined
  return check.majors.every((w) => raw.value.warningIds.includes(w.id)) ? raw.value : undefined
}
