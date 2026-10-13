import { STOCK_COUNT_STATUS_LABELS, type StockCountDetail, type StockCountSummary } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { formatCountDateTime } from './stock-counts-columns'

const round = (n: number) => Math.round(n)
// Lô ngầm của hàng không theo lô có HSD giả 31/12/9999 → để trống.
const vnDate = (ymd: string) => (ymd && !isNoExpiry(ymd) ? ymd.split('-').reverse().join('/') : '')

/** "File tổng quan": mỗi phiếu một dòng, đủ cột (không theo ẩn/hiện) — như KiotViet. */
export function downloadStockCountsCsv(rows: StockCountSummary[]) {
  downloadCsv(
    'DanhSachKiemKho',
    [
      'Mã kiểm kho', 'Thời gian', 'Người tạo', 'Người cân bằng', 'Tổng thực tế', 'Tổng chênh lệch',
      'Tổng giá trị lệch', 'SL lệch tăng', 'Tổng giá trị tăng', 'SL lệch giảm', 'Tổng giá trị giảm',
      'Ngày cân bằng', 'Ghi chú', 'Trạng thái',
    ],
    rows.map((r) => [
      r.code,
      formatCountDateTime(r.countDate),
      r.createdByName,
      r.completedByName ?? '',
      r.totalCounted,
      r.totalDiff,
      round(r.totalDiffValue),
      r.diffUp,
      round(r.diffUpValue),
      r.diffDown,
      round(r.diffDownValue),
      r.completedAt ? formatCountDateTime(r.completedAt) : '',
      r.note,
      STOCK_COUNT_STATUS_LABELS[r.status],
    ])
  )
}

/** "File chi tiết": mỗi LÔ của mỗi phiếu một dòng. */
export function downloadStockCountDetailsCsv(counts: StockCountDetail[]) {
  downloadCsv(
    'ChiTietKiemKho',
    [
      'Mã kiểm kho', 'Thời gian', 'Trạng thái', 'Mã hàng', 'Tên hàng', 'ĐVT', 'Số lô', 'HSD',
      'Tồn kho', 'Thực tế', 'SL lệch', 'Giá trị lệch', 'Lý do',
    ],
    counts.flatMap((c) =>
      c.lines.map((l) => {
        const diff = l.countedQty === null ? undefined : l.countedQty - l.systemQty
        return [
          c.code,
          formatCountDateTime(c.countDate),
          STOCK_COUNT_STATUS_LABELS[c.status],
          l.drugCode,
          l.drugName,
          l.unitName,
          formatLotNumber(l.lotNumber),
          vnDate(l.expDate),
          l.systemQty,
          l.countedQty ?? '',
          diff ?? '',
          diff === undefined ? '' : round(diff * l.unitCost),
          l.reason,
        ]
      })
    )
  )
}
