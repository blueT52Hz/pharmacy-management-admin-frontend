import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  purchaseExpenseTypeSchema,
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
import { isRealDomain } from '@/api/real-domains'
import type { ListScopeOpts } from './list-scope'
import type { BeLotDrugResolver } from '@/api/adapters/be-adjustment-payload'
import {
  bePurchaseReturnCancel, bePurchaseReturnConfirm, bePurchaseReturnCreate, bePurchaseReturnDetail,
  bePurchaseReturnFetchAll, bePurchaseReturnList, bePurchaseReturnReturnable, bePurchaseReturnUpdate,
} from './purchase-returns-be-api'
import { beAdjustmentStaff, beToggleAdjustmentFavourite } from './adjustments-be-api'
import { mapConcurrent } from './be-map-concurrent'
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

export function usePurchaseReturns(params: PurchaseReturnsParams, opts?: ListScopeOpts) {
  return useQuery({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: opts?.enabled ?? Boolean(params.branchId),
    // Giữ dữ liệu cũ khi chuyển trang/lọc; KHÔNG giữ khi đổi chi nhánh (tránh hiện phiếu chi nhánh cũ).
    placeholderData: (prev, prevQuery) =>
      (prevQuery?.queryKey[2] as { branchId?: string } | undefined)?.branchId === params.branchId ? prev : undefined,
    queryFn: async () =>
      isRealDomain('purchase-return')
        ? bePurchaseReturnList(params)
        : purchaseReturnPageSchema.parse((await api.get('/purchase-returns', { params: toQuery(params) })).data),
  })
}

/** Toàn bộ phiếu khớp lọc — Xuất file tổng quan. */
export async function fetchAllPurchaseReturns(params: PurchaseReturnsParams): Promise<PurchaseReturnSummary[]> {
  if (isRealDomain('purchase-return')) return bePurchaseReturnFetchAll(params)
  const { data } = await api.get('/purchase-returns', { params: { ...toQuery(params), page: 1, pageSize: 100_000 } })
  return purchaseReturnPageSchema.parse(data).items
}

/** Chi tiết nhiều phiếu — Xuất file chi tiết. */
export async function fetchPurchaseReturnDetails(rows: { id: string }[]): Promise<PurchaseReturnDetail[]> {
  const ids = rows.map((r) => r.id)
  // BE: dòng đã là detail (có `lines`) thì dùng lại; còn lại tải ≤5 song song.
  if (isRealDomain('purchase-return'))
    return mapConcurrent(rows, 5, async (r) => ('lines' in r ? (r as PurchaseReturnDetail) : bePurchaseReturnDetail(r.id)))
  return Promise.all(ids.map(async (id) => purchaseReturnDetailSchema.parse((await api.get(`/purchase-returns/${id}`)).data)))
}

export function usePurchaseReturn(id: string | undefined) {
  return useQuery<PurchaseReturnDetail>({
    queryKey: detailKey(id),
    enabled: Boolean(id),
    queryFn: async () =>
      isRealDomain('purchase-return')
        ? bePurchaseReturnDetail(id!)
        : purchaseReturnDetailSchema.parse((await api.get(`/purchase-returns/${id}`)).data),
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên chi nhánh cho ô Người trả / Người tạo (không cần user:read). */
export function usePurchaseReturnStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId ?? 'all'],
    staleTime: 5 * 60_000,
    queryFn: async () =>
      isRealDomain('purchase-return')
        ? beAdjustmentStaff(branchId)
        : staffSchema.parse((await api.get('/purchase-returns/staff', { params: { branchId: branchId ?? undefined } })).data),
  })
}

/** Giá vốn / đơn vị gốc theo thuốc — "Giá nhập" khi trả nhanh. */
export function usePurchaseReturnCosts(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'costs', branchId],
    // BE: giá vốn lấy từ `useDocStockRows().costs` (bình quân importPrice lô BE).
    enabled: Boolean(branchId) && !isRealDomain('purchase-return'),
    staleTime: 60_000,
    queryFn: async () =>
      z.record(z.string(), z.number()).parse((await api.get('/purchase-returns/costs', { params: { branchId } })).data),
  })
}

