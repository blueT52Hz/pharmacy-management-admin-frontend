import { useEffect, useRef, useState } from 'react'
import { useBlocker } from '@tanstack/react-router'
import { ConfirmDialog } from '@/components/confirm-dialog'

/** F5, Ctrl+R, Cmd+R (kể cả Shift = tải lại bỏ cache). */
const isReloadKey = (e: KeyboardEvent) =>
  e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')

/**
 * Hỏi trước khi rời trang khi còn thay đổi chưa lưu — bằng modal của app ở mọi chỗ bắt được:
 * - Điều hướng trong app (link, nút ←): useBlocker withResolver.
 * - Tải lại bằng phím (F5 / Ctrl+R / Cmd+R): chặn phím, hỏi bằng modal, đồng ý mới reload.
 * - Nút reload của trình duyệt / đóng tab / gõ URL: trình duyệt KHÔNG cho modal riêng
 *   → vẫn là hộp beforeunload mặc định (giới hạn của trình duyệt, không tránh được).
 * `allowNextLeave()`: gọi ngay trước navigate sau khi lưu/hủy thành công — lúc đó state `dirty`
 * trong closure còn là bản cũ (setState chưa áp) nên cần cờ ref để không chặn nhầm.
 */
export function useLeaveGuard(dirty: boolean, desc: string) {
  const allow = useRef(false)
  // Đã đồng ý tải lại qua modal → tắt hộp beforeunload để không hỏi lần hai.
  const reloading = useRef(false)
  const [askReload, setAskReload] = useState(false)
  const blocker = useBlocker({
    shouldBlockFn: () => {
      if (allow.current) {
        allow.current = false
        return false
      }
      return dirty
    },
    enableBeforeUnload: () => dirty && !reloading.current,
    withResolver: true,
  })

  useEffect(() => {
    if (!dirty) return
    const onKey = (e: KeyboardEvent) => {
      if (!isReloadKey(e)) return
      e.preventDefault()
      setAskReload(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dirty])

  const dialog = (
    <ConfirmDialog
      open={blocker.status === 'blocked' || askReload}
      onOpenChange={(open) => {
        if (open) return
        setAskReload(false)
        blocker.reset?.()
      }}
      destructive
      title={askReload ? 'Tải lại trang khi chưa lưu?' : 'Rời trang khi chưa lưu?'}
      desc={desc}
      cancelBtnText='Ở lại'
      confirmText={askReload ? 'Tải lại' : 'Rời trang'}
      handleConfirm={() => {
        if (askReload) {
          reloading.current = true
          window.location.reload()
          return
        }
        blocker.proceed?.()
      }}
    />
  )

  return { allowNextLeave: () => { allow.current = true }, dialog }
}
