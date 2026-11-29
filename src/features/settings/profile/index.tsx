import { useAuthStore } from '@/stores/auth-store'
import { ContentSection } from '../components/content-section'

/** Hồ sơ chỉ xem: dữ liệu lấy từ phiên đăng nhập, đổi mật khẩu ở mục Tài khoản. */
export function SettingsProfile() {
  const user = useAuthStore((s) => s.auth.user)
  const rows: [string, string | undefined][] = [
    ['Họ tên', user?.fullName],
    ['Tên đăng nhập', user?.username],
    ['Email', user?.email],
  ]
  return (
    <ContentSection title='Hồ sơ' desc='Thông tin tài khoản đang đăng nhập.'>
      <dl data-tour='settings-profile-info' className='divide-y rounded-lg border text-sm'>
        {rows.map(([label, value]) => (
          <div key={label} className='flex items-center justify-between gap-4 px-4 py-3'>
            <dt className='text-muted-foreground'>{label}</dt>
            <dd className='font-medium'>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </ContentSection>
  )
}
