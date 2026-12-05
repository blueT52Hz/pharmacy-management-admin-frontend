import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { assistantSourceSchema } from '@/features/drug-assistant/api/assistant-contract'

/** Thống kê chatbot ở BE (`/assistant/stats`, quyền `assistant-usage:read`). Luôn là số liệu thật. */

const spend = { inputTokens: z.number(), outputTokens: z.number(), costUsd: z.number() }
const person = { userId: z.string(), fullName: z.string() }

const statsSchema = z.object({
  from: z.string(),
  to: z.string(),
  totals: z.object({
    ...spend,
    unpricedCalls: z.number(),
    conversations: z.number(),
    questions: z.number(),
    doneAnswers: z.number(),
    answersWithoutUsage: z.number(),
    ratingUp: z.number(),
    ratingDown: z.number(),
  }),
  daily: z.array(z.object({ date: z.string(), ...spend })),
  byModel: z.array(
    z.object({
      model: z.string(),
      kind: z.enum(['llm', 'embedding']),
      calls: z.number(),
      unpricedCalls: z.number(),
      ...spend,
    })
  ),
  byUser: z.array(
    z.object({
      ...person,
      ...spend,
      conversations: z.number(),
      questions: z.number(),
      ratingUp: z.number(),
      ratingDown: z.number(),
    })
  ),
  users: z.array(z.object(person)),
})
export type ChatbotStats = z.infer<typeof statsSchema>

const dislikedSchema = z.object({
  items: z.array(
    z.object({
      ...person,
      messageId: z.string(),
      askedAt: z.string(),
      question: z.string(),
      answer: z.string(),
      // Nguồn lưu nguyên như RAG gửi: sai dạng thì bỏ nguồn, vẫn xem được câu trả lời.
      sources: z.array(assistantSourceSchema).catch([]),
    })
  ),
  page: z.number(),
  limit: z.number(),
  total: z.number(),
})
export type DislikedAnswers = z.infer<typeof dislikedSchema>

export interface ChatbotStatsParams {
  from: string
  to: string
  userId?: string
}

const DISLIKED_PAGE_SIZE = 20

const useOwnerId = () => useAuthStore((s) => String(s.auth.user?.id ?? ''))

export function useChatbotStats(params: ChatbotStatsParams) {
  const ownerId = useOwnerId()
  return useQuery({
    queryKey: ['chatbot-stats', ownerId, params.from, params.to, params.userId ?? null],
    retry: 1,
    placeholderData: keepPreviousData,
    queryFn: async () => statsSchema.parse((await api.get('/assistant/stats', { params })).data),
  })
}

export function useDislikedAnswers(params: ChatbotStatsParams & { page: number }) {
  const ownerId = useOwnerId()
  return useQuery({
    queryKey: ['chatbot-stats-disliked', ownerId, params.from, params.to, params.userId ?? null, params.page],
    retry: 1,
    placeholderData: keepPreviousData,
    queryFn: async () =>
      dislikedSchema.parse(
        (await api.get('/assistant/stats/disliked', { params: { ...params, limit: DISLIKED_PAGE_SIZE } })).data
      ),
  })
}
