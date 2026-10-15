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
    queryFn: async () => goodsReceiptPageSchema.parse((await api.get('/goods-receipts', { params: toQuery(params) })).data),
  })
}

/** Toàn bộ phiếu khớp lọc — cho Xuất file. */
export async function fetchAllGoodsReceipts(params: GoodsReceiptsParams): Promise<GoodsReceiptSummary[]> {
  const { data } = await api.get('/goods-receipts', { params: { ...toQuery(params), page: 1, pageSize: 100_000 } })
  return goodsReceiptPageSchema.parse(data).items
}

/** Chi tiết nhiều phiếu — cho "File chi tiết". */
export async function fetchGoodsReceiptDetails(ids: string[]): Promise<GoodsReceiptWithLines[]> {
  return Promise.all(ids.map(async (id) => goodsReceiptWithLinesSchema.parse((await api.get(`/goods-receipts/${id}`)).data)))
}

export function useGoodsReceipt(id: string | undefined) {
  return useQuery<GoodsReceiptWithLines>({
    queryKey: [...KEY, 'detail', id],
    enabled: Boolean(id),
    queryFn: async () =>
      goodsReceiptWithLinesSchema.parse((await api.get(`/goods-receipts/${id}`)).data),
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

export function useCreateGoodsReceipt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateGoodsReceiptInput) =>
      goodsReceiptWithLinesSchema.parse((await api.post('/goods-receipts', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateGoodsReceipt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateGoodsReceiptInput }) =>
      goodsReceiptWithLinesSchema.parse((await api.put(`/goods-receipts/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useConfirmGoodsReceipt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      goodsReceiptWithLinesSchema.parse((await api.post(`/goods-receipts/${id}/confirm`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCancelGoodsReceipt() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      goodsReceiptWithLinesSchema.parse((await api.post(`/goods-receipts/${id}/cancel`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Tab Lịch sử thanh toán (cần supplier_debt:view). */
export function useGoodsReceiptPayments(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'payments', id],
    enabled,
    queryFn: async () => z.array(goodsReceiptPaymentRowSchema).parse((await api.get(`/goods-receipts/${id}/payments`)).data),
  })
}

/** Phiếu đã nhập: sửa Người nhập / Ngày nhập / Ghi chú. */
export function useUpdateGoodsReceiptMeta() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateGoodsReceiptMetaInput }) =>
      goodsReceiptWithLinesSchema.parse((await api.patch(`/goods-receipts/${id}/meta`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

const staffSchema = z.array(z.object({ id: z.string(), fullName: z.string() }))

/** Nhân viên chi nhánh để chọn "Người nhập". */
export function useGoodsReceiptStaff(branchId: string | null | undefined) {
  return useQuery({
    queryKey: [...KEY, 'staff', branchId],
    enabled: Boolean(branchId),
    staleTime: 60_000,
    queryFn: async () => staffSchema.parse((await api.get('/goods-receipts/staff', { params: { branchId } })).data),
  })
}
