import { useMutation } from '@tanstack/react-query'
import { nluSearchResponseSchema, type NluSearchResponse } from '@/api/contract'
import { api } from '@/api/client'

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/**
 * Tìm bằng câu tiếng Việt. useMutation: gọi khi bấm nút, KHÔNG tự gọi mỗi ký
 * tự (thật sự sẽ tốn tiền LLM mỗi lần). Trả về FILTER, không trả danh sách thuốc.
 */
export function useNluSearch() {
  return useMutation<NluSearchResponse, Error, string>({
    mutationFn: async (q) =>
      nluSearchResponseSchema.parse((await api.get('/ai/drug-search', { params: { q } })).data),
    onError: handledByCaller,
  })
}
