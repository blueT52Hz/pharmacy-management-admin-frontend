import { useState } from 'react'
import { toast } from 'sonner'
import { DISPOSAL_CANCELLABLE_DQG, DQG_LOCKED_TOOLTIP, isDqgLocked, type DisposalSummary, type Session } from '@/api/contract'
import { useCancelDisposal } from '@/api/hooks/use-disposals'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { can, canAccessBranch } from '@/lib/authz'
import { canCompleteDisposal, canCreateDisposal } from '@/lib/disposal-permissions'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'

/** Câu báo lỗi: lỗi API (mock/BE) nguyên văn → `Error` tiếng Việt của payload/hook → câu dự phòng. */
export function disposalErrorMessage(error: unknown, fallback: string): string {
  return getApiError(error)?.message ?? (error instanceof Error && error.message ? error.message : fallback)
}

/** Tooltip nút Huỷ khoá của phiếu đã xác nhận: ưu tiên lý do đã gửi CSDL Dược. */
export const cancelBlockedHint = (d: { dqgLocked?: boolean | null }): string =>
  d.dqgLocked ? DQG_LOCKED_TOOLTIP : CONFIRMED_NO_CANCEL_HINT

/** Tooltip thay cho nút Huỷ ở phiếu đã xác nhận (chế độ BE). */
export const CONFIRMED_NO_CANCEL_HINT = 'Phiếu đã xác nhận không huỷ được - lập phiếu bù'

/**
 * Có hiện nút Huỷ không — cùng luật với handler: phiếu tạm cần quyền tạo;
 * phiếu Hoàn thành cần quyền hoàn thành VÀ DQG chưa ghi nhận.
 * Chế độ BE: quyền `stock-adjustment:cancel`; phiếu đã xác nhận huỷ được (BE đảo bút toán, hoàn tồn về lô).
 */
export function canCancelDisposal(s: Session | null, d: DisposalSummary): boolean {
  if (!s || d.status === 'cancelled' || isDqgLocked(d)) return false
  if (isRealDomain('disposal')) return can(s, 'stock-adjustment:cancel') && canAccessBranch(s, d.branchId)
  if (d.status === 'draft') return canCreateDisposal(s, d)
  return canCompleteDisposal(s, d) && (!d.dqgStatus || (d.dqgStatus !== 'sent' && DISPOSAL_CANCELLABLE_DQG.includes(d.dqgStatus)))
}

/** Hộp xác nhận huỷ dùng chung cho danh sách và trang phiếu. BE: dialog nhập lý do (R10). */
export function useCancelDisposalDialog(onDone?: () => void) {
  const cancel = useCancelDisposal()
  const [doc, setDoc] = useState<DisposalSummary | null>(null)
  const real = isRealDomain('disposal')

  if (real) {
    const dialog = (
      <DocCancelReasonDialog
        open={doc !== null}
        onOpenChange={(o) => !o && setDoc(null)}
        title={`Huỷ phiếu ${doc?.code ?? ''}?`}
        description={doc?.status === 'completed'
          ? 'Tồn kho được hoàn lại đúng các lô đã huỷ.'
          : 'Phiếu đã huỷ không sửa và không hoàn thành được nữa.'}
        isLoading={cancel.isPending}
        onConfirm={async (reason) => {
          if (!doc) return
          try {
            await cancel.mutateAsync({ id: doc.id, reason })
            toast.success(`Đã huỷ phiếu ${doc.code}`)
            onDone?.()
          } catch (error) {
            toast.error(disposalErrorMessage(error, 'Huỷ phiếu thất bại'))
            throw error // giữ dialog mở để thử lại
          }
        }}
      />
    )
    return { request: setDoc, dialog }
  }

  const dialog = (
    <ConfirmDialog
      open={doc !== null}
      onOpenChange={(o) => !o && setDoc(null)}
      destructive
      title={`Huỷ phiếu ${doc?.code ?? ''}?`}
      desc={
        doc?.status === 'completed'
          ? 'Tồn kho được hoàn lại đúng các lô đã huỷ. Phiếu chưa gửi CSDL Dược Quốc gia sẽ không được gửi nữa.'
          : 'Phiếu đã huỷ không sửa và không hoàn thành được nữa.'
      }
      confirmText='Huỷ phiếu'
      cancelBtnText='Không'
      isLoading={cancel.isPending}
      handleConfirm={async () => {
        if (!doc) return
        try {
          await cancel.mutateAsync(doc.id)
          toast.success(`Đã huỷ phiếu ${doc.code}`)
          setDoc(null)
          onDone?.()
        } catch (error) {
          toast.error(disposalErrorMessage(error, 'Huỷ phiếu thất bại'))
        }
      }}
    />
  )
  return { request: setDoc, dialog }
}
