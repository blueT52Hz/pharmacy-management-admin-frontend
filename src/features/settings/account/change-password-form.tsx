import type { UseFormReturn } from 'react-hook-form'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { PasswordInput } from '@/components/password-input'
import type { ChangePasswordValues } from './use-change-password-form'

const FIELDS = [
  { name: 'currentPassword', label: 'Mật khẩu hiện tại', autoComplete: 'current-password', className: 'col-span-full' },
  { name: 'newPassword', label: 'Mật khẩu mới', autoComplete: 'new-password', className: undefined },
  { name: 'confirmPassword', label: 'Xác nhận mật khẩu mới', autoComplete: 'new-password', className: undefined },
] as const

/** Ba ô đổi mật khẩu, chỉ hiện khi đang sửa. Nút "Lưu" ở đầu trang gửi form này qua `id`. */
export function ChangePasswordFields({ id, form, onSubmit }: {
  id: string
  form: UseFormReturn<ChangePasswordValues>
  onSubmit: (event?: React.BaseSyntheticEvent) => void
}) {
  return (
    <Form {...form}>
      <form id={id} onSubmit={onSubmit} className='col-span-full grid gap-x-8 gap-y-4 sm:grid-cols-2'>
        {FIELDS.map(({ name, label, autoComplete, className }) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem className={className}>
                <FormLabel>{label}</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete={autoComplete} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </form>
    </Form>
  )
}
