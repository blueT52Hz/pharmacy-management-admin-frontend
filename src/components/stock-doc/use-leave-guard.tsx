import { useEffect, useRef, useState } from 'react'
import { useBlocker } from '@tanstack/react-router'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useRegisterUnsaved } from '@/components/chain-view/unsaved-changes'

/** F5, Ctrl+R, Cmd+R (kể cả Shift = tải lại bỏ cache). */
const isReloadKey = (e: KeyboardEvent) =>
  e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')

/**
 * Hỏi trước khi rời trang khi còn thay đổi chưa lưu — bằng modal của app ở mọi chỗ bắt được:
 * - Điều hướng trong app (link, nút ←): useBlocker withResolver.
 * - Tải lại bằng phím (F5 / Ctrl+R / Cmd+R): chặn phím, hỏi bằng modal, đồng ý → `onReload()` (xoá nháp) rồi reload.
 * - Nút reload của trình duyệt / đóng tab / gõ URL: KHÔNG hỏi (tắt hẳn hộp beforeunload mặc định
 *   của trình duyệt theo yêu cầu) — dữ liệu được giữ bằng bản nháp tự lưu (useDocDraft).
 * `allowNextLeave()`: gọi ngay trước navigate sau khi lưu/huỷ thành công — lúc đó state `dirty`
 * trong closure còn là bản cũ (setState chưa áp) nên cần cờ ref để không chặn nhầm.
 * - Đổi chi nhánh / Toàn chuỗi ở bộ chọn chi nhánh: đăng ký `dirty` vào sổ chung để bộ chọn hỏi xác nhận.
 */
export function useLeaveGuard(dirty: boolean, desc: string, onReload?: () => void) {
  const allow = useRef(false)
  useRegisterUnsaved(dirty)
  const [askReload, setAskReload] = useState(false)
  const blocker = useBlocker({
    shouldBlockFn: () => {
      if (allow.current) {
        allow.current = false
        return false
      }
      return dirty
    },
    enableBeforeUnload: false,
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
          // Đồng ý bỏ thay đổi → bỏ luôn bản nháp tự lưu (khớp câu "sẽ bị bỏ").
          onReload?.()
          window.location.reload()
          return
        }
        blocker.proceed?.()
      }}
    />
  )

  return { allowNextLeave: () => { allow.current = true }, dialog }
}
