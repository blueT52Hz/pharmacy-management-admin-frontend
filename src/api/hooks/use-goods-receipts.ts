import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  goodsReceiptWithLinesSchema,
  type CreateGoodsReceiptInput,
  type GoodsReceiptStatus,
  type GoodsReceiptWithLines,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['goods-receipts']
const listSchema = z.array(goodsReceiptWithLinesSchema)

export interface UseGoodsReceiptsParams {
  branchId: string | null | undefined
  status?: GoodsReceiptStatus
  q?: string
}

export function useGoodsReceipts(params: UseGoodsReceiptsParams) {
  return useQuery<GoodsReceiptWithLines[]>({
    // branchId nằm trong key: đổi chi nhánh không được thấy phiếu của chi nhánh cũ.
    queryKey: [...KEY, params.branchId, params],
    enabled: Boolean(params.branchId),
    queryFn: async () =>
      listSchema.parse((await api.get('/goods-receipts', { params })).data),
  })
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
