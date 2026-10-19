import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  purchaseReturnDetailSchema,
  purchaseReturnPageSchema,
  returnableReceiptSchema,
  type CreatePurchaseReturnInput,
  type PurchaseReturnDetail,
  type PurchaseReturnStatus,
  type PurchaseReturnSummary,
  type UpdatePurchaseReturnInput,
  type UpdatePurchaseReturnMetaInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { KEY_STATUS, KEY_TRANSACTIONS } from './use-dqg'

const KEY = ['purchase-returns']
const detailKey = (id: string | undefined) => [...KEY, 'detail', id]

export interface PurchaseReturnsParams {
  branchId?: string | null
  code?: string
  /** YYYY-MM-DD, theo ngày local của thời gian trả. */
  from?: string
  to?: string
  statuses?: PurchaseReturnStatus[]
  createdBy?: string[]
  returnerIds?: string[]
  expenseTypeIds?: string[]
  productQ?: string
  supplierQ?: string
  noteQ?: string
  receiptQ?: string
  /** 'code' | 'returnedAt', tiền tố '-' = giảm dần. */
  sort?: string
  page?: number
  pageSize?: number
}

const csv = (v?: string[]) => (v?.length ? v.join(',') : undefined)
/** Mảng → chuỗi phân tách dấu phẩy; axios bỏ qua undefined. */
const toQuery = ({ statuses, createdBy, returnerIds, expenseTypeIds, branchId, ...rest }: PurchaseReturnsParams) => ({
  ...rest,
  branchId: branchId ?? undefined,
  statuses: csv(statuses),
  createdBy: csv(createdBy),
  returnerIds: csv(returnerIds),
  expenseTypeIds: csv(expenseTypeIds),
})

export function usePurchaseReturns(params: PurchaseReturnsParams) {
  return useQuery({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: Boolean(params.branchId),
    placeholderData: (prev) => prev,
    queryFn: async () => purchaseReturnPageSchema.parse((await api.get('/purchase-returns', { params: toQuery(params) })).data),
  })
}

/** Toàn bộ phiếu khớp lọc — Xuất file tổng quan. */
export async function fetchAllPurchaseReturns(params: PurchaseReturnsParams): Promise<PurchaseReturnSummary[]> {
  const { data } = await api.get('/purchase-returns', { params: { ...toQuery(params), page: 1, pageSize: 100_000 } })
  return purchaseReturnPageSchema.parse(data).items
}

/** Chi tiết nhiều phiếu — Xuất file chi tiết. */
export async function fetchPurchaseReturnDetails(ids: string[]): Promise<PurchaseReturnDetail[]> {
  return Promise.all(ids.map(async (id) => purchaseReturnDetailSchema.parse((await api.get(`/purchase-returns/${id}`)).data)))
}

export function usePurchaseReturn(id: string | undefined) {
  return useQuery<PurchaseReturnDetail>({
    queryKey: detailKey(id),
    enabled: Boolean(id),
    queryFn: async () => purchaseReturnDetailSchema.parse((await api.get(`/purchase-returns/${id}`)).data),
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên chi nhánh cho ô Người trả / Người tạo (không cần user:read). */
export function usePurchaseReturnStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId ?? 'all'],
    staleTime: 5 * 60_000,
    queryFn: async () =>
      staffSchema.parse((await api.get('/purchase-returns/staff', { params: { branchId: branchId ?? undefined } })).data),
  })
}

/** Giá vốn / đơn vị gốc theo thuốc — "Giá nhập" khi trả nhanh. */
export function usePurchaseReturnCosts(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'costs', branchId],
    enabled: Boolean(branchId),
    staleTime: 60_000,
    queryFn: async () =>
      z.record(z.string(), z.number()).parse((await api.get('/purchase-returns/costs', { params: { branchId } })).data),
  })
}

/** Các lô còn trả được của phiếu nhập gốc (chế độ trả theo phiếu). Không cache lâu: tồn đổi liên tục. */
export function useReturnableReceipt(receiptId: string | undefined) {
  return useQuery({
    queryKey: [...KEY, 'returnable', receiptId],
    enabled: Boolean(receiptId),
    queryFn: async () => returnableReceiptSchema.parse((await api.get(`/goods-receipts/${receiptId}/returnable`)).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Ghi phiếu vào cache chi tiết rồi làm mới danh sách. */
function useStoreDoc() {
  const qc = useQueryClient()
  return (saved: PurchaseReturnDetail) => {
    qc.setQueryData(detailKey(saved.id), saved)
    return qc.invalidateQueries({ queryKey: [...KEY, 'list'] })
  }
}

/** Hoàn thành / hủy đổi tồn, nợ NCC, còn trả được của phiếu nhập, hàng đợi DQG → làm mới các nơi đó. */
function useStoreDocAndEffects() {
  const qc = useQueryClient()
  const storeDoc = useStoreDoc()
  return (saved: PurchaseReturnDetail) =>
    Promise.all([
      storeDoc(saved),
      qc.invalidateQueries({ queryKey: [...KEY, 'returnable'] }),
      qc.invalidateQueries({ queryKey: ['goods-receipts'] }),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: ['suppliers'] }),
      qc.invalidateQueries({ queryKey: ['supplier-debt'] }),
      qc.invalidateQueries({ queryKey: KEY_TRANSACTIONS }),
      qc.invalidateQueries({ queryKey: KEY_STATUS }),
    ])
}

export function useCreatePurchaseReturn() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async (input: CreatePurchaseReturnInput) =>
      purchaseReturnDetailSchema.parse((await api.post('/purchase-returns', input)).data),
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useUpdatePurchaseReturn() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdatePurchaseReturnInput }) =>
      purchaseReturnDetailSchema.parse((await api.put(`/purchase-returns/${id}`, input)).data),
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useUpdatePurchaseReturnMeta() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdatePurchaseReturnMetaInput }) =>
      purchaseReturnDetailSchema.parse((await api.patch(`/purchase-returns/${id}/meta`, input)).data),
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useCompletePurchaseReturn() {
  const after = useStoreDocAndEffects()
  return useMutation({
    mutationFn: async (id: string) =>
      purchaseReturnDetailSchema.parse((await api.post(`/purchase-returns/${id}/complete`)).data),
    onSuccess: after,
    onError: handledByCaller,
  })
}

/** Ngôi sao ở danh sách. Chỉ làm mới danh sách. */
export function useTogglePurchaseReturnFavourite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.post(`/purchase-returns/${id}/favourite`)).data as { isFavourite: boolean },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  })
}

export function useCancelPurchaseReturn() {
  const after = useStoreDocAndEffects()
  return useMutation({
    mutationFn: async (id: string) =>
      purchaseReturnDetailSchema.parse((await api.post(`/purchase-returns/${id}/cancel`)).data),
    onSuccess: after,
    onError: handledByCaller,
  })
}
