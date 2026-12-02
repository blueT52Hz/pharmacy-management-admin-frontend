import { useFormContext } from 'react-hook-form'
import { Badge } from '@/components/ui/badge'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { AiSettingsFormValues } from './ai-settings-form-schema'

/**
 * Ô `type="password"` khiến trình duyệt mời lưu key vào trình quản lý mật khẩu, nên dùng ô chữ che bằng CSS.
 * Trình duyệt không hỗ trợ cách che này thì quay về `password` để key không bao giờ hiện rõ.
 */
const canMaskWithCss = typeof CSS !== 'undefined' && CSS.supports('-webkit-text-security', 'disc')

export function AiTextField({ name, label, unit, inputMode, disabled }: {
  name: 'summary.baseUrl' | 'summary.model' | 'summary.timeoutMs'
  label: string
  unit?: string
  inputMode?: 'numeric' | 'url'
  disabled: boolean
}) {
  const { control } = useFormContext<AiSettingsFormValues>()
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <div className='flex items-center gap-2'>
            <FormControl>
              <Input {...field} inputMode={inputMode} disabled={disabled} />
            </FormControl>
            {unit && <span className='shrink-0 text-sm text-muted-foreground'>{unit}</span>}
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function AiEnabledSwitch({ disabled }: { disabled: boolean }) {
  const { control } = useFormContext<AiSettingsFormValues>()
  return (
    <FormField
      control={control}
      name='summary.enabled'
      render={({ field }) => (
        <FormItem className='col-span-full'>
          <div className='flex items-center justify-between gap-4'>
            <FormLabel>Bật AI tóm tắt sức khỏe khách hàng</FormLabel>
            <FormControl>
              <Switch checked={field.value === true} onCheckedChange={field.onChange} disabled={disabled} />
            </FormControl>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/** API key chỉ ghi: hiện trạng thái đã cấu hình, ô nhập luôn rỗng, để trống nghĩa là giữ nguyên key. */
export function AiApiKeyField({ configured, editing, hint }: {
  configured: boolean
  /** Ô nhập chỉ hiện khi đang sửa. */
  editing: boolean
  hint?: string
}) {
  const { control } = useFormContext<AiSettingsFormValues>()
  return (
    <FormField
      control={control}
      name='summary.apiKey'
      render={({ field }) => (
        <FormItem>
          <div className='flex items-center justify-between gap-2'>
            <FormLabel>API key</FormLabel>
            <Badge variant={configured ? 'secondary' : 'outline'}>{configured ? 'Đã cấu hình' : 'Chưa cấu hình'}</Badge>
          </div>
          {editing && (
            <FormControl>
              {/* data-*-ignore: không để tiện ích quản lý mật khẩu tự điền hay lưu ô này. */}
              <Input
                {...field}
                type={canMaskWithCss ? 'text' : 'password'}
                autoComplete={canMaskWithCss ? 'off' : 'new-password'}
                autoCapitalize='off'
                autoCorrect='off'
                spellCheck={false}
                data-1p-ignore
                data-lpignore='true'
                data-bwignore='true'
                className='[-webkit-text-security:disc] placeholder:[-webkit-text-security:none]'
                placeholder='Nhập key mới để thay'
              />
            </FormControl>
          )}
          {hint && <p className='text-xs text-muted-foreground'>{hint}</p>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
