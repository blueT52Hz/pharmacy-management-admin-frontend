import { useFormContext } from 'react-hook-form'
import type { DqgSettings } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { SettingsRow } from '../components/settings-row'
import { SettingsSwitchField } from '../components/settings-switch-field'
import type { DqgFormValues } from './dqg-settings-form-schema'

function TextField({ name, label, hint, unit, inputMode, disabled, className }: {
  name: keyof DqgFormValues
  label: string
  hint: string
  unit?: string
  inputMode?: 'numeric' | 'decimal' | 'url'
  disabled: boolean
  className?: string
}) {
  const { control } = useFormContext<DqgFormValues>()
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>{label}</FormLabel>
          <div className='flex items-center gap-2'>
            <FormControl>
              <Input {...field} inputMode={inputMode} disabled={disabled} />
            </FormControl>
            {unit && <span className='shrink-0 text-sm text-muted-foreground'>{unit}</span>}
          </div>
          <p className='text-xs text-muted-foreground'>{hint}</p>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function DqgSettingsRows({ settings, editing }: { settings: DqgSettings; editing: boolean }) {
  const configured = settings.secretKeyConfigured
  return (
    <>
      <SettingsRow
        title='Khoá mã hoá tài khoản'
        desc='Đặt trong biến môi trường server, không sửa được ở đây. Đổi khoá phải nhập lại mật khẩu mọi tài khoản.'
      >
        <div className='col-span-full flex items-center justify-between gap-2'>
          <span className='text-sm font-medium'>DQG_SECRET_KEY</span>
          <Badge variant={configured ? 'secondary' : 'outline'}>{configured ? 'Đã cấu hình' : 'Chưa cấu hình'}</Badge>
        </div>
      </SettingsRow>
      <SettingsRow title='Kết nối và đồng bộ' desc='Giới hạn tải tới CSDL Dược.'>
        <TextField
          name='sourceUrl'
          label='URL API CSDL Dược'
          hint='Sandbox: https://api-sandbox.csdlduoc.com.vn/v2. Môi trường thật: dùng URL do CSDL Dược cấp (gồm /v2).'
          inputMode='url'
          disabled={!editing}
          className='col-span-full'
        />
        <TextField
          name='syncConcurrency'
          label='Số trang tải song song'
          hint='Tăng quá cao có thể bị CSDL Dược chặn (lỗi 429) và chiếm nhiều kết nối; nên giữ 3.'
          unit='(1-10)'
          inputMode='numeric'
          disabled={!editing}
        />
        <TextField
          name='syncRps'
          label='Số request mỗi giây tối đa'
          hint='CSDL Dược không công bố ngưỡng; vượt ngưỡng sẽ bị từ chối tạm thời (429). Nên giữ 5.'
          unit='(1-50)'
          inputMode='decimal'
          disabled={!editing}
        />
        <SettingsSwitchField
          id='dqg-sync-cron'
          className='col-span-full'
          label='Lịch tự động đồng bộ thuốc'
          hint='Tạm khoá, chưa cho bật trên web. Khi bật: đồng bộ thay đổi gần đây 01:00 hằng ngày, đồng bộ đầy đủ 02:00 Chủ nhật.'
          checked={settings.syncCronEnabled}
          disabled
        />
      </SettingsRow>
      <SettingsRow title='Đồng bộ danh sách thuốc' desc='Thời gian giữ chi tiết mỗi đợt.'>
        <TextField
          name='syncHistoryRetentionDays'
          label='Giữ danh sách chi tiết của mỗi đợt (ngày)'
          hint='Quá hạn sẽ tự xoá danh sách thuốc/đơn vị của đợt; dòng lịch sử, con số và xung đột vẫn giữ.'
          unit='(7-365)'
          inputMode='numeric'
          disabled={!editing}
        />
      </SettingsRow>
    </>
  )
}
