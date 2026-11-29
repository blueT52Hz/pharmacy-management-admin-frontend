import { useState } from 'react'
import { toast } from 'sonner'
import { INTERNAL_USE_CANCELLABLE_DQG, isDqgLocked, type InternalUseSummary, type Session } from '@/api/contract'
import { useCancelInternalUse } from '@/api/hooks/use-internal-uses'
import { isRealDomain } from '@/api/real-domains'
import { can, canAccessBranch } from '@/lib/authz'
import { getApiError } from '@/lib/get-api-error'
import { canCompleteInternalUse, canCreateInternalUse } from '@/lib/internal-use-permissions'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'

/**
 * Có hiện nút Huỷ không — cùng luật với handler: phiếu tạm cần quyền tạo;
 * phiếu Hoàn thành cần quyền hoàn thành VÀ DQG chưa ghi nhận.
 * Chế độ BE: quyền `stock-adjustment:cancel`; phiếu đã xác nhận huỷ được (BE đảo bút toán, hoàn tồn về lô).
 */
export function canCancelInternalUse(s: Session | null, d: InternalUseSummary): boolean {
  if (!s || d.status === 'cancelled' || isDqgLocked(d)) return false
  if (isRealDomain('internal-use')) return can(s, 'stock-adjustment:cancel') && canAccessBranch(s, d.branchId)
  if (d.status === 'draft') return canCreateInternalUse(s, d)
  return canCompleteInternalUse(s, d) && (!d.dqgStatus || (d.dqgStatus !== 'sent' && INTERNAL_USE_CANCELLABLE_DQG.includes(d.dqgStatus)))
}

/** Hộp xác nhận huỷ dùng chung cho danh sách và trang phiếu. BE: dialog nhập lý do (bắt buộc ≤500). */
export function useCancelInternalUseDialog(onDone?: () => void) {
  const cancel = useCancelInternalUse()
  const [doc, setDoc] = useState<InternalUseSummary | null>(null)

  if (isRealDomain('internal-use')) {
    const dialog = (
      <DocCancelReasonDialog
        open={doc !== null}
        onOpenChange={(o) => !o && setDoc(null)}
        title={`Huỷ phiếu ${doc?.code ?? ''}?`}
        description={doc?.status === 'completed'
          ? 'Tồn kho được hoàn lại đúng các lô đã xuất.'
          : 'Phiếu nháp đã huỷ không xác nhận được nữa.'}
        isLoading={cancel.isPending}
        onConfirm={async (reason) => {
          if (!doc) return
          try {
            await cancel.mutateAsync({ id: doc.id, reason })
          } catch (error) {
            // Lỗi BE toast nguyên câu; ném lại để dialog giữ mở.
            toast.error(getApiError(error)?.message ?? (error instanceof Error ? error.message : 'Huỷ phiếu thất bại'))
            throw error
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
          ? 'Tồn kho được hoàn lại đúng các lô đã xuất. Phiếu chưa gửi CSDL Dược Quốc gia sẽ không được gửi nữa.'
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
          toast.error(getApiError(error)?.message ?? 'Huỷ phiếu thất bại')
        }
      }}
    />
  )
  return { request: setDoc, dialog }
}
