import { SUPPLIER_LEDGER_KIND_LABELS, type SupplierLedgerRow } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'

/** "Xuất file công nợ": toàn bộ sổ nợ của một NCC (mới nhất trước, như trên màn hình). */
export function downloadSupplierLedgerCsv(supplierCode: string, rows: SupplierLedgerRow[]) {
  downloadCsv(
    `CongNo_${supplierCode}`,
    ['Mã phiếu', 'Thời gian', 'Loại', 'Giá trị', 'Nợ cần trả nhà cung cấp', 'Trạng thái'],
    rows.map((r) => [
      r.code, formatDocDateTime(r.at), SUPPLIER_LEDGER_KIND_LABELS[r.kind], Math.round(r.amount), Math.round(r.balanceAfter),
      r.status === 'cancelled' ? 'Đã hủy' : 'Hoàn thành',
    ])
  )
}
