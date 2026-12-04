import { useMutation, useQueryClient } from '@tanstack/react-query'
import { drugLeafletDraftDetailSchema, leafletTextEvaluationSchema, type ApproveLeafletInput } from '@/api/contract'
import { api } from '@/api/client'
import { LEAFLET_DRAFTS_KEY } from './use-drug-leaflet-drafts'
import { handledByCaller } from './use-rbac-invalidate'

/** Đối chiếu và duyệt bản text của một bản nháp tờ HDSD (BE `leaflet-review.controller.ts`). */

/** Lưu bản đang sửa và lấy chỉ số so với raw. Sau lưu, chi tiết bản nháp tải lại để có `revision` mới. */
export function useSaveLeafletText(draftId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { text: string; revision: number }) =>
      leafletTextEvaluationSchema.parse((await api.put(`/drug-leaflet-draft/${draftId}/text`, body)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY, draftId] }),
    onError: handledByCaller,
  })
}

/** Duyệt: tạo bản chính thức, BE bắt đầu trích field từ text đã duyệt. */
export function useApproveLeafletDraft(draftId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: ApproveLeafletInput) =>
      drugLeafletDraftDetailSchema.parse((await api.post(`/drug-leaflet-draft/${draftId}/approve`, body)).data),
    onSuccess: (draft) => {
      qc.setQueryData([LEAFLET_DRAFTS_KEY, draftId], draft)
      return qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY], exact: true })
    },
    onError: handledByCaller,
  })
}

export function useRetryLeafletFields(draftId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () =>
      drugLeafletDraftDetailSchema.parse((await api.post(`/drug-leaflet-draft/${draftId}/fields/retry`)).data),
    onSuccess: (draft) => qc.setQueryData([LEAFLET_DRAFTS_KEY, draftId], draft),
    onError: handledByCaller,
  })
}
