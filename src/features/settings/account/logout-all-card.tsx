import { useState } from 'react'
import { toast } from 'sonner'
import { useLogoutAll } from '@/api/hooks/use-account'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useEndSession } from './use-end-session'

export function LogoutAllCard() {
  const [open, setOpen] = useState(false)
  const endSession = useEndSession()
  const { mutate, isPending } = useLogoutAll()

  const handleConfirm = () =>
    mutate(undefined, {
      onSuccess: () => {
        setOpen(false)
        toast.success('Đã đăng xuất khỏi mọi thiết bị')
        void endSession()
      },
      onError: (error) =>
        toast.error(getApiError(error)?.message ?? 'Không đăng xuất được'),
    })

  return (
    <div data-tour='settings-account-logout-all' className='space-y-3'>
      <div>
        <h4 className='text-sm font-medium'>Đăng xuất khỏi mọi thiết bị</h4>
        <p className='text-sm text-muted-foreground'>
          Thu hồi toàn bộ phiên đăng nhập của bạn, kể cả thiết bị này.
        </p>
      </div>
      <Button variant='destructive' onClick={() => setOpen(true)}>
        Đăng xuất khỏi mọi thiết bị
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title='Đăng xuất khỏi mọi thiết bị'
        desc='Mọi thiết bị đang đăng nhập, kể cả thiết bị này, sẽ bị đăng xuất. Bạn cần đăng nhập lại.'
        confirmText='Đăng xuất tất cả'
        destructive
        isLoading={isPending}
        handleConfirm={handleConfirm}
        className='sm:max-w-sm'
      />
    </div>
  )
}
