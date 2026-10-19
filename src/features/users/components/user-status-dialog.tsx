import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useUpdateUser } from '@/api/hooks/use-users'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: User
}

/** Khoá / mở khoá = PATCH status. BE thu hồi phiên khi khoá. */
export function UserStatusDialog({ open, onOpenChange, currentRow }: Props) {
  const update = useUpdateUser()
  const locking = currentRow.status === 'ACTIVE'
  const label = currentRow.username ?? currentRow.fullName

  const handleConfirm = async () => {
    try {
      await update.mutateAsync({
        id: currentRow.id,
        input: { status: locking ? 'INACTIVE' : 'ACTIVE' },
      })
      toast.success(locking ? `Đã khoá ${label}` : `Đã mở khoá ${label}`)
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
      isLoading={update.isPending}
      className='max-w-md'
      title={locking ? `Khoá tài khoản ${label}?` : `Mở khoá ${label}?`}
      desc={
        locking
          ? 'Người dùng bị thu hồi phiên đăng nhập và không đăng nhập lại được.'
          : 'Người dùng đăng nhập lại được.'
      }
      confirmText={locking ? 'Khoá' : 'Mở khoá'}
    />
  )
}
