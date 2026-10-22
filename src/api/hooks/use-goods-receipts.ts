import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  goodsReceiptPageSchema,
  goodsReceiptPaymentRowSchema,
  goodsReceiptWithLinesSchema,
  type CreateGoodsReceiptInput,
  type GoodsReceiptPage,
  type GoodsReceiptStatus,
  type GoodsReceiptSummary,
  type GoodsReceiptWithLines,
  type UpdateGoodsReceiptMetaInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { useAuthStore } from '@/stores/auth-store'
import {
  beCancelReceipt, beConfirmReceipt, beCreateReceipt, beFetchAllReceipts, beListReceipts, beReceiptDetail,
  beReceiptDetails, beUpdateReceipt, beUpdateReceiptPayment, type BeReceiptWrite,
} from './goods-receipts-be-api'

const KEY = ['goods-receipts']

export interface GoodsReceiptsParams {
  branchId?: string | null
  code?: string
  /** YYYY-MM-DD theo Ngày nhập. */
  from?: string
  to?: string
  statuses?: GoodsReceiptStatus[]
  createdBy?: string[]
  receiverIds?: string[]
  invoiceNo?: string
  expenseTypeIds?: string[]
  productQ?: string
  supplierQ?: string
  lotQ?: string
  noteQ?: string
  itemNoteQ?: string
  /** 'code' | '-code' | 'receiptDate' | '-receiptDate'; mặc định '-receiptDate'. */
  sort?: string
  page?: number
  pageSize?: number
}

const csv = (v?: string[]) => (v?.length ? v.join(',') : undefined)
/** Mảng → chuỗi phân tách dấu phẩy; axios bỏ qua undefined. */
const toQuery = ({ statuses, createdBy, receiverIds, expenseTypeIds, branchId, ...rest }: GoodsReceiptsParams) => ({
  ...rest,
  branchId: branchId ?? undefined,
  statuses: csv(statuses),
  createdBy: csv(createdBy),
  receiverIds: csv(receiverIds),
  expenseTypeIds: csv(expenseTypeIds),
})

export function useGoodsReceipts(params: GoodsReceiptsParams) {
  return useQuery<GoodsReceiptPage>({
    // branchId nằm trong params → trong key: đổi chi nhánh không thấy phiếu chi nhánh cũ.
    queryKey: [...KEY, 'list', params],
    enabled: Boolean(params.branchId),
    placeholderData: (prev) => prev,
    queryFn: async () =>
      isRealDomain('goods-receipt')
        ? beListReceipts(params)
        : goodsReceiptPageSchema.parse((await api.get('/goods-receipts', { params: toQuery(params) })).data),
  })
}

/** Toàn bộ phiếu khớp lọc — cho Xuất file. */
export async function fetchAllGoodsReceipts(params: GoodsReceiptsParams): Promise<GoodsReceiptSummary[]> {
  if (isRealDomain('goods-receipt')) return beFetchAllReceipts(params)
  const { data } = await api.get('/goods-receipts', { params: { ...toQuery(params), page: 1, pageSize: 100_000 } })
  return goodsReceiptPageSchema.parse(data).items
}

/** Chi tiết nhiều phiếu — cho "File chi tiết". */
export async function fetchGoodsReceiptDetails(ids: string[]): Promise<GoodsReceiptWithLines[]> {
  if (isRealDomain('goods-receipt')) return beReceiptDetails(ids)
  return Promise.all(ids.map(async (id) => goodsReceiptWithLinesSchema.parse((await api.get(`/goods-receipts/${id}`)).data)))
}

export function useGoodsReceipt(id: string | undefined) {
  return useQuery<GoodsReceiptWithLines>({
    queryKey: [...KEY, 'detail', id],
    enabled: Boolean(id),
    queryFn: async () =>
      isRealDomain('goods-receipt')
        ? beReceiptDetail(id!)
        : goodsReceiptWithLinesSchema.parse((await api.get(`/goods-receipts/${id}`)).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/**
 * Xác nhận phiếu làm tồn kho đổi → phải làm mới cả phiếu nhập lẫn tồn kho,
 * nếu không màn hình tồn kho hiện số cũ.
 */
function useInvalidate() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['goods-receipts'] }),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      // Xác nhận/hủy phiếu đổi Tổng mua + lịch sử nhập của NCC.
      qc.invalidateQueries({ queryKey: ['suppliers'] }),
      // Xác nhận phiếu có "Tiền trả NCC" sinh phiếu thanh toán → sổ nợ đổi.
      qc.invalidateQueries({ queryKey: ['supplier-debt'] }),
    ])
}

