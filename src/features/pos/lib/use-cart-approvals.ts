import { useEffect, useState } from 'react'
import { useCartStore } from '@/stores/cart-store'
import { approvalKeyOf, pruneApprovals, type CartApproval } from './interaction-approvals'
import type { InteractionCheck } from './use-interaction-check'

const NONE: CartApproval[] = []

/**
 * Phiếu duyệt còn dùng được của hoá đơn đang mở. Phiếu hết hạn 10 phút thì bỏ, trừ phiếu đã nằm trong đơn PENDING
 * (đơn đã lưu bản duyệt rồi). Cặp biến mất khỏi giỏ thì xoá khỏi phiếu.
 */
export function useCartApprovals(check: InteractionCheck, realMode: boolean): CartApproval[] {
  const approvals = useCartStore((s) => s.interactionApprovals) ?? NONE
  // Chỉ khi giỏ còn đúng như lúc lập/sửa đơn PENDING: đã sửa giỏ thì phiếu phải gửi lại, hết hạn là không dùng được.
  const pendingTokens = useCartStore((s) => {
    const snap = s.bePending?.snap
    const unchanged =
      snap && snap.lines === s.lines && snap.customerId === s.customerId && snap.note === s.note &&
      snap.priceBookId === s.priceBookId
    return unchanged ? snap.override?.approvalTokens : undefined
  })
  const patch = useCartStore((s) => s.patch)
  const [now, setNow] = useState(() => Date.now())

  // Hẹn giờ tới hạn gần nhất để cặp hết hạn tự về "chưa duyệt".
  useEffect(() => {
    const next = Math.min(...approvals.map((a) => a.expiresAt).filter((t) => t > now))
    if (!Number.isFinite(next)) return
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()))
    return () => clearTimeout(timer)
  }, [approvals, now])

  useEffect(() => {
    if (!realMode || approvals.length === 0) return
    if (check.status === 'empty') {
      patch({ interactionApprovals: undefined })
    } else if (check.status === 'ready') {
      const next = pruneApprovals(approvals, new Set(check.warnings.map(approvalKeyOf)))
      if (next !== approvals) patch({ interactionApprovals: next })
    }
  }, [realMode, approvals, check.status, check.warnings, patch])

  return approvals.filter((a) => a.expiresAt > now || pendingTokens?.includes(a.token))
}
