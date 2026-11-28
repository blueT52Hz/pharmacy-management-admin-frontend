import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import {
  inTransitRowSchema,
  stockRowSchema,
  type InTransitRow,
  type StockRow,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import type { ListScopeOpts } from './list-scope'
import { beInTransitRows } from './transfers-be-api'

const rowsSchema = z.array(stockRowSchema)

export interface UseStockParams {
  branchId: string | null | undefined
  drugId?: string
  q?: string
  expiryStatus?: string
}

/**
 * R1 (đợt 5): hook này và `/stock/expiring`, `/stock/in-transit` LUÔN đọc store mock (handler `/api/stock*` luôn
 * đăng ký kể cả khi `stock` thật) — ~12 màn mock (POS, editor kho…) ghi store theo id lô mock; store đã được
 * cầu nối kho đợt 4 nạp từ BE. Màn BE dùng `use-stock-batches.ts`. Gộp lại ở đợt 6/7.
 *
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
export function useInTransitStock(branchId: string | null | undefined, opts?: ListScopeOpts) {
  return useQuery<InTransitRow[]>({
    queryKey: ['stock-in-transit', branchId ?? null],
    // `enabled` (màn hỗ trợ Toàn chuỗi): branchId null = toàn chuỗi, chỉ BE thật hỗ trợ.
    enabled: opts?.enabled ?? Boolean(branchId),
    queryFn: async () =>
      isRealDomain('stock-transfer')
        ? beInTransitRows(branchId ?? null)
        : z.array(inTransitRowSchema).parse((await api.get('/stock/in-transit', { params: { branchId } })).data),
  })
}
