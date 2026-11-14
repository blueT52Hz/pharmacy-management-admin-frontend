import { AxiosError } from 'axios'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from '@tanstack/react-router'
import { Loader2, LogIn } from 'lucide-react'
import { loginRequestSchema, type LoginRequest } from '@/api/contract'
import { NoAdminAccessError, useLogin } from '@/api/hooks/use-auth'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'

interface UserAuthFormProps extends React.HTMLAttributes<HTMLFormElement> {
  redirectTo?: string
}

export function UserAuthForm({
  className,
  redirectTo,
  ...props
}: UserAuthFormProps) {
  const form = useForm<LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: { username: '', password: '' },
  })

  const login = useLogin()
  const navigate = useNavigate()

  function onSubmit(values: LoginRequest) {
    login.mutate(values, {
      onSuccess: () => navigate({ to: redirectTo || '/', replace: true }),
      onError: (error) => {
        // Sai thông tin đăng nhập giữ câu chung; lỗi khác (quá số lần, không có quyền vào quản trị) hiện đúng lý do.
        const apiError = getApiError(error)
        // Không tới được BE (mất mạng, BE tắt, proxy lỗi) hoặc BE lỗi 5xx: không được báo "sai mật khẩu".
        const status = error instanceof AxiosError ? error.response?.status : undefined
        const serverDown = error instanceof AxiosError && (!error.response || (status ?? 0) >= 500)
        const message =
          error instanceof NoAdminAccessError
            ? error.message
            : serverDown
              ? 'Không kết nối được máy chủ. Vui lòng thử lại sau.'
              : apiError && apiError.code !== 'INVALID_CREDENTIALS'
              ? apiError.message
              : 'Tên đăng nhập hoặc mật khẩu không đúng'
        form.setError('password', { message })
      },
    })
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className={cn('grid gap-3', className)}
        {...props}
      >
        <FormField
          control={form.control}
          name='username'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tên đăng nhập</FormLabel>
              <FormControl>
                <Input placeholder='duocsi1' autoComplete='username' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='password'
          render={({ field }) => (
            <FormItem className='relative'>
              <FormLabel>Mật khẩu</FormLabel>
              <FormControl>
                <PasswordInput placeholder='********' {...field} />
              </FormControl>
              <FormMessage />
              <Link
                to='/forgot-password'
                className='absolute inset-e-0 -top-0.5 text-sm font-medium text-muted-foreground hover:opacity-75'
              >
                Quên mật khẩu?
              </Link>
            </FormItem>
          )}
        />
        <Button className='mt-2' disabled={login.isPending}>
          {login.isPending ? <Loader2 className='animate-spin' /> : <LogIn />}
          Đăng nhập
        </Button>
      </form>
    </Form>
  )
}
