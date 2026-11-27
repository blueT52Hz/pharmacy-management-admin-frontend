import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  drugLeafletDraftDetailSchema, drugLeafletDraftSummarySchema,
  type DrugLeafletDraftDetail, type DrugLeafletDraftSummary,
} from '@/api/contract'
import type { BeProductPayload } from '@/api/adapters/be-product-payload'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { useAfterWrite } from './use-products-be'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Nhập thuốc từ ảnh tờ HDSD (BE `/drug-leaflet-draft`). Cần OCR service thật nên KHÔNG có mock: tính năng chỉ bật
 * khi domain sản phẩm chạy BE thật (`isLeafletImportEnabled()`).
 */
const KEY = 'drug-leaflet-drafts'
const IMAGE_KEY = 'drug-leaflet-images'
const POLL_MS = 5000

/** Bật nút "Thuốc từ ảnh HDSD" / "Bản nháp từ ảnh" và các hook ở đây: chỉ khi domain `product` dùng BE thật. */
export const isLeafletImportEnabled = () => isRealDomain('product')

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

/** Tải 1-20 ảnh (multipart, mỗi ảnh một phần `images`); trả bản nháp PROCESSING vừa tạo. */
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

/** Payload lưu: như `POST /product` bỏ `drugId`, kèm khối `drug`, `rating` (1-5) và `resolution` khi gửi lại. */
export type SaveDrugLeafletDraftInput = Omit<BeProductPayload, 'drugId' | 'drug' | 'resolution'> &
  Required<Pick<BeProductPayload, 'drug'>> & {
    rating: number
    resolution?: BeProductPayload['resolution']
  }

/**
 * Lưu bản nháp READY thành thuốc MANUAL (hoặc liên kết/ghi đè theo `resolution`) + sản phẩm. Lỗi do caller xử lý
 * (1616/1617 mở modal trùng số đăng ký, 1614 báo bản nháp đã đóng). Xong thì làm mới danh sách bản nháp, sản phẩm
 * và danh mục thuốc.
 */
export function useSaveDrugLeafletDraft() {
  const qc = useQueryClient()
  const afterProductWrite = useAfterWrite()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: SaveDrugLeafletDraftInput }) =>
      z.object({ id: z.string() }).parse((await api.post(`/drug-leaflet-draft/${id}/save`, input)).data),
    onSuccess: async (product, { id }) => {
      // Bản nháp đã SAVED: GET chi tiết giờ trả 1614 -> bỏ khỏi cache để lần invalidate dưới không tải lại nó.
      qc.removeQueries({ queryKey: [KEY, id], exact: true })
      await Promise.all([
        afterProductWrite(product.id),
        qc.invalidateQueries({ queryKey: [KEY] }),
        qc.invalidateQueries({ queryKey: ['catalog-drugs'] }),
      ])
    },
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
