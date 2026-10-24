import { useQuery } from '@tanstack/react-query'
import {
  MOVEMENT_SUMMARY_MAX_DAYS,
  type LowStockRow,
  type MovementSummary,
} from '@/api/contract'
import { api } from '@/api/client'
import {
  beLowStockResultSchema,
  beMovementSummarySchema,
  toFeLowStockRow,
  toFeMovementSummary,
} from '@/api/adapters/be-stock-report-adapter'
import { isRealDomain } from '@/api/real-domains'

/** Số dòng mỗi trang Sắp hết hàng (BE trả mảng trần, không có total). */
export const LOW_STOCK_PAGE_SIZE = 50

/**
 * Sắp hết hàng (BE `/stock/reports/low-stock`): bắt buộc `branchId` (thiếu → BE 400 1002) nên chỉ gọi khi đã chọn
 * chi nhánh. Không có total → còn trang sau khi đủ 50 dòng (trang cuối đúng 50 → trang sau rỗng, chấp nhận — R17).
 */
export function useLowStockReport(params: { branchId?: string; page: number }) {
  return useQuery<{ rows: LowStockRow[]; hasNext: boolean }>({
    queryKey: ['reports', 'low-stock', params.branchId ?? 'none', params.page],
    enabled: !!params.branchId && isRealDomain('report-stock'),
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await api.get('/stock/reports/low-stock', {
        params: { branchId: params.branchId, page: params.page, limit: LOW_STOCK_PAGE_SIZE },
      })
      const rows = beLowStockResultSchema.parse(res.data).map(toFeLowStockRow)
      return { rows, hasNext: rows.length === LOW_STOCK_PAGE_SIZE }
    },
  })
}

const MS_PER_DAY = 86_400_000

/** Số ngày bao gồm hai đầu của kỳ `YYYY-MM-DD`; NaN nếu sai định dạng. */
function inclusiveDays(from: string, to: string): number {
  return Math.floor((Date.parse(to) - Date.parse(from)) / MS_PER_DAY) + 1
}

/**
 * Xuất nhập tồn (BE `/stock/reports/movement-summary`): chỉ gửi `branchId?, fromDate, toDate` (DTO không có
 * page/limit — gửi thừa là 400). Kỳ ngược hoặc > 366 ngày → không gọi (UI tự báo).
 */
export function useMovementSummary(params: { branchId?: string; fromDate: string; toDate: string }) {
  const days = inclusiveDays(params.fromDate, params.toDate)
  const validRange = Number.isFinite(days) && days >= 1 && days <= MOVEMENT_SUMMARY_MAX_DAYS
  return useQuery<MovementSummary>({
    queryKey: ['reports', 'movement-summary', params.branchId ?? 'all', params.fromDate, params.toDate],
    enabled: validRange && isRealDomain('report-stock'),
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () =>
      toFeMovementSummary(
        beMovementSummarySchema.parse(
          (
            await api.get('/stock/reports/movement-summary', {
              params: { branchId: params.branchId, fromDate: params.fromDate, toDate: params.toDate },
            })
          ).data
        )
      ),
  })
}
