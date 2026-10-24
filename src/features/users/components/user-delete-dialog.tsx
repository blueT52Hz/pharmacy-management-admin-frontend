import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useDeleteUser } from '@/api/hooks/use-users'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: User
}

export function UserDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const deleteUser = useDeleteUser()
  const label = currentRow.username ?? currentRow.fullName

  const handleConfirm = async () => {
    try {
      await deleteUser.mutateAsync(currentRow.id)
      toast.success(`Đã xoá ${label}`)
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={deleteUser.isPending}
      className='max-w-md'
      title={`Xoá người dùng ${label}?`}
      desc='Xoá mềm: tài khoản bị thu hồi phiên và không đăng nhập được nữa. Nhật ký thao tác cũ vẫn giữ tên người này.'
      confirmText='Xoá'
    />
  )
}
