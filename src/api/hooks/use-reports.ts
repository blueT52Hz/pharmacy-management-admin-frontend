import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import {
  expiringLotRowSchema,
  inventoryReportSchema,
  salesReportSchema,
  type ExpiringLotRow,
  type InventoryReport,
  type ReportRange,
  type SalesReport,
} from '@/api/contract'
import { api } from '@/api/client'

/**
 * Mảng nối bằng dấu phẩy (`branchIds=a,b`) — cùng quy ước với use-drugs.ts.
 * Mảng rỗng/undefined = không gửi = server dùng mọi chi nhánh user được xem.
 */
const csv = (xs?: string[]) => (xs && xs.length > 0 ? xs.join(',') : undefined)

/**
 * queryKey chứa đủ tham số lọc, nhất là branchIds: thiếu thì đổi phạm vi chi
 * nhánh sẽ hiện cache của phạm vi cũ.
 */
export function useSalesReport(range: ReportRange) {
  return useQuery<SalesReport>({
    queryKey: ['reports', 'sales', range.from, range.to, csv(range.branchIds) ?? 'all'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () =>
      salesReportSchema.parse(
        (
          await api.get('/reports/sales', {
            params: { from: range.from, to: range.to, branchIds: csv(range.branchIds) },
          })
        ).data
      ),
  })
}

export function useInventoryReport(branchIds?: string[]) {
  return useQuery<InventoryReport>({
    queryKey: ['reports', 'inventory', csv(branchIds) ?? 'all'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () =>
      inventoryReportSchema.parse(
        (await api.get('/reports/inventory', { params: { branchIds: csv(branchIds) } })).data
      ),
  })
}

export function useExpiringLots(params: { days: number; branchIds?: string[] }) {
  return useQuery<ExpiringLotRow[]>({
    queryKey: ['reports', 'expiring', params.days, csv(params.branchIds) ?? 'all'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () =>
      z.array(expiringLotRowSchema).parse(
        (
          await api.get('/reports/expiring', {
            params: { days: params.days, branchIds: csv(params.branchIds) },
          })
        ).data
      ),
  })
}
