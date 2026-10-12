import { STOCK_COUNT_STATUS_LABELS, type StockCountSummary } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { formatCountDateTime } from './stock-counts-columns'

/** Xuất file danh sách phiếu kiểm kho (đủ cột, không theo ẩn/hiện) — như KiotViet. */
export function downloadStockCountsCsv(rows: StockCountSummary[]) {
  downloadCsv(
    'DanhSachKiemKho',
    ['Mã kiểm kho', 'Thời gian', 'Tổng thực tế', 'Tổng chênh lệch', 'SL lệch tăng', 'SL lệch giảm', 'Ngày cân bằng', 'Ghi chú', 'Người tạo', 'Trạng thái'],
    rows.map((r) => [
      r.code,
      formatCountDateTime(r.countDate),
      r.totalCounted,
      r.totalDiff,
      r.diffUp,
      r.diffDown,
      r.completedAt ? formatCountDateTime(r.completedAt) : '',
      r.note,
      r.createdByName,
      STOCK_COUNT_STATUS_LABELS[r.status],
    ])
  )
}
