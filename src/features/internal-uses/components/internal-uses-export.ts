import { INTERNAL_USE_STATUS_LABELS, type InternalUseDetail, type InternalUseSummary } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'

const round = (n: number) => Math.round(n)
// Lô ngầm của hàng không theo lô có HSD giả 31/12/9999 → để trống.
const vnDate = (ymd: string) => (ymd && !isNoExpiry(ymd) ? ymd.split('-').reverse().join('/') : '')

/** "File tổng quan": mỗi phiếu một dòng, đủ cột (không theo ẩn/hiện). */
export function downloadInternalUsesCsv(rows: InternalUseSummary[]) {
  downloadCsv(
    'DanhSachXuatDungNoiBo',
    [
      'Mã xuất dùng nội bộ', 'Thời gian', 'Loại xuất', 'Người tạo', 'Người xuất', 'Người nhận',
      'Chi nhánh', 'Tổng SL', 'Tổng giá trị', 'Ghi chú', 'Trạng thái',
    ],
    rows.map((r) => [
      r.code,
      formatDocDateTime(r.usedAt),
      r.typeName ?? '',
      r.createdByName,
      r.issuerName,
      r.receiverName ?? '',
      r.branchName,
      r.totalQty,
      round(r.totalValue),
      r.note,
      INTERNAL_USE_STATUS_LABELS[r.status],
    ])
  )
}

/** "File chi tiết": mỗi LÔ của mỗi phiếu một dòng. */
export function downloadInternalUseDetailsCsv(docs: InternalUseDetail[]) {
  downloadCsv(
    'ChiTietXuatDungNoiBo',
    [
      'Mã xuất dùng nội bộ', 'Thời gian', 'Loại xuất', 'Trạng thái', 'Mã hàng', 'Tên hàng', 'ĐVT',
      'Số lô', 'HSD', 'SL xuất', 'Giá vốn', 'Giá trị xuất',
    ],
    docs.flatMap((d) =>
      d.lines.map((l) => [
        d.code,
        formatDocDateTime(d.usedAt),
        d.typeName ?? '',
        INTERNAL_USE_STATUS_LABELS[d.status],
        l.drugCode,
        l.drugName,
        l.unitName,
        formatLotNumber(l.lotNumber),
        vnDate(l.expDate),
        l.qty,
        round(l.displayCost),
        round(l.qty * l.displayCost),
      ])
    )
  )
}
