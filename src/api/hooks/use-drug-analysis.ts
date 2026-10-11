import { useMutation } from '@tanstack/react-query'
import {
  drugAnalysisResponseSchema,
  type DrugAnalysisRequest,
  type DrugAnalysisResponse,
} from '@/api/contract'
import { api } from '@/api/client'

/**
 * Phân tích thuốc cho bệnh nhân. useMutation (không useQuery) vì cùng lý do
 * với useCheckInteractions: `patientText` là dữ liệu sức khoẻ, không được nằm
 * trong queryKey hay cache. Lỗi do màn hình tự hiện nên tắt toast toàn cục.
 */
export function useDrugAnalysis() {
  return useMutation<DrugAnalysisResponse, Error, DrugAnalysisRequest>({
    mutationFn: async (input) =>
      drugAnalysisResponseSchema.parse(
        (await api.post('/ai/drug-analysis', input)).data
      ),
    onError: () => {},
  })
}
