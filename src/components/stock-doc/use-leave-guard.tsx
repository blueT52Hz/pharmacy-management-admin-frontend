import { useRef } from 'react'
import { useBlocker } from '@tanstack/react-router'
import { ConfirmDialog } from '@/components/confirm-dialog'

/**
 * Hỏi trước khi rời trang khi còn thay đổi chưa lưu.
 * - Điều hướng trong app (link, nút ←): modal của app (withResolver) thay cho window.confirm.
 * - Đóng tab / reload: trình duyệt không cho dùng modal riêng → vẫn là hộp beforeunload mặc định.
 * `allowNextLeave()`: gọi ngay trước navigate sau khi lưu/hủy thành công — lúc đó state `dirty`
 * trong closure còn là bản cũ (setState chưa áp) nên cần cờ ref để không chặn nhầm.
 */
export function useLeaveGuard(dirty: boolean, desc: string) {
  const allow = useRef(false)
  const blocker = useBlocker({
    shouldBlockFn: () => {
      if (allow.current) {
        allow.current = false
        return false
      }
      return dirty
    },
    enableBeforeUnload: () => dirty,
    withResolver: true,
  })

  const dialog = (
    <ConfirmDialog
      open={blocker.status === 'blocked'}
      onOpenChange={(open) => !open && blocker.reset?.()}
      destructive
      title='Rời trang khi chưa lưu?'
      desc={desc}
      cancelBtnText='Ở lại'
      confirmText='Rời trang'
      handleConfirm={() => blocker.proceed?.()}
    />
  )

  return { allowNextLeave: () => { allow.current = true }, dialog }
}
