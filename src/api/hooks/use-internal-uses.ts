import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  internalUseDetailSchema,
  internalUsePageSchema,
  type CreateInternalUseInput,
  type InternalUseDetail,
  type InternalUseStatus,
  type InternalUseSummary,
  type UpdateInternalUseInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { KEY_STATUS, KEY_TRANSACTIONS } from './use-dqg'

const KEY = ['internal-uses']
const detailKey = (id: string | undefined) => [...KEY, 'detail', id]

export interface InternalUsesParams {
  branchId?: string | null
  code?: string
  /** YYYY-MM-DD, theo ngày local của thời gian xuất. */
  from?: string
  to?: string
  statuses?: InternalUseStatus[]
  createdBy?: string[]
  issuerIds?: string[]
  typeIds?: string[]
  receiverIds?: string[]
  /** Cột sắp xếp, tiền tố '-' = giảm dần. Mặc định '-usedAt'. */
  sort?: string
  page?: number
  pageSize?: number
}

const csv = (v?: string[]) => (v?.length ? v.join(',') : undefined)
/** Mảng → chuỗi phân tách dấu phẩy; axios bỏ qua undefined. */
const toQuery = ({ statuses, createdBy, issuerIds, typeIds, receiverIds, branchId, ...rest }: InternalUsesParams) => ({
  ...rest,
  branchId: branchId ?? undefined,
  statuses: csv(statuses),
  createdBy: csv(createdBy),
  issuerIds: csv(issuerIds),
  typeIds: csv(typeIds),
  receiverIds: csv(receiverIds),
})

export function useInternalUses(params: InternalUsesParams) {
  return useQuery({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: Boolean(params.branchId),
    placeholderData: (prev) => prev,
    queryFn: async () => internalUsePageSchema.parse((await api.get('/internal-uses', { params: toQuery(params) })).data),
  })
}

/** Toàn bộ phiếu khớp bộ lọc — cho Xuất file. */
export async function fetchAllInternalUses(params: InternalUsesParams): Promise<InternalUseSummary[]> {
  const { data } = await api.get('/internal-uses', { params: { ...toQuery(params), page: 1, pageSize: 100_000 } })
  return internalUsePageSchema.parse(data).items
}

/** Chi tiết (kèm dòng) của nhiều phiếu — cho "File chi tiết". */
export async function fetchInternalUseDetails(ids: string[]): Promise<InternalUseDetail[]> {
  return Promise.all(ids.map(async (id) => internalUseDetailSchema.parse((await api.get(`/internal-uses/${id}`)).data)))
}

export function useInternalUse(id: string | undefined) {
  return useQuery<InternalUseDetail>({
    queryKey: detailKey(id),
    enabled: Boolean(id),
    queryFn: async () => internalUseDetailSchema.parse((await api.get(`/internal-uses/${id}`)).data),
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên của chi nhánh cho ô Người xuất / Người nhận / Người tạo (không cần user:view). */
export function useInternalUseStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId ?? 'all'],
    staleTime: 5 * 60_000,
    queryFn: async () =>
      staffSchema.parse((await api.get('/internal-uses/staff', { params: { branchId: branchId ?? undefined } })).data),
  })
}

/** Giá vốn bình quân / đơn vị gốc theo thuốc của chi nhánh. Xuất dùng không đổi giá vốn nên cache được. */
export function useInternalUseCosts(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'costs', branchId],
    enabled: Boolean(branchId),
    staleTime: 60_000,
    queryFn: async () =>
      z.record(z.string(), z.number()).parse((await api.get('/internal-uses/costs', { params: { branchId } })).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Ghi phiếu vào cache chi tiết rồi làm mới danh sách. */
function useStoreDoc() {
  const qc = useQueryClient()
  return (saved: InternalUseDetail) => {
    qc.setQueryData(detailKey(saved.id), saved)
    return qc.invalidateQueries({ queryKey: [...KEY, 'list'] })
  }
}

/** Hoàn thành / hủy đổi tồn và hàng đợi DQG → làm mới cả các nơi đó. */
function useStoreDocAndStock() {
  const qc = useQueryClient()
  const storeDoc = useStoreDoc()
  return (saved: InternalUseDetail) =>
    Promise.all([
      storeDoc(saved),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: KEY_TRANSACTIONS }),
      qc.invalidateQueries({ queryKey: KEY_STATUS }),
    ])
}

export function useCreateInternalUse() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async (input: CreateInternalUseInput) =>
      internalUseDetailSchema.parse((await api.post('/internal-uses', input)).data),
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useUpdateInternalUse() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateInternalUseInput }) =>
      internalUseDetailSchema.parse((await api.put(`/internal-uses/${id}`, input)).data),
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useCompleteInternalUse() {
  const after = useStoreDocAndStock()
  return useMutation({
    mutationFn: async (id: string) =>
      internalUseDetailSchema.parse((await api.post(`/internal-uses/${id}/complete`)).data),
    onSuccess: after,
    onError: handledByCaller,
  })
}

export function useCancelInternalUse() {
  const after = useStoreDocAndStock()
  return useMutation({
    mutationFn: async (id: string) =>
      internalUseDetailSchema.parse((await api.post(`/internal-uses/${id}/cancel`)).data),
    onSuccess: after,
    onError: handledByCaller,
  })
}

/** Ngôi sao ở danh sách. Chỉ làm mới danh sách. */
export function useToggleInternalUseFavourite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post(`/internal-uses/${id}/favourite`)).data as { isFavourite: boolean },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  })
}
