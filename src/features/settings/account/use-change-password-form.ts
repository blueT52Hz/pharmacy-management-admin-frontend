import { AxiosError } from 'axios'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { useChangePassword } from '@/api/hooks/use-account'
import { getApiError } from '@/lib/get-api-error'
import { useSettingsEdit } from '../components/use-settings-edit'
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

export type ChangePasswordValues = z.infer<typeof schema>

const EMPTY: ChangePasswordValues = { currentPassword: '', newPassword: '', confirmPassword: '' }

export function useChangePasswordForm() {
  const endSession = useEndSession()
  const { mutate, isPending } = useChangePassword()
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  })
  const edit = useSettingsEdit(form, EMPTY)

  const onSubmit = form.handleSubmit(({ currentPassword, newPassword }) => {
    if (!edit.editing) return
    mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          // BE đã thu hồi mọi phiên - phải đăng nhập lại.
          toast.success('Đã đổi mật khẩu, vui lòng đăng nhập lại')
          edit.finishEdit()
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
  })

  return { form, edit, isSaving: isPending, onSubmit }
}
