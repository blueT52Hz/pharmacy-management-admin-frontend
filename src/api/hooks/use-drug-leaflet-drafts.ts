import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  drugLeafletDraftDetailSchema, drugLeafletDraftSummarySchema, leafletUploadLimitsSchema,
  type DrugLeafletDraftDetail, type DrugLeafletDraftSummary,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Nhập thuốc từ ảnh tờ HDSD (BE `/drug-leaflet-draft`): OCR đọc ảnh để điền form thuốc ở Danh sách thuốc; lưu đi qua
 * `POST /drug` kèm `leafletDraftId` (`use-manual-drugs.ts`). Cần OCR service thật nên KHÔNG có mock: tính năng chỉ bật
 * khi domain sản phẩm chạy BE thật (`isLeafletImportEnabled()`).
 */
const KEY = 'drug-leaflet-drafts'
const IMAGE_KEY = 'drug-leaflet-images'
export const LEAFLET_UPLOAD_LIMITS_KEY = ['drug-leaflet-upload-limits'] as const
const POLL_MS = 5000

/** Bật nút "Nhập từ ảnh" / "Bản nháp từ ảnh" và các hook ở đây: chỉ khi domain `product` dùng BE thật. */
export const isLeafletImportEnabled = () => isRealDomain('product')

export function useLeafletUploadLimits(enabled: boolean) {
  return useQuery({
    queryKey: LEAFLET_UPLOAD_LIMITS_KEY,
    enabled: isLeafletImportEnabled() && enabled,
    staleTime: 0,
    queryFn: async () => leafletUploadLimitsSchema.parse((await api.get('/drug-leaflet-draft/upload-limits')).data),
  })
}

export function useDrugLeafletDrafts() {
  return useQuery<DrugLeafletDraftSummary[]>({
    queryKey: [KEY],
    enabled: isLeafletImportEnabled(),
    queryFn: async () => z.array(drugLeafletDraftSummarySchema).parse((await api.get('/drug-leaflet-draft')).data),
    refetchInterval: (q) => (q.state.data?.some((d) => d.status === 'PROCESSING') ? POLL_MS : false),
  })
}

/** Một bản nháp; `id = null` thì không gọi. Tự hỏi lại 5 giây một lần khi còn PROCESSING. */
export function useDrugLeafletDraft(id: string | null) {
  return useQuery<DrugLeafletDraftDetail>({
    queryKey: [KEY, id],
    enabled: isLeafletImportEnabled() && id !== null,
    queryFn: async () => drugLeafletDraftDetailSchema.parse((await api.get(`/drug-leaflet-draft/${id}`)).data),
    refetchInterval: (q) => (q.state.data?.status === 'PROCESSING' ? POLL_MS : false),
  })
}

/** Tải ảnh (multipart, mỗi ảnh một phần `images`); trả bản nháp PROCESSING vừa tạo. */
export function useCreateDrugLeafletDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (files: File[]) => {
      const form = new FormData()
      for (const file of files) form.append('images', file)
      // `api` mặc định Content-Type JSON: axios sẽ JSON.stringify FormData nếu giữ nguyên. Đặt multipart để axios
      // giữ FormData; trình duyệt tự gắn boundary.
      const res = await api.post('/drug-leaflet-draft', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      return z.object({ id: z.string() }).parse(res.data)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
    onError: handledByCaller,
  })
}

/** Chạy lại OCR cho bản nháp FAILED. */
export function useRetryDrugLeafletDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post(`/drug-leaflet-draft/${id}/retry`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
    onError: handledByCaller,
  })
}

/** Bỏ bản nháp (mọi trạng thái). */
export function useDiscardDrugLeafletDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post(`/drug-leaflet-draft/${id}/discard`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY] }),
    onError: handledByCaller,
  })
}

/**
 * Ảnh bản nháp (WebP, BE proxy từ OCR). `client.ts` xác thực bằng header Bearer trong bộ nhớ nên `<img src>` thuần
 * KHÔNG gửi được token: tải bằng axios (blob) rồi trả object URL, thu hồi khi đổi ảnh hoặc unmount.
 */
export function useDrugLeafletImage(id: string | null, index: number) {
  const query = useQuery({
    queryKey: [IMAGE_KEY, id, index],
    enabled: isLeafletImportEnabled() && id !== null && index >= 0,
    staleTime: 5 * 60_000,
    queryFn: async () => (await api.get<Blob>(`/drug-leaflet-draft/${id}/images/${index}`, { responseType: 'blob' })).data,
  })
  const blob = query.data
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])
  return { url, isLoading: query.isLoading, isError: query.isError }
}
