import { useFormContext, useWatch } from 'react-hook-form'
import type { AiSettings } from '@/api/contract'
import { SettingsRow } from '../components/settings-row'
import { AiApiKeyField, AiEnabledSwitch, AiTextField } from './ai-form-fields'
import type { AiSettingsFormValues } from './ai-settings-form-schema'

/** Thẻ "AI tóm tắt sức khỏe khách hàng": bật tắt, nơi gọi LLM và khoá API. */
export function AiSummaryCard({ settings, editing }: { settings: AiSettings; editing: boolean }) {
  const { control } = useFormContext<AiSettingsFormValues>()
  const baseUrl = useWatch({ control, name: 'summary.baseUrl' })
  const urlChanged = baseUrl.trim() !== String(settings.summary.baseUrl ?? '').trim()
  return (
    <SettingsRow
      title='AI tóm tắt sức khỏe khách hàng'
      desc='Tóm tắt bệnh sử và thuốc đã mua theo từng đối tượng. AI lỗi hoặc tắt thì vẫn bán bình thường.'
    >
      <AiEnabledSwitch disabled={!editing} />
      <AiTextField name='summary.model' label='Model' disabled={!editing} />
      <AiTextField name='summary.baseUrl' label='URL API (tương thích OpenAI)' inputMode='url' disabled={!editing} />
      <AiTextField name='summary.timeoutMs' label='Timeout' unit='ms' inputMode='numeric' disabled={!editing} />
      <AiApiKeyField
        configured={settings.summary.apiKeyConfigured}
        editing={editing}
        hint={urlChanged ? 'Bạn đã đổi URL API: phải nhập lại API key.' : undefined}
      />
    </SettingsRow>
  )
}
