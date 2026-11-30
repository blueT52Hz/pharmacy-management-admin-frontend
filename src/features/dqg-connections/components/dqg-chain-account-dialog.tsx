import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import type { DqgChainAccount } from '@/api/contract'
import { useUpdateDqgChainAccount } from '@/api/hooks/use-dqg-connections'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  account: DqgChainAccount
}

/** Mã lỗi BE (1627) khi còn phiếu đã gửi nhưng chưa có kết quả, chặn đổi sang tên đăng nhập khác. */
const CHAIN_ACCOUNT_IN_FLIGHT = ['DQG_CHAIN_ACCOUNT_IN_FLIGHT', '1627']

/**
 * Thay đổi tài khoản cơ sở chính (tên đăng nhập + mật khẩu): server đăng nhập thử
 * rồi mới lưu. Nhập lại đúng tài khoản cũ = chỉ đổi mật khẩu. Lỗi hiện trong dialog.
 */
export function DqgChainAccountDialog({ open, onOpenChange, account }: Props) {
  const update = useUpdateDqgChainAccount()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<{ message: string; inFlight: boolean }>()

  const close = () => {
    setUsername('')
    setPassword('')
    setError(undefined)
    onOpenChange(false)
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(v) => !v && close()}
      title='Thay đổi tài khoản cơ sở chính'
      confirmText='Lưu'
      isLoading={update.isPending}
      disabled={!username.trim() || !password}
      handleConfirm={() => {
        setError(undefined)
        update.mutate(
          { username: username.trim(), password },
          {
            onSuccess: () => {
              toast.success('Đã cập nhật tài khoản cơ sở chính')
              close()
            },
            onError: (e) => {
              const err = getApiError(e)
              setError({
                message: err?.message ?? 'Không cập nhật được tài khoản',
                inFlight: !!err && CHAIN_ACCOUNT_IN_FLIGHT.includes(String(err.code)),
              })
            },
          }
        )
      }}
      desc={`Áp dụng cho cả ${account.branchCount} chi nhánh kiểu chuỗi.`}
    >
      <div className='space-y-3'>
        <p className='text-sm'>
          Đang dùng: <span className='font-mono'>{account.usernameMasked}</span>
        </p>
        <div className='space-y-2'>
          <Label htmlFor='dqg-chain-username'>Tên đăng nhập (mã số thuế)</Label>
          <Input
            id='dqg-chain-username'
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete='off'
          />
        </div>
        <div className='space-y-2'>
          <Label htmlFor='dqg-chain-password'>Mật khẩu</Label>
          <PasswordInput
            id='dqg-chain-password'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete='new-password'
          />
        </div>
        <p className='text-muted-foreground text-xs'>
          Nhập lại đúng tài khoản cũ để chỉ đổi mật khẩu. Đổi sang tài khoản khác: các chi nhánh chuỗi sẽ
          gửi phiếu bằng tài khoản mới, tồn đầu kỳ đã khai ở tài khoản cũ không tự khai lại.
        </p>
        {error && (
          <Alert variant='destructive'>
            <AlertDescription>
              {error.message}
              {error.inFlight && (
                <>
                  {' '}
                  <Link to='/dqg-queue' className='font-medium underline underline-offset-4'>
                    Mở Nhật ký liên thông
                  </Link>
                </>
              )}
            </AlertDescription>
          </Alert>
        )}
      </div>
    </ConfirmDialog>
  )
}
