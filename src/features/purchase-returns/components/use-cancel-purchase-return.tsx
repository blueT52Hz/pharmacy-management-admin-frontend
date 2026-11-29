import { useState } from 'react'
import { toast } from 'sonner'
import { DISPOSAL_CANCELLABLE_DQG, isDqgLocked, type PurchaseReturnSummary, type Session } from '@/api/contract'
import { useCancelPurchaseReturn } from '@/api/hooks/use-purchase-returns'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { can } from '@/lib/authz'
import { canWritePurchaseReturn } from '@/lib/purchase-return-permissions'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'

/**
 * Cùng luật với handler: có quyền ghi; phiếu đã trả thì DQG phải chưa ghi nhận.
 * BE: chỉ huỷ được phiếu nháp (đã xác nhận → BE 1701).
 */
export function canCancelPurchaseReturn(s: Session | null, d: PurchaseReturnSummary): boolean {
  if (!s || d.status === 'cancelled' || isDqgLocked(d) || !canWritePurchaseReturn(s, d)) return false
  // BE: phiếu đã trả huỷ được (BE đảo bút toán, hoàn tồn về lô).
  if (isRealDomain('purchase-return')) return can(s, 'stock-adjustment:cancel')
  return d.status === 'draft' || !d.dqgStatus || (d.dqgStatus !== 'sent' && DISPOSAL_CANCELLABLE_DQG.includes(d.dqgStatus))
}

/** Hộp xác nhận huỷ dùng chung cho danh sách và editor. BE: hỏi lý do huỷ (bắt buộc ≤500). */
export function useCancelPurchaseReturnDialog(onDone?: () => void) {
  const cancel = useCancelPurchaseReturn()
  const [doc, setDoc] = useState<PurchaseReturnSummary | null>(null)
  const fail = (error: unknown) =>
    toast.error(getApiError(error)?.message ?? (error instanceof Error && error.message ? error.message : 'Huỷ phiếu thất bại'))

  if (isRealDomain('purchase-return')) {
    const dialog = (
      <DocCancelReasonDialog
        open={doc !== null}
        onOpenChange={(o) => !o && setDoc(null)}
        title={`Huỷ phiếu ${doc?.code ?? ''}?`}
        description='Phiếu đã huỷ không sửa và không hoàn thành được nữa. Chỉ huỷ được phiếu nháp.'
        isLoading={cancel.isPending}
        onConfirm={async (reason) => {
          if (!doc) return
          try {
            await cancel.mutateAsync({ id: doc.id, reason })
          } catch (error) {
            fail(error)
            throw error // giữ hộp mở để sửa lý do / thử lại
          }
          toast.success(`Đã huỷ phiếu ${doc.code}`)
          setDoc(null)
          onDone?.()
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
          ? 'Tồn kho được hoàn lại đúng các lô đã trả, công nợ NCC tính lại. Phiếu chưa gửi CSDL Dược Quốc gia sẽ không được gửi nữa.'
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
          fail(error)
        }
      }}
    />
  )
  return { request: setDoc, dialog }
}
