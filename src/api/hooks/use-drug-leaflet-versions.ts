import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { drugLeafletDraftDetailSchema, leafletVersionDetailSchema, leafletVersionSummarySchema } from '@/api/contract'
import { api } from '@/api/client'
import { isLeafletImportEnabled, LEAFLET_DRAFTS_KEY } from './use-drug-leaflet-drafts'
import { handledByCaller } from './use-rbac-invalidate'

const VERSIONS_KEY = 'drug-leaflet-versions'

export const leafletVersionFilePath = (versionId: string, index: number) =>
  `/drug-leaflet-version/${versionId}/files/${index}`

/** Các version tờ HDSD của một thuốc, mới nhất trước. `drugId = null` thì không gọi. */
export function useLeafletVersions(drugId: string | null) {
  return useQuery({
    queryKey: [VERSIONS_KEY, 'list', drugId],
    enabled: isLeafletImportEnabled() && drugId !== null,
    queryFn: async () =>
      z.array(leafletVersionSummarySchema).parse((await api.get('/drug-leaflet-version', { params: { drugId } })).data),
  })
}

export function useLeafletVersion(id: string | null) {
  return useQuery({
    queryKey: [VERSIONS_KEY, 'detail', id],
    enabled: isLeafletImportEnabled() && id !== null,
    queryFn: async () => leafletVersionDetailSchema.parse((await api.get(`/drug-leaflet-version/${id}`)).data),
  })
}

/** "Sửa và duyệt lại": mở bản nháp mới từ một version. */
export function useReviseLeafletVersion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (versionId: string) =>
      drugLeafletDraftDetailSchema.parse((await api.post(`/drug-leaflet-version/${versionId}/revise`)).data),
    onSuccess: (draft) => {
      qc.setQueryData([LEAFLET_DRAFTS_KEY, draft.id], draft)
      return qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY], exact: true })
    },
    onError: handledByCaller,
  })
}