/**
 * Chế độ BE: đưa lô vừa nhập/huỷ vào store mock (POS, tồn kho mock thấy ngay) TRƯỚC khi invalidate. Cầu nối kho
 * import lười để mock không vào bundle đường BE chính. Lỗi replay chỉ cảnh báo: BE đã ghi xong, không được
 * làm mutation reject.
 */
async function replayToMockStore(write: BeReceiptWrite, mode: 'confirm' | 'cancel') {
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-replay')
    mod.applyBeReceiptToStore(write.raw, mode, useAuthStore.getState().auth.user?.id ?? 'be-unknown')
  } catch (error) {
    console.warn('[stock-bridge] không đồng bộ được tồn kho BE vào store mock', error)
  }
}

export function useCreateGoodsReceipt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateGoodsReceiptInput) =>
      isRealDomain('goods-receipt')
        ? (await beCreateReceipt(input)).view
        : goodsReceiptWithLinesSchema.parse((await api.post('/goods-receipts', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateGoodsReceipt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateGoodsReceiptInput }) =>
      isRealDomain('goods-receipt')
        ? (await beUpdateReceipt(id, input)).view
        : goodsReceiptWithLinesSchema.parse((await api.put(`/goods-receipts/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useConfirmGoodsReceipt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      if (!isRealDomain('goods-receipt'))
        return goodsReceiptWithLinesSchema.parse((await api.post(`/goods-receipts/${id}/confirm`)).data)
      const write = await beConfirmReceipt(id)
      await replayToMockStore(write, 'confirm')
      return write.view
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Mock chỉ huỷ nháp, không lý do (truyền id). BE: `{id, reason}` bắt buộc lý do, huỷ được cả phiếu đã xác nhận. */
export function useCancelGoodsReceipt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (arg: string | { id: string; reason?: string }) => {
      const { id, reason } = typeof arg === 'string' ? { id: arg, reason: undefined } : arg
      if (!isRealDomain('goods-receipt'))
        return goodsReceiptWithLinesSchema.parse((await api.post(`/goods-receipts/${id}/cancel`)).data)
      if (!reason?.trim()) throw new Error('Cần nhập lý do huỷ phiếu')
      const write = await beCancelReceipt(id, reason.trim())
      // Replay tự bỏ qua phiếu nháp (chỉ phiếu đã xác nhận mới có tồn để đảo).
      await replayToMockStore(write, 'cancel')
      return write.view
    },
    onSuccess: () => { void invalidate() },
    onError: handledByCaller,
  })
}

/** Chỉ chế độ BE: cập nhật TỔNG đã trả NCC của một phiếu (`PATCH /:id/payment`). */
export function useUpdateGoodsReceiptPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, paidAmount }: { id: string; paidAmount: number }) => {
      if (!isRealDomain('goods-receipt')) throw new Error('Chức năng này chỉ có khi nối BE thật')
      return (await beUpdateReceiptPayment(id, paidAmount)).view
    },
    onSuccess: () => {
      for (const k of ['goods-receipts', 'suppliers', 'supplier-debt']) void qc.invalidateQueries({ queryKey: [k] })
    },
    onError: handledByCaller,
  })
}

/** Tab Lịch sử thanh toán (cần supplier-debt:read). */
export function useGoodsReceiptPayments(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'payments', id],
    // BE không có chứng từ thanh toán theo phiếu → tab chỉ hiện BeMissingNote + đã trả luỹ kế.
    enabled: enabled && !isRealDomain('goods-receipt'),
    queryFn: async () => z.array(goodsReceiptPaymentRowSchema).parse((await api.get(`/goods-receipts/${id}/payments`)).data),
  })
}

/** Phiếu đã nhập: sửa Người nhập / Ngày nhập / Ghi chú. */
export function useUpdateGoodsReceiptMeta() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateGoodsReceiptMetaInput }) => {
      if (isRealDomain('goods-receipt')) throw new Error('BE chưa hỗ trợ sửa thông tin phiếu đã nhập')
      return goodsReceiptWithLinesSchema.parse((await api.patch(`/goods-receipts/${id}/meta`, input)).data)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên chi nhánh để chọn "Người nhập". */
export function useGoodsReceiptStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId],
    // BE không có "Người nhập" → không gọi `/goods-receipts/staff`.
    enabled: Boolean(branchId) && !isRealDomain('goods-receipt'),
    staleTime: 60_000,
    queryFn: async () => staffSchema.parse((await api.get('/goods-receipts/staff', { params: { branchId } })).data),
  })
}
