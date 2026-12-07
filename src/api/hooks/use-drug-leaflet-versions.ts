import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  drugLeafletDraftDetailSchema, leafletTextImportResultSchema, leafletVersionDetailSchema, leafletVersionSummarySchema,
} from '@/api/contract'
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

/**
 * Nhập text HDSD hàng loạt (multipart, trường `file`: 1 CSV hoặc 1 ZIP `.txt`). `dryRun = true` chỉ phân tích và khớp
 * thuốc, không ghi. Lỗi từng dòng nằm trong `items`, chỉ lỗi cả file mới ném lỗi.
 */
export function useImportLeafletText() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, dryRun }: { file: File; dryRun: boolean }) => {
      const form = new FormData()
      form.append('file', file)
      const res = await api.post('/drug-leaflet-version/import-text', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        params: { dryRun },
        // BE ghi theo lô nên có thể lâu: không đặt hạn chờ như các API thường.
        timeout: 0,
      })
      return leafletTextImportResultSchema.parse(res.data)
    },
    onSuccess: (result) => (result.dryRun ? undefined : qc.invalidateQueries({ queryKey: [VERSIONS_KEY] })),
    onError: handledByCaller,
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
