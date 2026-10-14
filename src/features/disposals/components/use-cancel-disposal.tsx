import { useState } from 'react'
import { toast } from 'sonner'
import { DISPOSAL_CANCELLABLE_DQG, type DisposalSummary, type Session } from '@/api/contract'
import { useCancelDisposal } from '@/api/hooks/use-disposals'
import { getApiError } from '@/lib/get-api-error'
import { canCompleteDisposal, canCreateDisposal } from '@/lib/disposal-permissions'
import { ConfirmDialog } from '@/components/confirm-dialog'

/**
 * Có hiện nút Hủy không — cùng luật với handler: phiếu tạm cần quyền tạo;
 * phiếu Hoàn thành cần quyền hoàn thành VÀ DQG chưa ghi nhận.
 */
export function canCancelDisposal(s: Session | null, d: DisposalSummary): boolean {
  if (!s || d.status === 'cancelled') return false
  if (d.status === 'draft') return canCreateDisposal(s, d)
  return canCompleteDisposal(s, d) && (!d.dqgStatus || DISPOSAL_CANCELLABLE_DQG.includes(d.dqgStatus))
}

/** Hộp xác nhận hủy dùng chung cho danh sách và trang phiếu. */
export function useCancelDisposalDialog(onDone?: () => void) {
  const cancel = useCancelDisposal()
  const [doc, setDoc] = useState<DisposalSummary | null>(null)
  const dialog = (
    <ConfirmDialog
      open={doc !== null}
      onOpenChange={(o) => !o && setDoc(null)}
      destructive
      title={`Hủy phiếu ${doc?.code ?? ''}?`}
      desc={
        doc?.status === 'completed'
          ? 'Tồn kho được hoàn lại đúng các lô đã hủy. Phiếu chưa gửi CSDL Dược Quốc gia sẽ không được gửi nữa.'
          : 'Phiếu đã hủy không sửa và không hoàn thành được nữa.'
      }
      confirmText='Hủy phiếu'
      cancelBtnText='Không'
      isLoading={cancel.isPending}
      handleConfirm={async () => {
        if (!doc) return
        try {
          await cancel.mutateAsync(doc.id)
          toast.success(`Đã hủy phiếu ${doc.code}`)
          setDoc(null)
          onDone?.()
        } catch (error) {
          toast.error(getApiError(error)?.message ?? 'Hủy phiếu thất bại')
        }
      }}
    />
  )
  return { request: setDoc, dialog }
}
