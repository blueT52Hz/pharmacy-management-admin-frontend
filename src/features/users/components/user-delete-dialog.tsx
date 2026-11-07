import { useState } from 'react'
import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useDeleteUser } from '@/api/hooks/use-users'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReasonField } from '@/components/reason-field'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: User
}

export function UserDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const deleteUser = useDeleteUser()
  const label = currentRow.username ?? currentRow.fullName
  const [reason, setReason] = useState('')
  const close = (v: boolean) => {
    if (!v) setReason('')
    onOpenChange(v)
  }

  const handleConfirm = async () => {
    try {
      await deleteUser.mutateAsync({ id: currentRow.id, reason })
      toast.success(`Đã xoá ${label}`)
      close(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={close}
      handleConfirm={handleConfirm}
      isLoading={deleteUser.isPending}
      className='max-w-md'
      title={`Xoá người dùng ${label}?`}
      desc={
        <>
          Xoá mềm: tài khoản không đăng nhập được nữa và{' '}
          <strong>bị đăng xuất ngay khỏi mọi thiết bị đang dùng</strong>. Nhật ký thao tác cũ vẫn giữ tên người này.
        </>
      }
      confirmText='Xoá'
    >
      <ReasonField value={reason} onChange={setReason} disabled={deleteUser.isPending} />
    </ConfirmDialog>
  )
}
