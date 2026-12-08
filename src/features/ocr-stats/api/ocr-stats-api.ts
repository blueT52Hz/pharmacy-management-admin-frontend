import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'

/** Thống kê OCR ở BE (`/ocr/stats`, quyền `ocr-usage:read`). Vision tính theo đơn giá, LLM theo cost provider trả về. */

const spend = {
  calls: z.number(),
  images: z.number(),
  freeImages: z.number(),
  paidImages: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  costUsd: z.number(),
  estimatedCostUsd: z.number(),
  actualCostUsd: z.number(),
  unpricedCalls: z.number(),
}
const person = { userId: z.string(), fullName: z.string() }

const statsSchema = z.object({
  from: z.string(),
  to: z.string(),
  totals: z.object({
    ...spend,
    ocrRuns: z.number(),
    llmCalls: z.number(),
    visionImages: z.number(),
    visionFreeImages: z.number(),
    visionPaidImages: z.number(),
  }),
  daily: z.array(z.object({ date: z.string(), ...spend })),
  byModel: z.array(z.object({ label: z.string(), kind: z.enum(['ocr', 'llm']), ...spend })),
  byUser: z.array(z.object({ ...person, ...spend })),
  users: z.array(z.object(person)),
  visionQuota: z.object({
    month: z.string(),
    freeLimit: z.number(),
    usedImages: z.number(),
    remainingFree: z.number(),
  }),
})
export type OcrStats = z.infer<typeof statsSchema>

export interface OcrStatsParams {
  from: string
  to: string
  userId?: string
}

const useOwnerId = () => useAuthStore((s) => String(s.auth.user?.id ?? ''))

export function useOcrStats(params: OcrStatsParams) {
  const ownerId = useOwnerId()
  return useQuery({
    queryKey: ['ocr-stats', ownerId, params.from, params.to, params.userId ?? null],
    retry: 1,
    placeholderData: keepPreviousData,
    queryFn: async () => statsSchema.parse((await api.get('/ocr/stats', { params })).data),
  })
}
