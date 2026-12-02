import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRow, SettingsRows } from '../components/settings-row'
import { ChangePasswordFields } from './change-password-form'
import { LogoutAllCard } from './logout-all-card'
import { SessionsCard } from './sessions-card'
import { useChangePasswordForm } from './use-change-password-form'

const FORM_ID = 'settings-account-form'

export function SettingsAccount() {
  const { form, edit, isSaving, onSubmit } = useChangePasswordForm()

  return (
    <SettingsPage
      page='account'
      title='Tài khoản'
      desc='Đổi mật khẩu và quản lý phiên đăng nhập của bạn.'
      actions={<SettingsEditActions edit={edit} formId={FORM_ID} isSaving={isSaving} />}
    >
      <SettingsRows>
        <SettingsRow data-tour='settings-account-password' title='Mật khẩu' desc='Đổi xong phải đăng nhập lại.'>
          {edit.editing ? (
            <ChangePasswordFields id={FORM_ID} form={form} onSubmit={onSubmit} />
          ) : (
            <p className='text-sm font-medium tracking-widest'>********</p>
          )}
        </SettingsRow>
        <SettingsRow
          data-tour='settings-account-sessions'
          title='Thiết bị đang đăng nhập'
          desc='Tối đa 5 thiết bị cùng lúc. Đăng xuất thiết bị lạ hoặc không còn dùng.'
        >
          <SessionsCard />
        </SettingsRow>
        <SettingsRow
          data-tour='settings-account-logout-all'
          title='Phiên đăng nhập'
          desc='Thu hồi mọi phiên, kể cả thiết bị này.'
        >
          <LogoutAllCard />
        </SettingsRow>
      </SettingsRows>
    </SettingsPage>
  )
}
