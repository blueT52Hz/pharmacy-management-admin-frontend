import { Separator } from '@/components/ui/separator'
import { ContentSection } from '../components/content-section'
import { ChangePasswordForm } from './change-password-form'
import { LogoutAllCard } from './logout-all-card'

export function SettingsAccount() {
  return (
    <ContentSection
      title='Tài khoản'
      desc='Đổi mật khẩu và quản lý phiên đăng nhập của bạn.'
    >
      <div className='space-y-8'>
        <ChangePasswordForm />
        <Separator />
        <LogoutAllCard />
      </div>
    </ContentSection>
  )
}
