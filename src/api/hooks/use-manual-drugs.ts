import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { DuplicateResolution, ManualDrugInput } from '@/api/contract'
import { api } from '@/api/client'
import { beCatalogDrugDetailSchema } from './use-catalog-drugs-be'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Thêm / sửa / xoá thuốc tự thêm (MANUAL) trong danh mục (BE `POST/PATCH/DELETE /drug`). Chỉ có ở chế độ BE thật.
 * Lỗi do caller xử lý theo mã (1614/1616/1617/1618/1619) nên tắt toast toàn cục.
 */

/** Body `POST /drug`: thông tin thuốc, kèm bản nháp ảnh tờ HDSD (+ số sao) và `resolution` khi gửi lại sau lỗi 1617. */
export type CreateManualDrugBody = ManualDrugInput & {
  leafletDraftId?: string
  rating?: number
  resolution?: DuplicateResolution
}

/**
 * Sau mọi lần ghi: làm mới danh sách thuốc, ô chọn thuốc ở form hàng hoá, chi tiết thuốc và danh sách hàng hoá
 * (sửa cờ kê đơn / kiểm soát của thuốc làm BE đồng bộ cờ của hàng hoá gắn thuốc).
 */
function useInvalidateDrugCatalog() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['national-drugs'] }),
      qc.invalidateQueries({ queryKey: ['catalog-drugs'] }),
      qc.invalidateQueries({ queryKey: ['catalog-drug'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
    ])
}

export function useCreateManualDrug() {
  const qc = useQueryClient()
  const invalidate = useInvalidateDrugCatalog()
  return useMutation({
    mutationFn: async (body: CreateManualDrugBody) => beCatalogDrugDetailSchema.parse((await api.post('/drug', body)).data),
    onSuccess: async (_drug, body) => {
      if (body.leafletDraftId) {
        // Bản nháp đã SAVED: GET chi tiết giờ trả 1614 -> bỏ khỏi cache để lần invalidate dưới không tải lại nó.
        qc.removeQueries({ queryKey: ['drug-leaflet-drafts', body.leafletDraftId], exact: true })
        await qc.invalidateQueries({ queryKey: ['drug-leaflet-drafts'], exact: true })
      }
      await invalidate()
    },
    onError: handledByCaller,
  })
}

export function useUpdateManualDrug() {
  const invalidate = useInvalidateDrugCatalog()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: ManualDrugInput }) =>
      beCatalogDrugDetailSchema.parse((await api.patch(`/drug/${id}`, input)).data),
    onSuccess: () => invalidate(),
    onError: handledByCaller,
  })
}

export function useDeleteManualDrug() {
  const invalidate = useInvalidateDrugCatalog()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete(`/drug/${id}`)).data,
    onSuccess: () => invalidate(),
    onError: handledByCaller,
  })
}
