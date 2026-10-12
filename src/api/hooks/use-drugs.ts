import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  drugListItemSchema, drugWithUnitsSchema, paginatedSchema,
  type CreateDrugInput, type DrugListQuery, type UpdateDrugInput,
} from '@/api/contract'
import { api } from '@/api/client'

const drugPageSchema = paginatedSchema(drugListItemSchema)

export interface UseDrugsParams extends DrugListQuery {
  page?: number
  pageSize?: number
}

/**
 * Axios mặc định serialize mảng thành `categoryIds[]=a&categoryIds[]=b`,
 * buộc handler phải đọc key có ngoặc vuông — dễ sai và khó đọc trên URL.
 * Nối bằng dấu phẩy cho gọn: `categoryIds=a,b`. Boolean truyền chuỗi 'true'|'false'.
 */
function toRequestParams(p: UseDrugsParams) {
  const {
    categoryIds, dosageForms, statuses, types, supplierIds, locationIds,
    isPrescriptionOnly, trackLots, ...rest
  } = p
  const csv = (xs?: string[]) => (xs && xs.length > 0 ? xs.join(',') : undefined)
  const bool = (b?: boolean) => (b === undefined ? undefined : String(b))
  return {
    // rest gồm q, searchField, stockFilter, stockOp, stockValue, createdFrom/To,
    // qCodeName…qNote, branchId, page, pageSize — axios bỏ qua giá trị undefined.
    ...rest,
    categoryIds: csv(categoryIds),
    dosageForms: csv(dosageForms),
    statuses: csv(statuses),
    types: csv(types),
    supplierIds: csv(supplierIds),
    locationIds: csv(locationIds),
    isPrescriptionOnly: bool(isPrescriptionOnly),
    trackLots: bool(trackLots),
  }
}

export function useDrugs(params: UseDrugsParams) {
  return useQuery({
    queryKey: ['drugs', params],
    queryFn: async () => {
      const { data } = await api.get('/drugs', { params: toRequestParams(params) })
      return drugPageSchema.parse(data)
    },
  })
}

/**
 * Mutation tự xử lý lỗi ở nơi gọi (gắn vào đúng ô form, toast đúng message).
 * Khai báo onError ở đây để chặn toast chung "Đã có lỗi xảy ra!" của QueryClient.
 */
const handledByCaller = () => {}

/** Dùng chung cho mọi mutation: làm mới danh sách sau khi đổi dữ liệu. */
function useInvalidateDrugs() {
  const qc = useQueryClient()
  // Đổi hàng hóa kéo theo đếm nhóm, chi tiết (thẻ kho/lô/tồn) và tồn kho.
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-categories'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: ['stock'] }),
    ])
}

export function useActivateDrug() {
  const invalidate = useInvalidateDrugs()
  return useMutation({
    mutationFn: async (id: string) =>
      drugWithUnitsSchema.parse((await api.post(`/drugs/${id}/activate`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCreateDrug() {
  const invalidate = useInvalidateDrugs()
  return useMutation({
    mutationFn: async (input: CreateDrugInput) =>
      drugWithUnitsSchema.parse((await api.post('/drugs', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateDrug() {
  const invalidate = useInvalidateDrugs()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateDrugInput }) =>
      drugWithUnitsSchema.parse((await api.put(`/drugs/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useDeactivateDrug() {
  const invalidate = useInvalidateDrugs()
  return useMutation({
    mutationFn: async (id: string) =>
      drugWithUnitsSchema.parse((await api.post(`/drugs/${id}/deactivate`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
