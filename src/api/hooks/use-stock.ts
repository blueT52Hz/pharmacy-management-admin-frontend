import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import {
  inTransitRowSchema,
  stockRowSchema,
  type InTransitRow,
  type StockRow,
} from '@/api/contract'
import { api } from '@/api/client'

const rowsSchema = z.array(stockRowSchema)

export interface UseStockParams {
  branchId: string | null | undefined
  drugId?: string
  q?: string
  expiryStatus?: string
}

/**
 * Tồn theo lô của MỘT chi nhánh. branchId BẮT BUỘC nằm trong queryKey: đổi
 * chi nhánh là dữ liệu khác hẳn, thiếu nó React Query sẽ trả cache chi nhánh
 * trước (rò dữ liệu nhìn như lỗi hiển thị).
 */
export function useStock(params: UseStockParams) {
  return useQuery<StockRow[]>({
    queryKey: ['stock', params.branchId, params],
    enabled: Boolean(params.branchId),
    queryFn: async () =>
      rowsSchema.parse((await api.get('/stock', { params })).data),
  })
}

/** Lô sắp hết hạn trong `days` ngày tới (gồm cả lô đã quá hạn). */
export function useExpiringStock(params: {
  branchId: string | null | undefined
  days: number
}) {
  return useQuery<StockRow[]>({
    queryKey: ['stock', 'expiring', params.branchId, params.days],
    enabled: Boolean(params.branchId),
    queryFn: async () =>
      rowsSchema.parse((await api.get('/stock/expiring', { params })).data),
  })
}

/**
 * Hàng đang đi đường (đã trừ kho gửi, chưa cộng kho nhận) liên quan tới chi
 * nhánh. Key riêng 'stock-in-transit' — mutation chuyển kho phải invalidate nó.
 */
export function useInTransitStock(branchId: string | null | undefined) {
  return useQuery<InTransitRow[]>({
    queryKey: ['stock-in-transit', branchId],
    enabled: Boolean(branchId),
    queryFn: async () =>
      z
        .array(inTransitRowSchema)
        .parse((await api.get('/stock/in-transit', { params: { branchId } })).data),
  })
}
