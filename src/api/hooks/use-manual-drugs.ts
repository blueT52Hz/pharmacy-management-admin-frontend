import { useMutation, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import type { DuplicateResolution, LeafletDrugFields, ManualDrugInput } from '@/api/contract'
import { api } from '@/api/client'
import { beCatalogDrugDetailSchema } from './use-catalog-drugs-be'
import { LEAFLET_DRAFTS_KEY } from './use-drug-leaflet-drafts'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Thêm / sửa / xoá thuốc tự thêm (MANUAL) trong danh mục (BE `POST/PATCH/DELETE /drug`). Chỉ có ở chế độ BE thật.
 * Lỗi do caller xử lý theo mã (1614/1616/1617/1618/1619) nên tắt toast toàn cục.
 */

/** Body `POST /drug`: thông tin thuốc, kèm bản nháp tờ HDSD đã duyệt và `resolution` khi gửi lại sau lỗi 1617. */
export type CreateManualDrugBody = ManualDrugInput & {
  leafletDraftId?: string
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

/** Bản nháp đã SAVED: GET chi tiết giờ trả 1614 -> bỏ khỏi cache; làm mới danh sách nháp và version. */
function useForgetSavedLeafletDraft() {
  const qc = useQueryClient()
  return async (draftId: string) => {
    qc.removeQueries({ queryKey: [LEAFLET_DRAFTS_KEY, draftId], exact: true })
    await Promise.all([
      qc.invalidateQueries({ queryKey: [LEAFLET_DRAFTS_KEY], exact: true }),
      qc.invalidateQueries({ queryKey: ['drug-leaflet-versions'] }),
    ])
  }
}

export function useCreateManualDrug() {
  const forgetDraft = useForgetSavedLeafletDraft()
  const invalidate = useInvalidateDrugCatalog()
  return useMutation({
    mutationFn: async (body: CreateManualDrugBody) => beCatalogDrugDetailSchema.parse((await api.post('/drug', body)).data),
    onSuccess: async (_drug, body) => {
      if (body.leafletDraftId) await forgetDraft(body.leafletDraftId)
      await invalidate()
    },
    onError: handledByCaller,
  })
}

const attachResultSchema = z.object({ drugId: z.string(), drugUpdated: z.boolean() })

/** Gắn tờ HDSD đã duyệt vào một thuốc có sẵn, không sửa thông tin thuốc. */
export function useAttachLeaflet() {
  const forgetDraft = useForgetSavedLeafletDraft()
  return useMutation({
    mutationFn: async ({ draftId, ...body }: { draftId: string; drugId: string; fields: LeafletDrugFields }) =>
      attachResultSchema.parse((await api.post(`/drug-leaflet-draft/${draftId}/attach`, body)).data),
    onSuccess: (_result, { draftId }) => forgetDraft(draftId),
    onError: handledByCaller,
  })
}

/** Ghi thông tin vào thuốc tự thêm rồi gắn tờ HDSD (thuốc CSDL Dược thì BE chỉ gắn). */
export function useAttachAndUpdateLeaflet() {
  const forgetDraft = useForgetSavedLeafletDraft()
  const invalidate = useInvalidateDrugCatalog()
  return useMutation({
    mutationFn: async ({ draftId, ...body }: { draftId: string; drugId: string; drug: ManualDrugInput }) =>
      attachResultSchema.parse((await api.post(`/drug-leaflet-draft/${draftId}/attach-and-update`, body)).data),
    onSuccess: async (_result, { draftId }) => {
      await forgetDraft(draftId)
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
