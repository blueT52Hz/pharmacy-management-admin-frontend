import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  stockTransferDetailSchema,
  type CreateStockTransferInput,
  type ReceiveTransferInput,
  type StockTransferDetail,
  type TransferStatus,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['stock-transfers']
const listSchema = z.array(stockTransferDetailSchema)

export interface UseStockTransfersParams {
  branchId: string | null | undefined
  status?: TransferStatus
  /** incoming: branchId là bên nhận; outgoing: bên gửi. Bỏ trống: cả hai. */
  direction?: 'incoming' | 'outgoing'
  q?: string
}

export function useStockTransfers(params: UseStockTransfersParams) {
  return useQuery<StockTransferDetail[]>({
    // branchId nằm trong key: đổi chi nhánh không được thấy phiếu của chi nhánh cũ.
    queryKey: [...KEY, params.branchId, params],
    enabled: Boolean(params.branchId),
    queryFn: async () =>
      listSchema.parse((await api.get('/stock-transfers', { params })).data),
  })
}

export function useStockTransfer(id: string | undefined) {
  return useQuery<StockTransferDetail>({
    queryKey: [...KEY, 'detail', id],
    enabled: Boolean(id),
    queryFn: async () =>
      stockTransferDetailSchema.parse((await api.get(`/stock-transfers/${id}`)).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Chỉ đổi phiếu, không đụng tồn (create, update, submit, reject). */
function useInvalidateTransfers() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['stock-transfers'] })
}

/**
 * Đổi tồn (approve, receive, cancel) → làm mới cả phiếu, tồn kho VÀ hàng đi
 * đường. Thiếu 'stock-in-transit' thì khối "đang chuyển" trên /stock hiện số cũ.
 */
function useInvalidateWithStock() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['stock-transfers'] }),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
      qc.invalidateQueries({ queryKey: ['stock-in-transit'] }),
    ])
}

export function useCreateStockTransfer() {
  const invalidate = useInvalidateTransfers()
  return useMutation({
    mutationFn: async (input: CreateStockTransferInput) =>
      stockTransferDetailSchema.parse((await api.post('/stock-transfers', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateStockTransfer() {
  const invalidate = useInvalidateTransfers()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateStockTransferInput }) =>
      stockTransferDetailSchema.parse((await api.put(`/stock-transfers/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useSubmitTransfer() {
  const invalidate = useInvalidateTransfers()
  return useMutation({
    mutationFn: async (id: string) =>
      stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/submit`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useRejectTransfer() {
  const invalidate = useInvalidateTransfers()
  return useMutation({
    mutationFn: async (id: string) =>
      stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/reject`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useApproveTransfer() {
  const invalidate = useInvalidateWithStock()
  return useMutation({
    mutationFn: async (id: string) =>
      stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/approve`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useReceiveTransfer() {
  const invalidate = useInvalidateWithStock()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: ReceiveTransferInput }) =>
      stockTransferDetailSchema.parse(
        (await api.post(`/stock-transfers/${id}/receive`, input)).data
      ),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useCancelTransfer() {
  const invalidate = useInvalidateWithStock()
  return useMutation({
    mutationFn: async (id: string) =>
      stockTransferDetailSchema.parse((await api.post(`/stock-transfers/${id}/cancel`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
