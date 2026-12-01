import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AxiosError } from 'axios'
import { CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  DQG_ERROR_CHAIN_ACCOUNT_EXISTS,
  DQG_ERROR_CHAIN_ACCOUNT_IN_FLIGHT,
  DQG_ERROR_CHAIN_USERNAME_MISMATCH,
  DQG_ERROR_LOGIN_FAILED,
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

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Có = đang đổi tài khoản / mật khẩu; không = nhập lần đầu. `username` đầy đủ có vì chỉ SUPER_ADMIN mở được dialog này. */
  account?: DqgChainAccount | null
}

type TestState = { username: string; password: string; ok: boolean; message?: string }
type SaveError = { message: string; inFlight: boolean }

const TOO_MANY_TESTS = 'Thử quá nhiều lần, vui lòng đợi 1 phút'

/** Thông báo rõ cho các lỗi BE của luồng tài khoản chuỗi; lỗi khác dùng message của BE. */
function describeError(e: unknown, fallback: string): string {
  if (e instanceof AxiosError && e.response?.status === 429) return TOO_MANY_TESTS
  const err = getApiError(e)
  switch (err?.code) {
    case DQG_ERROR_CHAIN_USERNAME_MISMATCH:
      return 'Tên đăng nhập khác tài khoản hiện tại. Mở lại hộp thoại và thử lại.'
    case DQG_ERROR_CHAIN_ACCOUNT_EXISTS:
      return err.message || 'Tên đăng nhập này trùng một tài khoản CSDL Dược khác đã có trong hệ thống.'
    case DQG_ERROR_LOGIN_FAILED:
      return err.message || 'Đăng nhập CSDL Dược thất bại, kiểm tra lại tên đăng nhập và mật khẩu.'
    default:
      return err?.message ?? fallback
  }
}

/**
 * Nhập / đổi tài khoản CSDL Dược của chuỗi (một tài khoản dùng chung mọi chi nhánh). SUPER_ADMIN thấy tên đầy đủ:
 * ô tên điền sẵn; giữ nguyên tên → chỉ đổi mật khẩu (`mode: 'password'`); sửa tên → tự cảnh báo + bắt xác nhận
 * rồi gửi `mode: 'switch'`. Chưa có tài khoản → tạo mới (gửi `switch`).
 */
export function DqgChainAccountDialog({ open, onOpenChange, account }: Props) {
  const update = useUpdateDqgChainAccount()
  const test = useTestDqgChainLogin()
  const hasAccount = !!account
  const currentName = account?.username ?? ''
  const [username, setUsername] = useState(currentName)
  const [password, setPassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [testState, setTestState] = useState<TestState>()
  const [error, setError] = useState<SaveError>()

  // Mở dialog → ô tên điền sẵn tên hiện tại (tài khoản có thể vừa đổi từ lần mở trước).
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setUsername(currentName)
  }

  const user = username.trim()
  const switching = hasAccount && !!user && user !== currentName
  const mode = !hasAccount || switching ? 'switch' : 'password'
  const canSubmit = !!user && !!password && (!switching || confirmed) && !update.isPending
  // Kết quả kiểm tra chỉ đúng với giá trị đã gửi; form đã sửa thì bỏ kết quả cũ.
  const shownTest =
    testState && testState.username === user && testState.password === password ? testState : undefined

  const close = () => {
    setUsername(currentName)
    setPassword('')
    setConfirmed(false)
    setTestState(undefined)
    setError(undefined)
    onOpenChange(false)
  }

  const runTest = () => {
    const snap = { username: user, password }
    setTestState(undefined)
    test.mutate(snap, {
      onSuccess: () => setTestState({ ...snap, ok: true }),
      onError: (e) =>
        setTestState({
          ...snap,
          ok: false,
          message: describeError(e, 'Không kiểm tra được đăng nhập, vui lòng thử lại'),
        }),
    })
  }

  const save = () => {
    setError(undefined)
    update.mutate(
      { username: user, password, mode },
      {
        onSuccess: () => {
          toast.success(hasAccount ? 'Đã cập nhật tài khoản CSDL Dược của chuỗi' : 'Đã lưu tài khoản CSDL Dược của chuỗi')
          close()
        },
        onError: (e) =>
          setError({
            message: describeError(e, 'Không lưu được tài khoản'),
            inFlight: getApiError(e)?.code === DQG_ERROR_CHAIN_ACCOUNT_IN_FLIGHT,
          }),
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
          <div className='space-y-2'>
            <Label htmlFor='dqg-chain-username'>Tên đăng nhập (mã số thuế)</Label>
            <Input
              id='dqg-chain-username'
              value={username}
              onChange={(e) => {
                setUsername(e.target.value)
                setConfirmed(false)
              }}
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
          {shownTest?.ok && (
            <p className='flex items-center gap-1.5 text-sm text-green-600 dark:text-green-500'>
              <CheckCircle2 className='size-4' /> Đăng nhập thành công
            </p>
          )}
          {shownTest && !shownTest.ok && (
            <Alert variant='destructive'>
              <AlertDescription>{shownTest.message}</AlertDescription>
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
