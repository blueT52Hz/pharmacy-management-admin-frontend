import { useSearch } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { useSessionNoticeStore } from '@/api/session-revoked'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AuthLayout } from '../auth-layout'
import { UserAuthForm } from './components/user-auth-form'

export function SignIn() {
  const { redirect } = useSearch({ from: '/(auth)/sign-in' })
  // Bị đăng xuất vì phiên bị thu hồi (quá 5 thiết bị, đổi mật khẩu, đăng xuất từ thiết bị khác...): hiện lý do.
  const notice = useSessionNoticeStore((s) => s.notice)

  return (
    <AuthLayout
      title='Chào mừng trở lại'
      description='Đăng nhập để bắt đầu ca làm việc của bạn.'
    >
      <div className='space-y-4'>
        {notice && (
          <Alert data-testid='session-revoked-notice'>
            <LogOut />
            <AlertTitle>Bạn đã bị đăng xuất</AlertTitle>
            <AlertDescription>{notice.message}</AlertDescription>
          </Alert>
        )}
        <UserAuthForm redirectTo={redirect} />
      </div>
    </AuthLayout>
  )
}
