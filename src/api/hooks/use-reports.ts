import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import {
  endOfDayReportSchema,
  expiringLotRowSchema,
  inventoryReportSchema,
  salesReportSchema,
  staffReportSchema,
  supplierReceiptsSchema,
  supplierReportSchema,
  type EndOfDayReport,
  type ExpiringLotRow,
  type InventoryReport,
  type ReportRange,
  type SalesReport,
  type SalesTopBy,
  type StaffReport,
  type SupplierReportReceipts,
  type SupplierReport,
} from '@/api/contract'
import { api } from '@/api/client'
import { beNearExpiryBatchSchema, toFeExpiringLotRow } from '@/api/adapters/be-stock-report-adapter'
import { isRealDomain } from '@/api/real-domains'
import { fetchAllBePages } from './be-fetch-all-pages'

/**
 * Mảng nối bằng dấu phẩy (`branchIds=a,b`) — cùng quy ước với use-drugs.ts.
 * Mảng rỗng/undefined = không gửi = server dùng mọi chi nhánh user được xem.
 */
const csv = (xs?: string[]) => (xs && xs.length > 0 ? xs.join(',') : undefined)

/**
 * queryKey chứa đủ tham số lọc, nhất là branchIds: thiếu thì đổi phạm vi chi
 * nhánh sẽ hiện cache của phạm vi cũ.
 */
export function useSalesReport(range: ReportRange, topBy: SalesTopBy = 'revenue') {
  return useQuery<SalesReport>({
    queryKey: ['reports', 'sales', range.from, range.to, csv(range.branchIds) ?? 'all', topBy],
    staleTime: 0,
    refetchOnMount: 'always',
    // Đổi cách xếp top / khoảng ngày: giữ số cũ trong lúc tải, không nháy cả tab về khung chờ.
    placeholderData: keepPreviousData,
    queryFn: async () =>
      salesReportSchema.parse(
        (
          await api.get('/reports/sales', {
            // Mặc định `revenue` không gửi (BE và mock cũ đều hiểu là doanh thu).
            params: {
              from: range.from,
              to: range.to,
              branchIds: csv(range.branchIds),
              topBy: topBy === 'revenue' ? undefined : topBy,
            },
          })
        ).data
      ),
  })
}

/**
 * Báo cáo cuối ngày (BE `GET /reports/end-of-day`, domain `report`). `date` YYYY-MM-DD giờ VN; `branchIds` rỗng =
 * mọi chi nhánh được xem. Không có mock → tắt khi domain `report` chưa thật.
 */
export function useEndOfDayReport(params: { date: string; branchIds?: string[] }) {
  return useQuery<EndOfDayReport>({
    queryKey: ['reports', 'end-of-day', params.date, csv(params.branchIds) ?? 'all'],
    enabled: isRealDomain('report') && !!params.date,
    staleTime: 0,
    refetchOnMount: 'always',
    // Đổi ngày / chi nhánh: giữ số cũ trong lúc tải, không nháy cả màn về khung chờ.
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      endOfDayReportSchema.parse(
        (await api.get('/reports/end-of-day', { signal, params: { date: params.date, branchIds: csv(params.branchIds) } }))
          .data
      ),
  })
}

/**
 * Báo cáo nhân viên (BE `GET /reports/staff`, domain `report`). Nơi gọi tự chặn khoảng > 92 ngày (`enabled`), BE
 * cũng trả 1002. Không có mock.
 */
export function useStaffReport(range: ReportRange, enabled = true) {
  return useQuery<StaffReport>({
    queryKey: ['reports', 'staff', range.from, range.to, csv(range.branchIds) ?? 'all'],
    enabled: enabled && isRealDomain('report'),
    staleTime: 0,
    refetchOnMount: 'always',
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      staffReportSchema.parse(
        (
          await api.get('/reports/staff', {
            signal,
            params: { from: range.from, to: range.to, branchIds: csv(range.branchIds) },
          })
        ).data
      ),
  })
}

/**
 * Báo cáo nhà cung cấp (BE `GET /reports/supplier`, domain `report`, ≤ 366 ngày). `supplierId` rỗng = mọi NCC.
 * Nơi gọi tự chặn khoảng ngày sai (`enabled`). Không có mock.
 */
export function useSupplierReport(range: ReportRange & { supplierId?: string }, enabled = true) {
  return useQuery<SupplierReport>({
    queryKey: ['reports', 'supplier', range.from, range.to, csv(range.branchIds) ?? 'all', range.supplierId ?? 'all'],
    enabled: enabled && isRealDomain('report'),
    staleTime: 0,
    refetchOnMount: 'always',
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      supplierReportSchema.parse(
        (
          await api.get('/reports/supplier', {
            signal,
            params: {
              from: range.from,
              to: range.to,
              branchIds: csv(range.branchIds),
              supplierId: range.supplierId || undefined,
            },
          })
        ).data
      ),
  })
}

/**
 * Phiếu nhập của một NCC / một chi nhánh trong báo cáo NCC (BE `GET /reports/supplier/receipts`). Chỉ gọi khi `enabled`
 * (người dùng mở dòng); cùng `from/to/branchIds` với báo cáo.
 */
export function useSupplierReceipts(
  range: ReportRange & { supplierId?: string; limit?: number },
  enabled = true
) {
  return useQuery<SupplierReportReceipts>({
    queryKey: [
      'reports', 'supplier-receipts', range.from, range.to, csv(range.branchIds) ?? 'all', range.supplierId ?? 'all', range.limit ?? 'default',
    ],
    enabled: enabled && isRealDomain('report'),
    staleTime: 0,
    queryFn: async ({ signal }) =>
      supplierReceiptsSchema.parse(
        (
          await api.get('/reports/supplier/receipts', {
            signal,
            params: {
              from: range.from,
              to: range.to,
              branchIds: csv(range.branchIds),
              supplierId: range.supplierId || undefined,
              limit: range.limit,
            },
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

/**
 * Cận hạn. `report-stock` thật: đọc lô BE (`/stock/reports/near-expiry`, fetch-all) cho MỘT chi nhánh (`branchId`,
 * không có = toàn chuỗi); giá trị = giá nhập × tồn. Mock: như cũ (`branchIds`).
 */
export function useExpiringLots(params: { days: number; branchIds?: string[]; branchId?: string }) {
  const be = isRealDomain('report-stock')
  return useQuery<ExpiringLotRow[]>({
    queryKey: be
      ? ['reports', 'expiring', 'be', params.days, params.branchId ?? 'all']
      : ['reports', 'expiring', params.days, csv(params.branchIds) ?? 'all'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      if (be) {
        const batches = await fetchAllBePages('/stock/reports/near-expiry', beNearExpiryBatchSchema, {
          branchId: params.branchId,
          days: params.days,
        })
        return batches.map(toFeExpiringLotRow)
      }
      return z.array(expiringLotRowSchema).parse(
        (
          await api.get('/reports/expiring', {
            params: { days: params.days, branchIds: csv(params.branchIds) },
          })
        ).data
      )
    },
  })
}
