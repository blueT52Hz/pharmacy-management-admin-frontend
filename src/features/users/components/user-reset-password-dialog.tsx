import { useState } from 'react'
import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useResetUserPassword } from '@/api/hooks/use-users'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'

/** Lỗi nhập của mật khẩu mới (khớp luật BE 8–72 ký tự), null = hợp lệ. */
export function resetPasswordIssue(
  password: string,
  confirm: string
): string | null {
  if (password.length < 8) return 'Mật khẩu tối thiểu 8 ký tự'
  if (password.length > 72) return 'Mật khẩu tối đa 72 ký tự'
  if (password !== confirm) return 'Mật khẩu xác nhận không khớp'
  return null
}

/** Lỗi BE → câu dễ hiểu (BE L10). */
const RESET_ERROR: Record<string, string> = {
  SELF_OPERATION_FORBIDDEN:
    'Không tự đặt lại mật khẩu cho mình — dùng Đổi mật khẩu trong Tài khoản',
  ROLE_LEVEL_FORBIDDEN:
    'Chỉ đặt lại được mật khẩu cho người có vai trò thấp hơn bạn',
  SUPER_ADMIN_PROTECTED: 'Không đặt lại được mật khẩu của Quản trị tối cao',
  USER_NOT_FOUND:
    'Không tìm thấy người dùng hoặc người dùng ngoài phạm vi chi nhánh của bạn',
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: User
}

/**
 * Đặt lại mật khẩu nhân viên (quên mật khẩu): quản trị nhập mật khẩu mới + xác nhận. BE đăng xuất người đó khỏi mọi
 * thiết bị — báo rõ để quản trị đưa mật khẩu mới cho họ.
 */
export function UserResetPasswordDialog({
  open,
  onOpenChange,
  currentRow,
}: Props) {
  const reset = useResetUserPassword()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const label = currentRow.username ?? currentRow.fullName
  const issue = resetPasswordIssue(password, confirm)

  const close = (v: boolean) => {
    if (reset.isPending) return
    if (!v) {
      setPassword('')
      setConfirm('')
      setSubmitted(false)
    }
    onOpenChange(v)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (issue) return
    try {
      await reset.mutateAsync({ id: currentRow.id, newPassword: password })
      toast.success(
        `Đã đặt lại mật khẩu cho ${label}. Người này đã bị đăng xuất khỏi mọi thiết bị.`
      )
      close(false)
    } catch (error) {
      const err = getApiError(error)
      toast.error(
        (err && RESET_ERROR[err.code]) ??
          err?.message ??
          'Không đặt lại được mật khẩu'
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='sm:max-w-md'>
        <form onSubmit={submit} className='space-y-4'>
          <DialogHeader>
            <DialogTitle>Đặt lại mật khẩu · {label}</DialogTitle>
            <DialogDescription>
              Dùng khi nhân viên quên mật khẩu. Người này{' '}
              <strong>bị đăng xuất khỏi mọi thiết bị</strong> và đăng nhập lại
              bằng mật khẩu mới.
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-1.5'>
            <Label htmlFor='reset-pw'>Mật khẩu mới</Label>
            <PasswordInput
              id='reset-pw'
              autoComplete='new-password'
              value={password}
              disabled={reset.isPending}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='reset-pw-confirm'>Nhập lại mật khẩu mới</Label>
            <PasswordInput
              id='reset-pw-confirm'
              autoComplete='new-password'
              value={confirm}
              disabled={reset.isPending}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          {submitted && issue && (
            <p className='text-sm text-destructive'>{issue}</p>
          )}
          <DialogFooter className='gap-2'>
            <Button
              type='button'
              variant='outline'
              onClick={() => close(false)}
              disabled={reset.isPending}
            >
              Bỏ qua
            </Button>
            <Button type='submit' disabled={reset.isPending}>
              {reset.isPending ? 'Đang lưu…' : 'Đặt lại mật khẩu'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
