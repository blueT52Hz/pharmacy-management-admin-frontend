import { SUPPLIER_LEDGER_KIND_LABELS, type SupplierLedgerRow } from '@/api/contract'
import { isAggregatedPaidRow } from '@/api/hooks/supplier-debt-be-api'
import { isRealDomain } from '@/api/real-domains'
import { downloadCsv } from '@/lib/download-csv'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'

/** "Xuất file công nợ": toàn bộ sổ nợ của một NCC (mới nhất trước, như trên màn hình). */
export function downloadSupplierLedgerCsv(supplierCode: string, rows: SupplierLedgerRow[]) {
  downloadCsv(
    `CongNo_${supplierCode}`,
    ['Mã phiếu', 'Thời gian', 'Loại', 'Giá trị', 'Nợ cần trả nhà cung cấp', 'Trạng thái'],
    rows.map((r) => {
      // Chế độ BE: dòng "Đã trả (luỹ kế)" tổng hợp — mã/mốc là giả → hậu tố "(minh hoạ)" như các CSV BE khác.
      const fake = isRealDomain('goods-receipt') && isAggregatedPaidRow(r)
      return [
        fake ? `${r.code} (minh hoạ)` : r.code, fake ? `${formatDocDateTime(r.at)} (minh hoạ)` : formatDocDateTime(r.at),
        fake ? 'Đã trả (luỹ kế)' : SUPPLIER_LEDGER_KIND_LABELS[r.kind], Math.round(r.amount), Math.round(r.balanceAfter),
        r.status === 'cancelled' ? 'Đã hủy' : 'Hoàn thành',
      ]
    })
  )
}
