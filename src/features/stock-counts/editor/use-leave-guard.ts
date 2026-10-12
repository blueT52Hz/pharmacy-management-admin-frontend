import { useRef } from 'react'
import { useBlocker } from '@tanstack/react-router'

/**
 * Hỏi trước khi rời trang khi còn thay đổi chưa lưu (link, nút ←, đóng tab/reload).
 * `allowNextLeave()`: gọi ngay trước navigate sau khi lưu thành công — lúc đó state `dirty`
 * trong closure còn là bản cũ (setState chưa áp) nên cần cờ ref để không chặn nhầm.
 */
export function useLeaveGuard(dirty: boolean) {
  const allow = useRef(false)
  useBlocker({
    shouldBlockFn: () => {
      if (allow.current) {
        allow.current = false
        return false
      }
      return dirty && !window.confirm('Phiếu kiểm kho có thay đổi chưa lưu. Rời trang và bỏ các thay đổi?')
    },
    enableBeforeUnload: () => dirty,
  })
  return { allowNextLeave: () => { allow.current = true } }
}
