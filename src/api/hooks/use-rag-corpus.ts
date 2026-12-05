import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ragCorpusStatusSchema } from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['rag-corpus-status']
const PATH = '/assistant/corpus'
const POLL_MS = 10_000

/** Kiến thức chatbot: tự tải lại khi backend đang export hoặc RAG đang index. */
export function useRagCorpusStatus() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => ragCorpusStatusSchema.parse((await api.get(`${PATH}/status`)).data),
    refetchInterval: (query) => {
      const data = query.state.data
      const busy = !!data && (data.export.running || data.rag?.state === 'running' || !!data.rag?.pending)
      return busy ? POLL_MS : false
    },
  })
}

export function useRebuildRagCorpus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { full: boolean }) => (await api.post(`${PATH}/rebuild`, input)).data as unknown,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    // Màn gọi tự báo lỗi.
    onError: () => {},
  })
}
