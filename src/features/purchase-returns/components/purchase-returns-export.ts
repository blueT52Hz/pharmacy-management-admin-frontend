import { PURCHASE_RETURN_STATUS_LABELS, type PurchaseReturnDetail, type PurchaseReturnSummary } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'

const vnDate = (ymd?: string) => (ymd ? ymd.split('-').reverse().join('/') : '')

/** "File tổng quan": mỗi phiếu một dòng, đủ cột (không theo ẩn/hiện). */
export function downloadPurchaseReturnsCsv(rows: PurchaseReturnSummary[]) {
  downloadCsv(
    'DanhSachTraHangNhap',
    ['Mã trả hàng nhập', 'Mã nhập hàng', 'Thời gian', 'Mã NCC', 'Nhà cung cấp', 'Chi nhánh', 'Người trả', 'Người tạo',
      'Tổng số lượng', 'Tổng tiền hàng', 'Giảm giá', 'Chi phí nhập hoàn lại', 'NCC cần trả', 'NCC đã trả', 'Ghi chú', 'Trạng thái'],
    rows.map((r) => [
      r.code, r.goodsReceiptCode ?? '', formatDocDateTime(r.returnedAt), r.supplierCode, r.supplierName, r.branchName,
      r.returnerName, r.createdByName, r.totalQty, r.goodsAmount, r.discount, r.refundExpense, r.totalAmount, r.supplierPaid,
      r.note ?? '', PURCHASE_RETURN_STATUS_LABELS[r.status],
    ])
  )
}

/** "File chi tiết": mỗi LÔ của mỗi phiếu một dòng. */
export function downloadPurchaseReturnDetailsCsv(docs: PurchaseReturnDetail[]) {
  downloadCsv(
    'ChiTietTraHangNhap',
    ['Mã trả hàng nhập', 'Thời gian', 'Nhà cung cấp', 'Trạng thái', 'Mã hàng', 'Tên hàng', 'ĐVT', 'Số lô', 'HSD',
      'Số lượng', 'Giá nhập', 'Giá trả lại', 'Thành tiền', 'Ghi chú hàng'],
    docs.flatMap((d) =>
      d.lines.map((l) => [
        d.code, formatDocDateTime(d.returnedAt), d.supplierName, PURCHASE_RETURN_STATUS_LABELS[d.status],
        l.drugCode, l.drugName, l.unitName, l.lotNumber, vnDate(l.expDate),
        l.qty, l.unitCost, l.returnPrice, l.lineAmount, d.itemNotes?.[l.drugId] ?? '',
      ])
    )
  )
}
