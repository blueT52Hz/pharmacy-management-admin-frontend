import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  drugLeafletDraftDetailSchema, drugLeafletDraftSummarySchema, leafletImportResultSchema, leafletUploadLimitsSchema,
  type DrugLeafletDraftDetail, type DrugLeafletDraftSummary,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Bản nháp tờ HDSD (BE `/drug-leaflet-draft`): tải ảnh/PDF/DOCX, chờ trích text. Đối chiếu và duyệt ở
 * `use-drug-leaflet-review.ts`; lưu đi qua `POST /drug` kèm `leafletDraftId` (`use-manual-drugs.ts`). Cần OCR service
 * thật nên KHÔNG có mock: tính năng chỉ bật khi domain sản phẩm chạy BE thật (`isLeafletImportEnabled()`).
 */
export const LEAFLET_DRAFTS_KEY = 'drug-leaflet-drafts'
export const LEAFLET_UPLOAD_LIMITS_KEY = ['drug-leaflet-upload-limits'] as const
const POLL_MS = 5000

/** Bật nút nhập / danh sách bản nháp tờ HDSD và các hook liên quan: chỉ khi domain `product` dùng BE thật. */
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
    queryKey: [LEAFLET_DRAFTS_KEY],
    enabled: isLeafletImportEnabled(),
    queryFn: async () => z.array(drugLeafletDraftSummarySchema).parse((await api.get('/drug-leaflet-draft')).data),
    refetchInterval: (q) => (q.state.data?.some((d) => d.status === 'PROCESSING') ? POLL_MS : false),
  })
}

/** Một bản nháp; `id = null` thì không gọi. Tự hỏi lại 5 giây một lần khi đang đọc file hoặc đang trích field. */
export function useDrugLeafletDraft(id: string | null) {
  return useQuery<DrugLeafletDraftDetail>({
    queryKey: [LEAFLET_DRAFTS_KEY, id],
    enabled: isLeafletImportEnabled() && id !== null,
    // Màn đối chiếu và form thuốc chờ `isFetchedAfterMount`: nếu dùng `staleTime` mặc định, mở lại ngay sau lần tải
    // trước sẽ không hỏi lại và khung chờ đứng mãi.
    staleTime: 0,
    queryFn: async () => drugLeafletDraftDetailSchema.parse((await api.get(`/drug-leaflet-draft/${id}`)).data),
    refetchInterval: (q) => {
      const draft = q.state.data
      const waiting = draft?.status === 'PROCESSING' || (draft?.status === 'APPROVED' && draft.fieldStatus === 'PENDING')
      return waiting ? POLL_MS : false
    },
  })
}

/**
 * Tải file (multipart, mỗi file một phần `files`: nhiều ảnh, hoặc 1 PDF, hoặc 1 DOCX); `targetDrugId` = tải cho thuốc
 * đã có. Trả bản nháp vừa tạo.
 */
export function useCreateDrugLeafletDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ files, targetDrugId }: { files: File[]; targetDrugId?: string }) => {
      const form = new FormData()
      for (const file of files) form.append('files', file)
      // `api` mặc định Content-Type JSON: axios sẽ JSON.stringify FormData nếu giữ nguyên. Đặt multipart để axios
      // giữ FormData; trình duyệt tự gắn boundary.
      const res = await api.post('/drug-leaflet-draft', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        params: { targetDrugId },
      })
      return z.object({ id: z.string() }).parse(res.data)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY] }),
    onError: handledByCaller,
  })
}

/**
 * Nhập hàng loạt (multipart, trường `files`): 1 file ZIP, hoặc nhiều PDF/DOCX; mỗi thuốc một bản nháp chưa gắn thuốc.
 * BE xử lý lần lượt nên có thể lâu. Lỗi từng thuốc nằm trong `items`, chỉ lỗi cả lô mới ném lỗi.
 */
export function useImportDrugLeafletDrafts() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (files: File[]) => {
      const form = new FormData()
      for (const file of files) form.append('files', file)
      const res = await api.post('/drug-leaflet-draft/import', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        // BE tạo bản nháp lần lượt từng thuốc: không đặt hạn chờ như các API thường.
        timeout: 0,
      })
      return leafletImportResultSchema.parse(res.data)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY] }),
    onError: handledByCaller,
  })
}

/**
 * Tạo bản nháp từ text tờ HDSD có sẵn (JSON, không file, không OCR); `targetDrugId` = tải cho thuốc đã có. Bản nháp
 * vào thẳng READY nên không cần chờ.
 */
export function useCreateTextDrugLeafletDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { text: string; targetDrugId?: string }) =>
      z.object({ id: z.string() }).parse((await api.post('/drug-leaflet-draft/text', body)).data),
    onSuccess: () => qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY] }),
    onError: handledByCaller,
  })
}

/** Gửi lại file gốc của bản nháp FAILED. */
export function useRetryDrugLeafletDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post(`/drug-leaflet-draft/${id}/retry`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY] }),
    onError: handledByCaller,
  })
}

/** Bỏ bản nháp (mọi trạng thái); file gốc và bản đã duyệt vẫn được giữ ở BE. */
export function useDiscardDrugLeafletDraft() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post(`/drug-leaflet-draft/${id}/discard`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY] }),
    onError: handledByCaller,
  })
}
