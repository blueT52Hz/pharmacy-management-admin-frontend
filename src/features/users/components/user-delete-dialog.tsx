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

  const handleConfirm = async () => {
    try {
      await deleteUser.mutateAsync(currentRow.id)
      toast.success(`Đã xoá ${currentRow.username}`)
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
      title={`Xoá người dùng ${currentRow.username}?`}
      desc='Tài khoản bị xoá vĩnh viễn. Nhật ký thao tác cũ vẫn giữ tên người này.'
      confirmText='Xoá'
    />
  )
}
