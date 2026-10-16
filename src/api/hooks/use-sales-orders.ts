import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  allocationPreviewSchema,
  salesOrderDetailSchema,
  type AllocationPreview,
  type CreateSalesOrderInput,
  type PreviewAllocationRequest,
  type SalesOrderDetail,
  type SalesOrderStatus,
} from '@/api/contract'
import { api } from '@/api/client'

const KEY = ['sales-orders']
const listSchema = z.array(salesOrderDetailSchema)
const previewListSchema = z.array(allocationPreviewSchema)

export interface UseSalesOrdersParams {
  branchId: string | null | undefined
  status?: SalesOrderStatus
  q?: string
}

export function useSalesOrders(params: UseSalesOrdersParams) {
  return useQuery<SalesOrderDetail[]>({
    // branchId nằm trong key: đổi chi nhánh không được thấy hoá đơn của chi nhánh cũ.
    queryKey: [...KEY, params.branchId, params],
    enabled: Boolean(params.branchId),
    queryFn: async () =>
      listSchema.parse((await api.get('/sales-orders', { params })).data),
  })
}

export function useSalesOrder(id: string | undefined) {
  return useQuery<SalesOrderDetail>({
    queryKey: [...KEY, 'detail', id],
    enabled: Boolean(id),
    queryFn: async () =>
      salesOrderDetailSchema.parse((await api.get(`/sales-orders/${id}`)).data),
  })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

/** Bán/huỷ làm tồn kho đổi → làm mới cả hoá đơn lẫn tồn kho; Tổng bán / lịch sử của KH cũng đổi. */
function useInvalidate() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['sales-orders'] }),
      qc.invalidateQueries({ queryKey: ['customers'] }),
      qc.invalidateQueries({ queryKey: ['stock'] }),
      qc.invalidateQueries({ queryKey: ['drugs'] }),
      qc.invalidateQueries({ queryKey: ['drug-detail'] }),
    ])
}

export function useCreateSalesOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateSalesOrderInput) =>
      salesOrderDetailSchema.parse((await api.post('/sales-orders', input)).data),
    // Tạo nháp chưa đụng tồn, chỉ cần làm mới danh sách hoá đơn.
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sales-orders'] }),
    onError: handledByCaller,
  })
}

export function useCompleteSalesOrder() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      salesOrderDetailSchema.parse((await api.post(`/sales-orders/${id}/complete`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Huỷ nháp không đụng tồn kho nhưng dùng chung invalidate cho đơn giản. */
export function useCancelDraftSalesOrder() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      salesOrderDetailSchema.parse((await api.post(`/sales-orders/${id}/cancel-draft`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useVoidSalesOrder() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      salesOrderDetailSchema.parse((await api.post(`/sales-orders/${id}/void`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/**
 * Xem trước FEFO. Dùng useMutation (không useQuery) để màn hình tự quyết thời
 * điểm gọi (debounce) — useQuery sẽ gọi lại mỗi lần giỏ đổi một ký tự.
 * Chỉ đọc, không đổi dữ liệu nên không invalidate gì.
 */
export function usePreviewAllocation() {
  return useMutation<AllocationPreview[], Error, PreviewAllocationRequest>({
    mutationFn: async (input) =>
      previewListSchema.parse((await api.post('/sales-orders/preview-allocation', input)).data),
    onError: handledByCaller,
  })
}
