import { useState } from 'react'
import { toast } from 'sonner'
import { useUpdateDqgChainPassword } from '@/api/hooks/use-dqg-connections'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Label } from '@/components/ui/label'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; branchCount: number }

/** Đổi mật khẩu tài khoản cơ sở chính: server đăng nhập lại bằng mật khẩu mới rồi mới lưu. */
export function DqgChainPasswordDialog({ open, onOpenChange, branchCount }: Props) {
  const update = useUpdateDqgChainPassword()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()

  const close = () => {
    setPassword('')
    setError(undefined)
    onOpenChange(false)
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(v) => !v && close()}
      title='Đổi mật khẩu tài khoản cơ sở chính'
      confirmText='Lưu'
      isLoading={update.isPending}
      disabled={!password}
      handleConfirm={() => {
        setError(undefined)
        update.mutate(password, {
          onSuccess: () => {
            toast.success('Đã cập nhật mật khẩu tài khoản cơ sở chính')
            close()
          },
          onError: (e) => setError(getApiError(e)?.message ?? 'Không cập nhật được mật khẩu'),
        })
      }}
      desc={`Thay đổi áp dụng cho cả ${branchCount} chi nhánh kiểu chuỗi đang dùng tài khoản này.`}
    >
      <div className='space-y-2'>
        <Label htmlFor='dqg-chain-password'>Mật khẩu mới (đã đặt trên CSDL Dược)</Label>
        <PasswordInput
          id='dqg-chain-password'
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete='new-password'
        />
        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
    </ConfirmDialog>
  )
}
