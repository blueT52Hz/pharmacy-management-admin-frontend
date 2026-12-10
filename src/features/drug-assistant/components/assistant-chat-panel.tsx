import { useEffect } from 'react'
import { useAuthStore } from '@/stores/auth-store'
import { useAssistantChatStore } from '../lib/assistant-chat-store'
import { useAssistantMockPreferenceStore } from '../lib/assistant-mock-preference-store'
import { useChatHistoryStore } from '../lib/chat-history-store'
import { AssistantConversationView, type RenderDrugResults } from './assistant-conversation-view'
import { AssistantHistoryView } from './assistant-history-view'
import type { RenderSuggestedDrugs } from './assistant-suggested-drugs-result'

interface Props {
  /** Hiển thị kết quả tìm thuốc; do màn gọi cung cấp vì thẻ thuốc thuộc nghiệp vụ bán hàng. */
  renderDrugResults: RenderDrugResults
  /** Hiển thị thuốc AI đề xuất (chế độ thật). */
  renderSuggestedDrugs: RenderSuggestedDrugs
}

/**
 * Khung chat trợ lý thuốc: hỏi đáp với RAG (hoặc câu trả lời mẫu khi bật trong Cài đặt), có lịch sử trò chuyện.
 * Dữ liệu và trạng thái nằm ở store nên chuyển tab không mất, câu đang trả lời vẫn chạy tiếp.
 */
export function AssistantChatPanel({ renderDrugResults, renderSuggestedDrugs }: Props) {
  const ownerId = useAuthStore((s) => String(s.auth.user?.id ?? ''))
  const view = useAssistantChatStore((s) => s.view)
  const seed = useChatHistoryStore((s) => s.seed)

  const mockAnswers = useAssistantMockPreferenceStore((s) => s.mockAnswers)

  // Các cuộc trò chuyện mẫu là nội dung bịa, chỉ hiện khi đang xem bản mẫu.
  useEffect(() => {
    if (mockAnswers) seed(ownerId)
  }, [mockAnswers, seed, ownerId])

  return view === 'history' ? (
    <AssistantHistoryView />
  ) : (
    <AssistantConversationView renderDrugResults={renderDrugResults} renderSuggestedDrugs={renderSuggestedDrugs} />
  )
}
