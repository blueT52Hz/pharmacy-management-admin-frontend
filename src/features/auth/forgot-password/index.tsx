import { Link } from '@tanstack/react-router'
import { AuthLayout } from '../auth-layout'
import { ForgotPasswordForm } from './components/forgot-password-form'

export function ForgotPassword() {
  return (
    <AuthLayout
      title='Quên mật khẩu'
      description='Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết để đặt lại mật khẩu.'
    >
      <ForgotPasswordForm />
      <Link
        to='/sign-in'
        className='mt-6 block text-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground'
      >
        Quay lại đăng nhập
      </Link>
    </AuthLayout>
  )
}
