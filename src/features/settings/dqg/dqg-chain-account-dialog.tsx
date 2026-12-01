import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  DQG_ERROR_CHAIN_ACCOUNT_IN_FLIGHT,
  maskDqgUsername,
  type DqgChainAccount,
} from '@/api/contract'
import {
  useTestDqgChainLogin,
  useUpdateDqgChainAccount,
} from '@/api/hooks/use-dqg-connections'
import { getApiError } from '@/lib/get-api-error'
import { PasswordInput } from '@/components/password-input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Có = đang đổi tài khoản / mật khẩu; không = nhập lần đầu. */
  account?: DqgChainAccount | null
}

type Mode = 'password' | 'switch'
type TestState = { ok: true } | { ok: false; message: string }
type SaveError = { message: string; inFlight: boolean }

/**
 * Nhập / đổi tài khoản CSDL Dược của chuỗi (một tài khoản dùng chung mọi chi nhánh).
 * FE chỉ biết tên đăng nhập đã che nên người dùng chọn rõ: chỉ đổi mật khẩu (tên nhập phải khớp
 * mẫu che, tránh BE hiểu nhầm là đổi tài khoản) hoặc đổi sang tài khoản khác (cảnh báo + xác nhận).
 */
export function DqgChainAccountDialog({ open, onOpenChange, account }: Props) {
  const update = useUpdateDqgChainAccount()
  const test = useTestDqgChainLogin()
  const hasAccount = !!account
  const [mode, setMode] = useState<Mode>('password')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [testState, setTestState] = useState<TestState>()
  const [error, setError] = useState<SaveError>()

  const user = username.trim()
  const switching = hasAccount && mode === 'switch'
  const mismatch =
    hasAccount && mode === 'password' && !!user && maskDqgUsername(user) !== account.usernameMasked
  const canSubmit =
    !!user && !!password && !mismatch && (!switching || confirmed) && !update.isPending

  const close = () => {
    setMode('password')
    setUsername('')
    setPassword('')
    setConfirmed(false)
    setTestState(undefined)
    setError(undefined)
    onOpenChange(false)
  }

  const runTest = () => {
    setTestState(undefined)
    test.mutate(
      { username: user, password },
      {
        onSuccess: () => setTestState({ ok: true }),
        onError: (e) =>
          setTestState({
            ok: false,
            message: getApiError(e)?.message ?? 'Không kiểm tra được đăng nhập, vui lòng thử lại',
          }),
      }
    )
  }

  const save = () => {
    setError(undefined)
    update.mutate(
      { username: user, password },
      {
        onSuccess: () => {
          toast.success(hasAccount ? 'Đã cập nhật tài khoản CSDL Dược của chuỗi' : 'Đã lưu tài khoản CSDL Dược của chuỗi')
          close()
        },
        onError: (e) => {
          const err = getApiError(e)
          setError({
            message: err?.message ?? 'Không lưu được tài khoản',
            inFlight: err?.code === DQG_ERROR_CHAIN_ACCOUNT_IN_FLIGHT,
          })
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='text-start'>
          <DialogTitle>
            {hasAccount ? 'Thay đổi tài khoản CSDL Dược của chuỗi' : 'Nhập tài khoản CSDL Dược của chuỗi'}
          </DialogTitle>
          <DialogDescription>
            Một tài khoản dùng chung cho mọi chi nhánh trong chuỗi.
          </DialogDescription>
        </DialogHeader>
        <div className='space-y-4'>
          {hasAccount && (
            <>
              <p className='text-sm'>
                Đang dùng: <span className='font-mono'>{account.usernameMasked}</span>
              </p>
              <RadioGroup value={mode} onValueChange={(v) => setMode(v as Mode)}>
                <div className='flex items-center gap-2'>
                  <RadioGroupItem value='password' id='dqg-mode-password' />
                  <Label htmlFor='dqg-mode-password' className='font-normal'>
                    Chỉ đổi mật khẩu (cùng tài khoản)
                  </Label>
                </div>
                <div className='flex items-center gap-2'>
                  <RadioGroupItem value='switch' id='dqg-mode-switch' />
                  <Label htmlFor='dqg-mode-switch' className='font-normal'>
                    Đổi sang tài khoản khác
                  </Label>
                </div>
              </RadioGroup>
            </>
          )}
          <div className='space-y-2'>
            <Label htmlFor='dqg-chain-username'>Tên đăng nhập (mã số thuế)</Label>
            <Input
              id='dqg-chain-username'
              value={username}
              onChange={(e) => {
                setUsername(e.target.value)
                setTestState(undefined)
              }}
              autoComplete='off'
            />
          </div>
          <div className='space-y-2'>
            <Label htmlFor='dqg-chain-password'>Mật khẩu</Label>
            <PasswordInput
              id='dqg-chain-password'
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setTestState(undefined)
              }}
              autoComplete='new-password'
            />
          </div>
          {mismatch && (
            <Alert variant='destructive'>
              <AlertDescription>
                Tên đăng nhập khác tài khoản hiện tại — chọn Đổi sang tài khoản khác.
              </AlertDescription>
            </Alert>
          )}
          {switching && (
            <>
              <Alert className='border-amber-500/60 bg-amber-500/10'>
                <AlertDescription>
                  Dữ liệu ở Nhật ký liên thông đã gửi bằng tài khoản cũ sẽ không có trên tài khoản mới. Phiếu tồn
                  đầu đã gửi ở tài khoản cũ không tự gửi lại.
                </AlertDescription>
              </Alert>
              <div className='flex items-start gap-2'>
                <Checkbox
                  id='dqg-switch-confirm'
                  checked={confirmed}
                  onCheckedChange={(v) => setConfirmed(v === true)}
                />
                <Label htmlFor='dqg-switch-confirm' className='font-normal'>
                  Tôi hiểu và muốn đổi sang tài khoản khác
                </Label>
              </div>
            </>
          )}
          <p className='text-muted-foreground text-xs'>
            Kiểm tra đăng nhập chỉ cần tên đăng nhập và mật khẩu; số GCN được kiểm khi gửi phiếu.
          </p>
          {testState?.ok && (
            <p className='flex items-center gap-1.5 text-sm text-green-600 dark:text-green-500'>
              <CheckCircle2 className='size-4' /> Đăng nhập thành công
            </p>
          )}
          {testState && !testState.ok && (
            <Alert variant='destructive'>
              <AlertDescription>{testState.message}</AlertDescription>
            </Alert>
          )}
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
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={close} disabled={update.isPending}>
            Huỷ
          </Button>
          <Button
            variant='secondary'
            onClick={runTest}
            disabled={!user || !password || test.isPending || update.isPending}
          >
            {test.isPending ? 'Đang kiểm tra...' : 'Kiểm tra đăng nhập'}
          </Button>
          <Button onClick={save} disabled={!canSubmit}>
            {update.isPending ? 'Đang lưu...' : 'Lưu'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
