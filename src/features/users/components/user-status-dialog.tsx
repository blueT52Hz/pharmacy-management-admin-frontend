import { useState } from 'react'
import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useUpdateUser } from '@/api/hooks/use-users'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReasonField } from '@/components/reason-field'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: User
}

/** Khoá / mở khoá = PATCH status (+ lý do tuỳ chọn ghi nhật ký). BE đăng xuất người đó khỏi mọi thiết bị khi khoá. */
export function UserStatusDialog({ open, onOpenChange, currentRow }: Props) {
  const update = useUpdateUser()
  const locking = currentRow.status === 'ACTIVE'
  const label = currentRow.username ?? currentRow.fullName
  const [reason, setReason] = useState('')
  const close = (v: boolean) => {
    if (!v) setReason('')
    onOpenChange(v)
  }

  const handleConfirm = async () => {
    try {
      await update.mutateAsync({
        id: currentRow.id,
        input: { status: locking ? 'INACTIVE' : 'ACTIVE', reason: reason.trim() || undefined },
      })
      toast.success(locking ? `Đã khoá ${label}` : `Đã mở khoá ${label}`)
      close(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive={locking}
      open={open}
      onOpenChange={close}
      handleConfirm={handleConfirm}
      isLoading={update.isPending}
      className='max-w-md'
      title={locking ? `Khoá tài khoản ${label}?` : `Mở khoá ${label}?`}
      desc={
        locking ? (
          <>
            Người dùng <strong>bị đăng xuất ngay khỏi mọi thiết bị đang dùng</strong> và không đăng nhập lại được
            cho tới khi mở khoá.
          </>
        ) : (
          'Người dùng đăng nhập lại được.'
        )
      }
      confirmText={locking ? 'Khoá' : 'Mở khoá'}
    >
      <ReasonField value={reason} onChange={setReason} disabled={update.isPending} />
    </ConfirmDialog>
  )
}
