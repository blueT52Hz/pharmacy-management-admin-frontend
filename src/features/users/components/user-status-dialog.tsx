import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useSetUserStatus } from '@/api/hooks/use-users'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: User
}

export function UserStatusDialog({ open, onOpenChange, currentRow }: Props) {
  const setStatus = useSetUserStatus()
  const locking = currentRow.isActive

  const handleConfirm = async () => {
    try {
      await setStatus.mutateAsync({ id: currentRow.id, isActive: !locking })
      toast.success(
        locking ? `Đã khoá ${currentRow.username}` : `Đã mở khoá ${currentRow.username}`
      )
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive={locking}
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={setStatus.isPending}
      className='max-w-md'
      title={
        locking
          ? `Khoá tài khoản ${currentRow.username}?`
          : `Mở khoá ${currentRow.username}?`
      }
      desc={
        locking
          ? 'Người dùng sẽ bị đăng xuất ở lần thao tác kế tiếp và không đăng nhập lại được.'
          : 'Người dùng đăng nhập lại được.'
      }
      confirmText={locking ? 'Khoá' : 'Mở khoá'}
    />
  )
}
