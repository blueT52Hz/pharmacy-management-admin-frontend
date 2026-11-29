import { AxiosError } from 'axios'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { useChangePassword } from '@/api/hooks/use-account'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { PasswordInput } from '@/components/password-input'
import { useEndSession } from './use-end-session'

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
    newPassword: z
      .string()
      .min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự')
      .max(72, 'Mật khẩu mới không được dài quá 72 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

export function ChangePasswordForm() {
  const endSession = useEndSession()
  const { mutate, isPending } = useChangePassword()
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const onSubmit = ({ currentPassword, newPassword }: FormValues) => {
    mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          // BE đã thu hồi mọi phiên — phải đăng nhập lại.
          toast.success('Đã đổi mật khẩu, vui lòng đăng nhập lại')
          void endSession()
        },
        onError: (error) => {
          const apiError = getApiError(error)
          // BE 19/11 (L5): tối đa 5 lần / phút mỗi người → 429.
          if (error instanceof AxiosError && error.response?.status === 429) {
            toast.error('Bạn thử đổi mật khẩu quá nhiều lần. Thử lại sau 1 phút.')
          } else if (apiError?.code === 'INVALID_CREDENTIALS') {
            form.setError('currentPassword', {
              message: 'Mật khẩu hiện tại không đúng',
            })
          } else {
            toast.error(apiError?.message ?? 'Không đổi được mật khẩu')
          }
        },
      }
    )
  }

  return (
    <Form {...form}>
      <form data-tour='settings-account-password' onSubmit={form.handleSubmit(onSubmit)} className='space-y-6'>
        <FormField
          control={form.control}
          name='currentPassword'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Mật khẩu hiện tại</FormLabel>
              <FormControl>
                <PasswordInput autoComplete='current-password' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='newPassword'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Mật khẩu mới</FormLabel>
              <FormControl>
                <PasswordInput autoComplete='new-password' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='confirmPassword'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Xác nhận mật khẩu mới</FormLabel>
              <FormControl>
                <PasswordInput autoComplete='new-password' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type='submit' disabled={isPending}>
          Đổi mật khẩu
        </Button>
      </form>
    </Form>
  )
}
