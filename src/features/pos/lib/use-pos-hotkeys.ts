import { useEffect, useRef } from 'react'

type Handlers = {
  /** F3: về ô tìm hàng hóa. */
  onSearch: () => void
  /** F4: chọn khách hàng. */
  onCustomer: () => void
  /** F8: nhập tiền khách đưa. */
  onCustomerPaid: () => void
  /** F9: thanh toán. */
  onPay: () => void
}

/** Phím tắt màn bán hàng theo KiotViet (F3, F4, F8, F9). Chặn mặc định của trình duyệt (F3 = tìm trang). */
export function usePosHotkeys(handlers: Handlers) {
  // Giữ bản mới nhất trong ref để listener chỉ gắn một lần.
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, keyof Handlers> = {
        F3: 'onSearch',
        F4: 'onCustomer',
        F8: 'onCustomerPaid',
        F9: 'onPay',
      }
      const action = map[e.key]
      if (!action) return
      e.preventDefault()
      ref.current[action]()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
