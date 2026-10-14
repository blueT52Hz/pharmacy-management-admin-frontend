import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  disposalDetailSchema,
  disposalPageSchema,
  type CreateDisposalInput,
  type DisposalDetail,
  type DisposalStatus,
  type DisposalSummary,
  type UpdateDisposalInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { KEY_STATUS, KEY_TRANSACTIONS } from './use-dqg'

const KEY = ['disposals']
const detailKey = (id: string | undefined) => [...KEY, 'detail', id]

export interface DisposalsParams {
  branchId?: string | null
  code?: string
  /** YYYY-MM-DD, theo ngày local của thời gian xuất hủy. */
  from?: string
  to?: string
  statuses?: DisposalStatus[]
  createdBy?: string[]
  issuerIds?: string[]
  /** Tìm nâng cao: mã/tên hàng; số lô hoặc HSD. */
  productQ?: string
  lotQ?: string
  /** Cột sắp xếp, tiền tố '-' = giảm dần. Mặc định '-disposedAt'. */
  sort?: string
  page?: number
  pageSize?: number
}

const csv = (v?: string[]) => (v?.length ? v.join(',') : undefined)
/** Mảng → chuỗi phân tách dấu phẩy; axios bỏ qua undefined. */
const toQuery = ({ statuses, createdBy, issuerIds, branchId, ...rest }: DisposalsParams) => ({
  ...rest,
  branchId: branchId ?? undefined,
  statuses: csv(statuses),
  createdBy: csv(createdBy),
  issuerIds: csv(issuerIds),
})

export function useDisposals(params: DisposalsParams) {
  return useQuery({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: Boolean(params.branchId),
    placeholderData: (prev) => prev,
    queryFn: async () => disposalPageSchema.parse((await api.get('/disposals', { params: toQuery(params) })).data),
  })
}

/** Toàn bộ phiếu khớp bộ lọc — cho Xuất file. */
export async function fetchAllDisposals(params: DisposalsParams): Promise<DisposalSummary[]> {
  const { data } = await api.get('/disposals', { params: { ...toQuery(params), page: 1, pageSize: 100_000 } })
  return disposalPageSchema.parse(data).items
}

/** Chi tiết (kèm dòng) của nhiều phiếu — cho "File chi tiết". */
export async function fetchDisposalDetails(ids: string[]): Promise<DisposalDetail[]> {
  return Promise.all(ids.map(async (id) => disposalDetailSchema.parse((await api.get(`/disposals/${id}`)).data)))
}

export function useDisposal(id: string | undefined) {
  return useQuery<DisposalDetail>({
    queryKey: detailKey(id),
    enabled: Boolean(id),
    queryFn: async () => disposalDetailSchema.parse((await api.get(`/disposals/${id}`)).data),
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên của chi nhánh cho ô Người xuất hủy / Người tạo (không cần user:view). */
export function useDisposalStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId ?? 'all'],
    staleTime: 5 * 60_000,
    queryFn: async () =>
      staffSchema.parse((await api.get('/disposals/staff', { params: { branchId: branchId ?? undefined } })).data),
  })
}

/** Giá vốn bình quân / đơn vị gốc theo thuốc của chi nhánh. Xuất hủy không đổi giá vốn nên cache được. */
export function useDisposalCosts(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'costs', branchId],
    enabled: Boolean(branchId),
    staleTime: 60_000,
    queryFn: async () =>
      z.record(z.string(), z.number()).parse((await api.get('/disposals/costs', { params: { branchId } })).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Ghi phiếu vào cache chi tiết rồi làm mới danh sách. */
function useStoreDoc() {
  const qc = useQueryClient()
  return (saved: DisposalDetail) => {
    qc.setQueryData(detailKey(saved.id), saved)
    return qc.invalidateQueries({ queryKey: [...KEY, 'list'] })
  }
}

/** Hoàn thành / hủy đổi tồn và hàng đợi DQG → làm mới cả các nơi đó. */
function useStoreDocAndStock() {
  const qc = useQueryClient()
  const storeDoc = useStoreDoc()
  return (saved: DisposalDetail) =>
    Promise.all([
      storeDoc(saved),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: KEY_TRANSACTIONS }),
      qc.invalidateQueries({ queryKey: KEY_STATUS }),
    ])
}

export function useCreateDisposal() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async (input: CreateDisposalInput) =>
      disposalDetailSchema.parse((await api.post('/disposals', input)).data),
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useUpdateDisposal() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateDisposalInput }) =>
      disposalDetailSchema.parse((await api.put(`/disposals/${id}`, input)).data),
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useCompleteDisposal() {
  const after = useStoreDocAndStock()
  return useMutation({
    mutationFn: async (id: string) =>
      disposalDetailSchema.parse((await api.post(`/disposals/${id}/complete`)).data),
    onSuccess: after,
    onError: handledByCaller,
  })
}

export function useCancelDisposal() {
  const after = useStoreDocAndStock()
  return useMutation({
    mutationFn: async (id: string) =>
      disposalDetailSchema.parse((await api.post(`/disposals/${id}/cancel`)).data),
    onSuccess: after,
    onError: handledByCaller,
  })
}

/** Ngôi sao ở danh sách. Chỉ làm mới danh sách. */
export function useToggleDisposalFavourite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post(`/disposals/${id}/favourite`)).data as { isFavourite: boolean },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  })
}
