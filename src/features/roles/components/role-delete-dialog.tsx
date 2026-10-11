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
      await deleteRole.mutateAsync(currentRow.id)
      toast.success(`Đã xoá vai trò ${currentRow.name}`)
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
      isLoading={deleteRole.isPending}
      disabled={inUse}
      className='max-w-md'
      title={`Xoá vai trò ${currentRow.name}?`}
      desc={
        inUse
          ? `Đang có ${currentRow.userCount} người dùng giữ vai trò này. Gỡ vai trò khỏi họ trước khi xoá.`
          : 'Thao tác không thể hoàn tác.'
      }
      confirmText='Xoá'
    />
  )
}
