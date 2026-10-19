import { toast } from 'sonner'
import type { Role } from '@/api/contract'
import { useDeleteRole } from '@/api/hooks/use-roles'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Role
}

export function RoleDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const deleteRole = useDeleteRole()
  const inUse = currentRow.userCount > 0

  const handleConfirm = async () => {
    try {
      await deleteRole.mutateAsync(currentRow.code)
      toast.success(`Đã xoá vai trò ${currentRow.name}`)
      onOpenChange(false)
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
      onOpenChange={onOpenChange}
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
    />
  )
}
