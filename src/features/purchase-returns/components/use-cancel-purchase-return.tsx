import { useState } from 'react'
import { toast } from 'sonner'
import { DISPOSAL_CANCELLABLE_DQG, type PurchaseReturnSummary, type Session } from '@/api/contract'
import { useCancelPurchaseReturn } from '@/api/hooks/use-purchase-returns'
import { getApiError } from '@/lib/get-api-error'
import { canWritePurchaseReturn } from '@/lib/purchase-return-permissions'
import { ConfirmDialog } from '@/components/confirm-dialog'

/** Cùng luật với handler: có quyền ghi; phiếu đã trả thì DQG phải chưa ghi nhận. */
export function canCancelPurchaseReturn(s: Session | null, d: PurchaseReturnSummary): boolean {
  if (!s || d.status === 'cancelled' || !canWritePurchaseReturn(s, d)) return false
  return d.status === 'draft' || !d.dqgStatus || DISPOSAL_CANCELLABLE_DQG.includes(d.dqgStatus)
}

/** Hộp xác nhận hủy dùng chung cho danh sách và editor. */
export function useCancelPurchaseReturnDialog(onDone?: () => void) {
  const cancel = useCancelPurchaseReturn()
  const [doc, setDoc] = useState<PurchaseReturnSummary | null>(null)
  const dialog = (
    <ConfirmDialog
      open={doc !== null}
      onOpenChange={(o) => !o && setDoc(null)}
      destructive
      title={`Hủy phiếu ${doc?.code ?? ''}?`}
      desc={
        doc?.status === 'completed'
          ? 'Tồn kho được hoàn lại đúng các lô đã trả, công nợ NCC tính lại. Phiếu chưa gửi CSDL Dược Quốc gia sẽ không được gửi nữa.'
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
