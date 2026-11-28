import type { SupplierReport, SupplierReportRow } from '@/api/contract'
import { daysBetweenInclusive } from '@/lib/date-range'

/** BE `/reports/supplier` nhận tối đa 366 ngày (sai → 1002). */
export const SUPPLIER_REPORT_MAX_DAYS = 366

/** Lý do khoảng ngày không gửi được BE; null = hợp lệ. */
export function supplierRangeIssue(from: string, to: string, today: string): string | null {
  if (!from || !to) return 'Chọn đủ Từ ngày và Đến ngày'
  if (from > to) return 'Từ ngày phải trước hoặc bằng Đến ngày'
  if (to > today) return 'Đến ngày không được sau hôm nay'
  if (daysBetweenInclusive(from, to) > SUPPLIER_REPORT_MAX_DAYS) return `Khoảng ngày tối đa ${SUPPLIER_REPORT_MAX_DAYS} ngày`
  return null
}

/** BE ẩn công nợ khi thiếu `supplier-debt:read` (mọi trường nợ của `totals` = null). */
export function debtHidden(r: SupplierReport): boolean {
  return r.totals.closingDebt === null
}

export type SupplierSortKey = 'purchaseAmount' | 'receiptCount' | 'returnAmount' | 'paidAmount' | 'closingDebt'

/** Sắp giảm dần; null (ẩn công nợ) xuống cuối; hoà theo mã NCC. Không đổi mảng gốc. */
export function sortSuppliers(rows: SupplierReportRow[], key: SupplierSortKey): SupplierReportRow[] {
  const v = (r: SupplierReportRow) => r[key] ?? Number.NEGATIVE_INFINITY
  return [...rows].sort((a, b) => v(b) - v(a) || a.supplierCode.localeCompare(b.supplierCode))
}

/** Nhập ròng = tiền nhập − tiền trả hàng NCC. */
export const netPurchase = (r: { purchaseAmount: number; returnAmount: number }) => r.purchaseAmount - r.returnAmount

