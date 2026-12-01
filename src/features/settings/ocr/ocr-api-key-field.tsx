import { useFormContext } from 'react-hook-form'
import { Badge } from '@/components/ui/badge'
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import type { OcrSettingsFormValues } from './ocr-settings-form-schema'

/**
 * Ô `type="password"` khiến trình duyệt mời lưu key vào trình quản lý mật khẩu, nên dùng ô chữ che bằng CSS.
 * Trình duyệt không hỗ trợ cách che này thì quay về `password` để key không bao giờ hiện rõ.
 */
const canMaskWithCss = typeof CSS !== 'undefined' && CSS.supports('-webkit-text-security', 'disc')

/** API key chỉ ghi: hiện trạng thái đã cấu hình, ô nhập luôn rỗng, để trống nghĩa là giữ nguyên key. */
export function OcrApiKeyField({ name, label, configured, editing, hint }: {
  name: 'vision.apiKey' | 'extraction.apiKey'
  label: string
  configured: boolean
  /** Ô nhập chỉ hiện khi đang sửa. */
  editing: boolean
  hint?: string
}) {
  const { control } = useFormContext<OcrSettingsFormValues>()
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <div className='flex items-center justify-between gap-2'>
            <FormLabel>{label}</FormLabel>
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
