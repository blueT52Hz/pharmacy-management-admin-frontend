import { DISPOSAL_STATUS_LABELS, type DisposalDetail, type DisposalSummary } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'

const round = (n: number) => Math.round(n)
// Lô ngầm của hàng không theo lô có HSD giả 31/12/9999 → để trống.
const vnDate = (ymd: string) => (ymd && !isNoExpiry(ymd) ? ymd.split('-').reverse().join('/') : '')

/** "File tổng quan": mỗi phiếu một dòng, đủ cột (không theo ẩn/hiện). */
export function downloadDisposalsCsv(rows: DisposalSummary[]) {
  downloadCsv(
    'DanhSachXuatHuy',
    ['Mã xuất huỷ', 'Thời gian', 'Người tạo', 'Người xuất huỷ', 'Chi nhánh', 'Tổng SL', 'Tổng giá trị huỷ', 'Ghi chú', 'Trạng thái'],
    rows.map((r) => [
      r.code,
      formatDocDateTime(r.disposedAt),
      r.createdByName,
      r.issuerName,
      r.branchName,
      r.totalQty,
      round(r.totalValue),
      r.note,
      DISPOSAL_STATUS_LABELS[r.status],
    ])
  )
}

/** "File chi tiết": mỗi LÔ của mỗi phiếu một dòng. */
export function downloadDisposalDetailsCsv(docs: DisposalDetail[]) {
  downloadCsv(
    'ChiTietXuatHuy',
    ['Mã xuất huỷ', 'Thời gian', 'Trạng thái', 'Mã hàng', 'Tên hàng', 'ĐVT', 'Số lô', 'HSD', 'SL huỷ', 'Giá vốn', 'Giá trị huỷ', 'Ghi chú hàng'],
    docs.flatMap((d) =>
      d.lines.map((l) => [
        d.code,
        formatDocDateTime(d.disposedAt),
        DISPOSAL_STATUS_LABELS[d.status],
        l.drugCode,
        l.drugName,
        l.unitName,
        formatLotNumber(l.lotNumber),
        vnDate(l.expDate),
        l.qty,
        round(l.displayCost),
        round(l.qty * l.displayCost),
        d.itemNotes?.[l.drugId] ?? '',
      ])
    )
  )
}
