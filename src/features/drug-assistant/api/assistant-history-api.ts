import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import type { Conversation } from '../lib/chat-history-store'
import { assistantSourceSchema, assistantToolDebugSchema, assistantToolResultSchema } from './assistant-contract'

/** Lịch sử trò chuyện lưu ở BE (`/assistant/conversations`). Khoá cache có chủ tài khoản: đổi người không lẫn. */

export const assistantListKey = (ownerId: string) => ['assistant-conversations', ownerId] as const

/** Cuộc còn câu đang trả lời ở nơi khác (hoặc BE chưa kịp ghi "đã dừng") thì hỏi lại sau chừng này. */
const STREAMING_REFETCH_MS = 3000

const summarySchema = z.object({
  id: z.string(),
  title: z.string(),
  updatedAt: z.string().transform((value) => Date.parse(value)),
})
const listSchema = z.object({ conversations: z.array(summarySchema) })

const messageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  status: z.enum(['streaming', 'done', 'stopped', 'error']).nullish(),
  error: z.string().nullish(),
  sources: z.array(assistantSourceSchema).default([]),
  // Một dòng cũ sai dạng không được làm hỏng cả cuộc trò chuyện.
  toolResults: z.array(assistantToolResultSchema).default([]).catch([]),
  debugTrace: z.array(assistantToolDebugSchema).default([]).catch([]),
  rating: z.enum(['up', 'down']).nullish(),
})
const detailSchema = summarySchema.extend({ messages: z.array(messageSchema) })

function toConversation(detail: z.infer<typeof detailSchema>, ownerId: string): Conversation {
  return {
    id: detail.id,
    ownerId,
    source: 'server',
    saved: true,
    title: detail.title,
    updatedAt: detail.updatedAt,
    messages: detail.messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      status: m.status ?? undefined,
      statusLabel: m.status === 'streaming' ? 'Đang trả lời...' : undefined,
      error: m.error ?? undefined,
      sources: m.sources,
      toolResults: m.toolResults,
      debugTrace: m.debugTrace,
      rating: m.rating ?? undefined,
      // Chỉ câu trả lời đã hoàn tất mới đánh giá được; id đánh giá chính là id dòng trong DB.
      answerId: m.role === 'assistant' && m.status === 'done' ? m.id : undefined,
    })),
  }
}

const useOwnerId = () => useAuthStore((s) => String(s.auth.user?.id ?? ''))

export function useConversationList(enabled: boolean) {
  const ownerId = useOwnerId()
  return useQuery({
    queryKey: assistantListKey(ownerId),
    enabled,
    retry: 1,
    refetchOnMount: 'always',
    queryFn: async () => listSchema.parse((await api.get('/assistant/conversations')).data).conversations,
  })
}

export function useConversationDetail(id: string | null, enabled: boolean) {
  const ownerId = useOwnerId()
  return useQuery({
    queryKey: ['assistant-conversation', ownerId, id],
    enabled: enabled && id !== null,
    retry: 1,
    // Mỗi lần mở là một lần tải: cuộc đang mở lấy trạng thái tại chỗ làm chuẩn, không giữ cache cũ.
    staleTime: 0,
    gcTime: 0,
    refetchInterval: (query) =>
      query.state.data?.messages.some((m) => m.status === 'streaming') ? STREAMING_REFETCH_MS : false,
    queryFn: async () => toConversation(detailSchema.parse((await api.get(`/assistant/conversations/${id}`)).data), ownerId),
  })
}

export function useDeleteConversation() {
  const ownerId = useOwnerId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/assistant/conversations/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: assistantListKey(ownerId) }),
  })
}
