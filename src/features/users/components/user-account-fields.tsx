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

/** Tài khoản đăng nhập — chỉ hiện khi TẠO người dùng (sửa mật khẩu ở trang Tài khoản của chính họ). */
export function UserAccountFields({ control }: { control: Control<UserFormValues> }) {
  return (
    <>
      <FormField
        control={control}
        name='username'
        render={({ field }) => (
          <FormItem className='sm:col-span-2'>
            <FormLabel>Tên đăng nhập *</FormLabel>
            <FormControl>
              <Input autoComplete='off' {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      {(
        [
          { name: 'password', label: 'Mật khẩu *' },
          { name: 'confirmPassword', label: 'Nhập lại mật khẩu *' },
        ] as const
      ).map(({ name, label }) => (
        <FormField
          key={name}
          control={control}
          name={name}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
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