/** Các lô còn trả được của phiếu nhập gốc (chế độ trả theo phiếu). Không cache lâu: tồn đổi liên tục. */
export function useReturnableReceipt(receiptId: string | undefined) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: [...KEY, 'returnable', receiptId],
    enabled: Boolean(receiptId),
    queryFn: async () => {
      if (!isRealDomain('purchase-return')) {
        return returnableReceiptSchema.parse((await api.get(`/goods-receipts/${receiptId}/returnable`)).data)
      }
      // BE: lọc chi phí theo cờ "Hoàn lại khi trả hàng nhập" của danh mục loại chi phí (vẫn mock), khớp theo mã.
      const types = await qc.fetchQuery({
        queryKey: ['purchase-expense-types'],
        staleTime: 60_000,
        queryFn: async () => z.array(purchaseExpenseTypeSchema).parse((await api.get('/purchase-expense-types')).data),
      })
      const flagOf = new Map(types.map((t) => [t.code, t.refundOnReturn]))
      return bePurchaseReturnReturnable(receiptId as string, (code) => flagOf.get(code) ?? true)
    },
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

/** Hoàn thành / huỷ đổi tồn, nợ NCC, còn trả được của phiếu nhập, hàng đợi DQG → làm mới các nơi đó. */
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

/** BE: `drugOf` (lô → thuốc) để ghi chú theo thuốc thành `reason` dòng; mock bỏ qua. */
export function useCreatePurchaseReturn() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async (input: CreatePurchaseReturnInput & { drugOf?: BeLotDrugResolver }) => {
      const { drugOf, ...body } = input
      // BE: POST phiếu DRAFT (chưa ghi sổ kho).
      if (isRealDomain('purchase-return')) return bePurchaseReturnCreate(body, drugOf)
      return purchaseReturnDetailSchema.parse((await api.post('/purchase-returns', body)).data)
    },
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useUpdatePurchaseReturn() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ id, input, drugOf }: { id: string; input: UpdatePurchaseReturnInput; drugOf?: BeLotDrugResolver }) => {
      if (isRealDomain('purchase-return')) return bePurchaseReturnUpdate(id, input, drugOf)
      return purchaseReturnDetailSchema.parse((await api.put(`/purchase-returns/${id}`, input)).data)
    },
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useUpdatePurchaseReturnMeta() {
  const storeDoc = useStoreDoc()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdatePurchaseReturnMetaInput }) => {
      if (isRealDomain('purchase-return')) throw new Error('BE chưa hỗ trợ sửa thông tin phiếu đã trả')
      return purchaseReturnDetailSchema.parse((await api.patch(`/purchase-returns/${id}/meta`, input)).data)
    },
    onSuccess: storeDoc,
    onError: handledByCaller,
  })
}

export function useCompletePurchaseReturn() {
  const after = useStoreDocAndEffects()
  return useMutation({
    // BE: confirm phiếu nháp (ghi sổ kho) rồi replay vào store mock.
    mutationFn: async (id: string) =>
      isRealDomain('purchase-return')
        ? bePurchaseReturnConfirm(id)
        : purchaseReturnDetailSchema.parse((await api.post(`/purchase-returns/${id}/complete`)).data),
    onSuccess: after,
    onError: handledByCaller,
  })
}

/** Ngôi sao ở danh sách. Chỉ làm mới danh sách. */
export function useTogglePurchaseReturnFavourite() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      if (isRealDomain('purchase-return')) return beToggleAdjustmentFavourite(id)
      return (await api.post(`/purchase-returns/${id}/favourite`)).data as { isFavourite: boolean }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  })
}

/** Mock: truyền id. BE: `{id, reason}` — lý do bắt buộc, chỉ huỷ được phiếu nháp. */
export function useCancelPurchaseReturn() {
  const after = useStoreDocAndEffects()
  return useMutation({
    mutationFn: async (arg: string | { id: string; reason?: string }) => {
      const { id, reason } = typeof arg === 'string' ? { id: arg, reason: undefined } : arg
      if (!isRealDomain('purchase-return'))
        return purchaseReturnDetailSchema.parse((await api.post(`/purchase-returns/${id}/cancel`)).data)
      if (!reason?.trim()) throw new Error('Cần nhập lý do huỷ phiếu')
      return bePurchaseReturnCancel(id, reason.trim())
    },
    onSuccess: after,
    onError: handledByCaller,
  })
}
