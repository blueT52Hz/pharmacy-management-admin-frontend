import { useState } from 'react'
import { toast } from 'sonner'
import { INTERNAL_USE_CANCELLABLE_DQG, type InternalUseSummary, type Session } from '@/api/contract'
import { useCancelInternalUse } from '@/api/hooks/use-internal-uses'
import { getApiError } from '@/lib/get-api-error'
import { canCompleteInternalUse, canCreateInternalUse } from '@/lib/internal-use-permissions'
import { ConfirmDialog } from '@/components/confirm-dialog'

/**
 * Có hiện nút Hủy không — cùng luật với handler: phiếu tạm cần quyền tạo;
 * phiếu Hoàn thành cần quyền hoàn thành VÀ DQG chưa ghi nhận.
 */
export function canCancelInternalUse(s: Session | null, d: InternalUseSummary): boolean {
  if (!s || d.status === 'cancelled') return false
  if (d.status === 'draft') return canCreateInternalUse(s, d)
  return canCompleteInternalUse(s, d) && (!d.dqgStatus || INTERNAL_USE_CANCELLABLE_DQG.includes(d.dqgStatus))
}

/** Hộp xác nhận hủy dùng chung cho danh sách và trang phiếu. */
export function useCancelInternalUseDialog(onDone?: () => void) {
  const cancel = useCancelInternalUse()
  const [doc, setDoc] = useState<InternalUseSummary | null>(null)
  const dialog = (
    <ConfirmDialog
      open={doc !== null}
      onOpenChange={(o) => !o && setDoc(null)}
      destructive
      title={`Hủy phiếu ${doc?.code ?? ''}?`}
      desc={
        doc?.status === 'completed'
          ? 'Tồn kho được hoàn lại đúng các lô đã xuất. Phiếu chưa gửi CSDL Dược Quốc gia sẽ không được gửi nữa.'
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
