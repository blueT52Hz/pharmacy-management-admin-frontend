import { useState } from 'react'
import { toast } from 'sonner'
import type { Role } from '@/api/contract'
import { useDeleteRole } from '@/api/hooks/use-roles'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReasonField } from '@/components/reason-field'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Role
}

export function RoleDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const deleteRole = useDeleteRole()
  const inUse = currentRow.userCount > 0
  const [reason, setReason] = useState('')
  const close = (v: boolean) => {
    if (!v) setReason('')
    onOpenChange(v)
  }

  const handleConfirm = async () => {
    try {
      await deleteRole.mutateAsync({ code: currentRow.code, reason })
      toast.success(`Đã xoá vai trò ${currentRow.name}`)
      close(false)
    } catch (error) {
      const apiError = getApiError(error)
      toast.error(
        apiError?.message ??
          (apiError?.code === 'ROLE_IN_USE'
            ? 'Vai trò vẫn còn được gán cho người dùng'
            : 'Đã có lỗi xảy ra!')
      )
    }
  }

  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={close}
      handleConfirm={handleConfirm}
      isLoading={deleteRole.isPending}
      className='max-w-md'
      title={`Xoá vai trò ${currentRow.name}?`}
      desc={
        inUse
          ? `Cảnh báo: đang có ${currentRow.userCount} người dùng giữ vai trò này, hệ thống sẽ từ chối xoá cho tới khi gỡ vai trò khỏi họ.`
          : 'Vai trò sẽ bị gỡ khỏi danh sách và không thể dùng được nữa.'
      }
      confirmText='Xoá'
    >
      <ReasonField value={reason} onChange={setReason} disabled={deleteRole.isPending} />
    </ConfirmDialog>
  )
}
