import { GOODS_RECEIPT_STATUS_LABELS, type GoodsReceiptSummary, type GoodsReceiptWithLines } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'

const vnDate = (ymd?: string) => (ymd ? ymd.split('-').reverse().join('/') : '')

/** "File tổng quan": mỗi phiếu một dòng, đủ cột (không theo ẩn/hiện). */
export function downloadGoodsReceiptsCsv(rows: GoodsReceiptSummary[]) {
  downloadCsv(
    'DanhSachPhieuNhap',
    ['Mã nhập hàng', 'Thời gian', 'Mã NCC', 'Nhà cung cấp', 'Chi nhánh', 'Người nhập', 'Người tạo', 'Số HĐ đầu vào',
      'Tổng SL', 'Tổng tiền hàng', 'Giảm giá', 'Chi phí nhập trả NCC', 'Cần trả NCC', 'Tiền đã trả NCC', 'Chi phí nhập khác', 'Ghi chú', 'Trạng thái'],
    rows.map((r) => [
      r.code, formatDocDateTime(r.receiptDate), r.supplierCode, r.supplierName, r.branchName, r.receiverName, r.createdByName, r.invoiceNo ?? '',
      r.totalQty, r.goodsAmount, r.discount, r.supplierExpense, r.totalAmount, r.paidAmount, r.otherExpense, r.note ?? '',
      GOODS_RECEIPT_STATUS_LABELS[r.status],
    ])
  )
}

/** "File chi tiết": mỗi LÔ (dòng server) của mỗi phiếu một dòng. */
export function downloadGoodsReceiptDetailsCsv(docs: GoodsReceiptWithLines[]) {
  downloadCsv(
    'ChiTietPhieuNhap',
    ['Mã nhập hàng', 'Thời gian', 'Nhà cung cấp', 'Trạng thái', 'Mã hàng', 'Tên hàng', 'ĐVT', 'Số lô', 'NSX', 'HSD',
      'Số lượng', 'Đơn giá', 'Giảm giá', 'Giá nhập', 'Thành tiền', 'Ghi chú hàng'],
    docs.flatMap((d) =>
      d.lines.map((l) => [
        d.code, formatDocDateTime(d.receiptDate), d.supplierName, GOODS_RECEIPT_STATUS_LABELS[d.status],
        l.drugCode, l.drugName, l.unitName, l.lotNumber, vnDate(l.mfgDate), vnDate(l.expDate),
        l.qty, l.unitCost, l.discount, l.unitCost - l.discount, l.lineAmount, d.itemNotes?.[l.drugId] ?? '',
      ])
    )
  )
}
