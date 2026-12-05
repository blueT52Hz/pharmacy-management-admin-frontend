import { useAssistantMockPreferenceStore } from '@/features/drug-assistant'
import { SettingsRow, SettingsRows } from '../components/settings-row'
import { SettingsSwitchField } from '../components/settings-switch-field'

/** Công tắc câu trả lời mẫu của Chatbot. Lưu ở trình duyệt nên gạt là áp dụng, không qua nút Lưu của trang. */
export function AssistantMockAnswersRow() {
  const mockAnswers = useAssistantMockPreferenceStore((s) => s.mockAnswers)
  const setMockAnswers = useAssistantMockPreferenceStore((s) => s.setMockAnswers)

  return (
    <SettingsRows>
      <SettingsRow title='Chatbot bán hàng' desc='Chỉ áp dụng cho trình duyệt này.'>
        <SettingsSwitchField
          id='assistant-mock-answers'
          label='Câu trả lời mẫu (mock)'
          hint='Bật: dùng dữ liệu mẫu, có @ nhắc đến và / công cụ. Tắt: hỏi trợ lý RAG thật.'
          checked={mockAnswers}
          disabled={false}
          onCheckedChange={setMockAnswers}
          className='col-span-full'
        />
      </SettingsRow>
    </SettingsRows>
  )
}
