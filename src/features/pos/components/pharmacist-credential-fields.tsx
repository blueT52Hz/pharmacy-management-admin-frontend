import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'

type Props = {
  username: string
  password: string
  invalid: boolean
  onUsernameChange: (v: string) => void
  onPasswordChange: (v: string) => void
  onSubmit: () => void
}

/** Ô tài khoản + mật khẩu của dược sĩ duyệt (khi người đăng nhập không tự duyệt được). */
export function PharmacistCredentialFields({ username, password, invalid, onUsernameChange, onPasswordChange, onSubmit }: Props) {
  return (
    <div className='grid gap-3 sm:grid-cols-2'>
      <div className='space-y-1.5'>
        <Label htmlFor='approval-username'>Tài khoản dược sĩ</Label>
        <Input id='approval-username' autoComplete='off' value={username}
          onChange={(e) => onUsernameChange(e.target.value)} />
      </div>
      <div className='space-y-1.5'>
        <Label htmlFor='approval-password'>Mật khẩu dược sĩ</Label>
        <PasswordInput id='approval-password' autoComplete='off' value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSubmit()
          }}
          aria-invalid={invalid ? true : undefined} />
      </div>
    </div>
  )
}
