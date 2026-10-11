import type { Control } from 'react-hook-form'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
import type { UserFormValues } from './user-form-schema'

const TEXT_FIELDS = [
  { name: 'fullName', label: 'Họ và tên *' },
  { name: 'username', label: 'Tên đăng nhập *' },
  { name: 'email', label: 'Email *' },
] as const

const PASSWORD_FIELDS = [
  { name: 'password', label: 'Mật khẩu' },
  { name: 'confirmPassword', label: 'Nhập lại mật khẩu' },
] as const

/** Thông tin tài khoản + mật khẩu của dialog người dùng (tách ra cho file gọn). */
export function UserAccountFields({
  control,
  isCreate,
}: {
  control: Control<UserFormValues>
  isCreate: boolean
}) {
  return (
    <>
      {TEXT_FIELDS.map(({ name, label }) => (
        <FormField
          key={name}
          control={control}
          name={name}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
      {/* Ô trống để 2 ô mật khẩu nằm cùng một hàng ở màn rộng. */}
      <div className='hidden sm:block' />
      {PASSWORD_FIELDS.map(({ name, label }) => (
        <FormField
          key={name}
          control={control}
          name={name}
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {label}
                {isCreate ? ' *' : ''}
              </FormLabel>
              <FormControl>
                <PasswordInput {...field} autoComplete='new-password' />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
    </>
  )
}
