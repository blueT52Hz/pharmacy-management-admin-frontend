import { useAuthStore } from '@/stores/auth-store'
import { SettingsPage } from '../components/settings-page'
import { SettingsRow, SettingsRows } from '../components/settings-row'

/** Hồ sơ chỉ xem: dữ liệu lấy từ phiên đăng nhập, đổi mật khẩu ở mục Tài khoản. */
export function SettingsProfile() {
  const user = useAuthStore((s) => s.auth.user)
  const rows: [string, string | undefined][] = [
    ['Họ tên', user?.fullName],
    ['Tên đăng nhập', user?.username],
    ['Email', user?.email],
  ]
  return (
    <SettingsPage page='profile' title='Hồ sơ' desc='Thông tin tài khoản đang đăng nhập.'>
      <SettingsRows>
        <SettingsRow data-tour='settings-profile-info' title='Thông tin tài khoản' desc='Lấy từ phiên đăng nhập.'>
          {rows.map(([label, value]) => (
            <dl key={label} className='min-w-0 space-y-1 text-sm'>
              <dt className='text-muted-foreground'>{label}</dt>
              <dd className='truncate font-medium'>{value ?? '-'}</dd>
            </dl>
          ))}
        </SettingsRow>
      </SettingsRows>
    </SettingsPage>
  )
}
