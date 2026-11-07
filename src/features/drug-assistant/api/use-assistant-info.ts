import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { assistantInfoSchema, type AssistantRating } from './assistant-contract'

/** Pipeline đang chạy + tính năng nó hỗ trợ; FE bật/tắt nút theo đây thay vì gán cứng theo tên pipeline. */
export function useAssistantInfo(enabled: boolean) {
  return useQuery({
    queryKey: ['assistant-info'],
    enabled,
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async () => assistantInfoSchema.parse((await api.get('/assistant/info')).data),
  })
}

export function useAssistantFeedback() {
  return useMutation({
    mutationFn: (input: { answerId: string; rating: AssistantRating }) => api.post('/assistant/feedback', input),
  })
}
