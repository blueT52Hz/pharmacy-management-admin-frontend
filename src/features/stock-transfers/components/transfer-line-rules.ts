import type { StockRow, TransferLineInput } from '@/api/contract'
import { isExpired } from '@/lib/expiry'

/** Dòng đang nhập, chưa chắc hợp lệ: chưa chọn thuốc/lô, số lượng có thể là 0. */
export type LineDraft = TransferLineInput

export const emptyLine = (): LineDraft => ({ drugId: '', lotId: '', qtyInBase: 0 })

/**
 * Lô có thể chuyển: còn tồn tại chi nhánh gửi VÀ còn hạn, sắp HSD tăng dần.
 * Lô hết hạn bị loại hẳn khỏi danh sách — chuyển rác sang chi nhánh khác là vô nghĩa.
 */
export function transferableLots(rows: StockRow[]): StockRow[] {
  return rows
    .filter((r) => r.qtyOnHand > 0 && !isExpired(r.lot.expDate))
    .sort((a, b) => a.lot.expDate.localeCompare(b.lot.expDate))
}

/** Lỗi thiếu dữ liệu của một dòng; null nếu đủ. Tồn kho do dòng tự báo + server chặn. */
export function lineIssue(line: LineDraft): string | null {
  if (!line.drugId) return 'Chưa chọn thuốc'
  if (!line.lotId) return 'Chưa chọn lô'
  if (!Number.isInteger(line.qtyInBase) || line.qtyInBase <= 0) {
    return 'Số lượng phải là số nguyên lớn hơn 0'
  }
  return null
}
