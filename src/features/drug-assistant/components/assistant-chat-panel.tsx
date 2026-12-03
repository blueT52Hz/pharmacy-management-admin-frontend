import { useEffect } from 'react'
import { useAuthStore } from '@/stores/auth-store'
import { useAssistantChatStore } from '../lib/assistant-chat-store'
import { useChatHistoryStore } from '../lib/chat-history-store'
import { AssistantConversationView, type RenderDrugResults } from './assistant-conversation-view'
import { AssistantHistoryView } from './assistant-history-view'

interface Props {
  /** Hiển thị kết quả tìm thuốc; do màn gọi cung cấp vì thẻ thuốc thuộc nghiệp vụ bán hàng. */
  renderDrugResults: RenderDrugResults
}

/**
 * Khung chat trợ lý thuốc (bản mẫu): gộp hỏi đáp và tìm thuốc bằng câu tự nhiên, có lịch sử trò chuyện.
 * Dữ liệu và trạng thái nằm ở store nên chuyển tab không mất, câu đang trả lời vẫn chạy tiếp.
 */
export function AssistantChatPanel({ renderDrugResults }: Props) {
  const ownerId = useAuthStore((s) => String(s.auth.user?.id ?? ''))
  const view = useAssistantChatStore((s) => s.view)
  const seed = useChatHistoryStore((s) => s.seed)

  useEffect(() => seed(ownerId), [seed, ownerId])

  return view === 'history' ? (
    <AssistantHistoryView />
  ) : (
    <AssistantConversationView renderDrugResults={renderDrugResults} />
  )
}
