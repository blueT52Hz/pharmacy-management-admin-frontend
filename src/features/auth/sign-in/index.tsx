import { useSearch } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { useSessionNoticeStore } from '@/api/session-revoked'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AuthLayout } from '../auth-layout'
import { UserAuthForm } from './components/user-auth-form'

export function SignIn() {
  const { redirect } = useSearch({ from: '/(auth)/sign-in' })
  // Bị đăng xuất vì phiên bị thu hồi (quá 5 thiết bị, đổi mật khẩu, đăng xuất từ thiết bị khác...): hiện lý do.
  const notice = useSessionNoticeStore((s) => s.notice)

  return (
    <AuthLayout>
      <Card className='max-w-sm gap-4'>
        <CardHeader>
          <CardTitle className='text-lg tracking-tight'>Đăng nhập</CardTitle>
          <CardDescription>
            Nhập tên đăng nhập và mật khẩu để vào hệ thống quản lý nhà thuốc.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {notice && (
            <Alert data-testid='session-revoked-notice'>
              <LogOut />
              <AlertTitle>Bạn đã bị đăng xuất</AlertTitle>
              <AlertDescription>{notice.message}</AlertDescription>
            </Alert>
          )}
          <UserAuthForm redirectTo={redirect} />
        </CardContent>
        <CardFooter>
          <p className='px-8 text-center text-sm text-muted-foreground'>
            Khi bấm đăng nhập, bạn đồng ý với{' '}
            <a
              href='/terms'
              className='underline underline-offset-4 hover:text-primary'
            >
              Điều khoản dịch vụ
            </a>{' '}
            và{' '}
            <a
              href='/privacy'
              className='underline underline-offset-4 hover:text-primary'
            >
              Chính sách bảo mật
            </a>
            .
          </p>
        </CardFooter>
      </Card>
    </AuthLayout>
  )
}
