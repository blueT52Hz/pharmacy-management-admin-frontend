import { useState } from 'react'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchStore, useChainViewActive } from '@/stores/branch-store'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { preserveDraftsOnModeSwitch, useHasUnsavedChanges } from './unsaved-changes'

/** Đích chuyển: một chi nhánh cụ thể hoặc Toàn chuỗi. */
export type BranchScopeTarget = { kind: 'branch'; id: string } | { kind: 'all' }

/**
 * Đổi phạm vi làm việc (chi nhánh / Toàn chuỗi) — dùng chung cho bộ chọn chi nhánh và cổng chặn.
 * Màn đang có thay đổi chưa lưu (editor phiếu, qua `useLeaveGuard`) → hỏi xác nhận trước. Sang Toàn chuỗi thì editor
 * bị thay bằng cổng chặn: bản nháp được GIỮ trên máy (xem `preserveDraftsOnModeSwitch`), chọn lại đúng chi nhánh là
 * mở tiếp. Chọn chi nhánh luôn tắt Toàn chuỗi.
 */
export function useBranchScopeSwitch() {
  const userId = useAuthStore((s) => s.auth.session?.user.id)
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  const selectBranch = useBranchStore((s) => s.selectBranch)
  const enterChainView = useBranchStore((s) => s.enterChainView)
  const exitChainView = useBranchStore((s) => s.exitChainView)
  const chain = useChainViewActive()
  const hasUnsaved = useHasUnsavedChanges()
  const [pending, setPending] = useState<BranchScopeTarget | null>(null)

  const isCurrent = (t: BranchScopeTarget) => (t.kind === 'all' ? chain : !chain && t.id === selectedBranchId)

  const apply = (t: BranchScopeTarget) => {
    if (t.kind === 'all') {
      if (!userId) return
      preserveDraftsOnModeSwitch()
      enterChainView(userId)
      return
    }
    selectBranch(t.id)
    exitChainView()
  }

  const request = (t: BranchScopeTarget) => {
    if (isCurrent(t)) return
    if (hasUnsaved) setPending(t)
    else apply(t)
  }

  const dialog = (
    <ConfirmDialog
      open={pending !== null}
      onOpenChange={(open) => !open && setPending(null)}
      title={pending?.kind === 'all' ? 'Chuyển sang Toàn chuỗi khi chưa lưu?' : 'Đổi chi nhánh khi chưa lưu?'}
      desc={
        pending?.kind === 'all'
          ? 'Màn đang mở có thay đổi chưa lưu và không dùng được ở Toàn chuỗi. Bản nháp được giữ trên máy này - chọn lại đúng chi nhánh để mở tiếp.'
          : 'Màn đang mở có thay đổi chưa lưu. Phiếu đang sửa vẫn thuộc chi nhánh lúc mở; hãy lưu trước khi làm việc ở chi nhánh khác.'
      }
      cancelBtnText='Ở lại'
      confirmText={pending?.kind === 'all' ? 'Chuyển Toàn chuỗi' : 'Đổi chi nhánh'}
      handleConfirm={() => {
        if (pending) apply(pending)
        setPending(null)
      }}
    />
  )

  return { request, isCurrent, dialog }
}
