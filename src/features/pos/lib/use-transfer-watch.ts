import { useEffect, useRef } from 'react'
import { checkTransferOrder, useRefreshAfterSale, type TransferOrderState } from '@/api/hooks/use-sales-orders'
import type { BePendingOrder } from '@/stores/cart-store'

const POLL_MS = 3000

export type SettledTransfer = Exclude<TransferOrderState, { status: 'PENDING' }>

/**
 * Hỏi trạng thái đơn đang chờ chuyển khoản của hoá đơn đang mở (kể cả khi đã đóng hộp QR): webhook ngân hàng thu
 * tiền ở BE, màn bán chỉ biết qua việc đọc lại đơn. Lỗi mạng thì hỏi lại ở nhịp sau.
 */
export function useTransferWatch(
  pending: BePendingOrder | null,
  paused: boolean,
  onSettled: (order: BePendingOrder, state: SettledTransfer) => void
) {
  const refresh = useRefreshAfterSale()
  // Callback và đơn đổi mỗi lần render: giữ bản mới nhất, không dựng lại bộ hẹn giờ.
  const latest = useRef({ pending, onSettled, refresh })
  useEffect(() => {
    latest.current = { pending, onSettled, refresh }
  })
  const watchedId = pending?.transfer ? pending.id : undefined

  useEffect(() => {
    if (!watchedId || paused) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      const order = latest.current.pending
      if (!order || order.id !== watchedId) return
      try {
        const state = await checkTransferOrder(watchedId, order.snap.customerId)
        if (stopped) return
        if (state.status !== 'PENDING') {
          void latest.current.refresh()
          latest.current.onSettled(order, state)
          return
        }
      } catch (error) {
        console.warn('[pos] chưa hỏi được trạng thái đơn chuyển khoản', error)
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS)
    }
    timer = setTimeout(tick, POLL_MS)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [watchedId, paused])
}
