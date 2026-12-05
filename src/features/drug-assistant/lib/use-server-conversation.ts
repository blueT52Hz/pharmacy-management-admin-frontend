import { useEffect } from 'react'
import { getApiError } from '@/lib/get-api-error'
import { useAuthStore } from '@/stores/auth-store'
import { useConversationDetail } from '../api/assistant-history-api'
import { useAssistantChatStore } from './assistant-chat-store'
import { useChatHistoryStore } from './chat-history-store'

/**
 * Đưa cuộc đang mở từ BE vào kho tại chỗ. Cuộc đã có tại chỗ thì giữ nguyên, trừ khi còn câu "đang trả lời"
 * mà không có luồng nào ở máy này (đang trả lời nơi khác): khi đó tải lại cho tới khi xong.
 */
export function useServerConversation(enabled: boolean) {
  const ownerId = useAuthStore((s) => String(s.auth.user?.id ?? ''))
  const activeId = useAssistantChatStore((s) => s.activeId)
  const open = useAssistantChatStore((s) => s.open)
  const busy = useAssistantChatStore((s) => s.controller !== null)
  const local = useChatHistoryStore((s) => s.conversations.find((c) => c.id === activeId && c.ownerId === ownerId))
  const hydrate = useChatHistoryStore((s) => s.hydrate)
  const patch = useChatHistoryStore((s) => s.patch)

  const pendingElsewhere = !busy && !!local?.messages.some((m) => m.status === 'streaming')
  const needsFetch = enabled && activeId !== null && (!local || pendingElsewhere)
  const { data, error, isError, refetch } = useConversationDetail(activeId, needsFetch)

  useEffect(() => {
    if (!needsFetch || !data || data.id !== activeId) return
    if (!local) return hydrate(data)
    // Đã có tại chỗ: chỉ cập nhật các câu đang trả lời nơi khác, không đè các lượt hỏi ở máy này.
    for (const message of local.messages) {
      if (message.status !== 'streaming') continue
      const fresh = data.messages.find((m) => m.id === message.id)
      if (fresh && fresh.status !== 'streaming') patch(message.id, () => ({ ...fresh, statusLabel: undefined }))
    }
  }, [needsFetch, data, activeId, local, hydrate, patch])

  const gone = needsFetch && !!error && getApiError(error)?.code === 'NOT_FOUND'
  useEffect(() => {
    if (gone) open(null)
  }, [gone, open])

  const missing = enabled && activeId !== null && !local
  return { missing, failed: missing && isError, retry: () => void refetch() }
}
