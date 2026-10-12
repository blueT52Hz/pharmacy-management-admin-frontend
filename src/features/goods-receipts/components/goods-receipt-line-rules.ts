import { z } from 'zod'
import { createGoodsReceiptSchema, type GoodsReceiptLineInput } from '@/api/contract'
import { isExpired } from '@/lib/expiry'
import { todayIso } from '@/lib/format-display'

/** Dòng đang nhập, chưa chắc hợp lệ: số có thể là 0, chuỗi có thể rỗng. */
export type LineDraft = GoodsReceiptLineInput

export const emptyLine = (): LineDraft => ({
  drugId: '',
  unitId: '',
  qty: 1,
  unitCost: 0,
  lotNumber: '',
  mfgDate: '',
  expDate: '',
})

/**
 * Lỗi về ngày — hiện NGAY khi gõ, vì đây là lỗi hay gặp nhất lúc nhập nhanh.
 * Server cũng chặn lại ở bước xác nhận, đây chỉ để báo sớm.
 */
export function dateIssue(line: LineDraft): string | null {
  if (line.mfgDate && line.expDate && line.expDate <= line.mfgDate) {
    return 'Hạn dùng phải sau ngày sản xuất'
  }
  if (line.expDate && isExpired(line.expDate)) {
    return 'Hạn dùng đã qua (hoặc là hôm nay), không thể nhập kho thuốc hết hạn'
  }
  return null
}

/**
 * Lỗi thiếu dữ liệu — chỉ hiện sau khi người dùng bấm Lưu.
 * Hàng không theo lô không cần số lô/NSX/HSD.
 */
export function requiredIssue(line: LineDraft, trackLots = true): string | null {
  if (!line.drugId) return 'Chọn hàng'
  if (!line.unitId) return 'Chọn đơn vị'
  if (!(line.qty > 0)) return 'Số lượng phải lớn hơn 0'
  if (!(line.unitCost >= 0)) return 'Giá nhập không được âm'
  if (!trackLots) return null
  if (!line.lotNumber.trim()) return 'Nhập số lô'
  if (!line.mfgDate) return 'Nhập ngày sản xuất'
  if (!line.expDate) return 'Nhập hạn dùng'
  return null
}

export const lineIssue = (line: LineDraft, trackLots = true) =>
  requiredIssue(line, trackLots) ?? (trackLots ? dateIssue(line) : null)

/** Đầu phiếu: schema của contract nhưng bỏ dòng và đổi message "Chọn nhà cung cấp". */
export const headerSchema = createGoodsReceiptSchema
  .omit({ lines: true })
  .extend({
    // branchId không có ô nhập (lấy từ switcher, ghép lúc gửi) nên không validate ở đây.
    branchId: z.string(),
    supplierId: z.string().min(1, 'Chọn nhà cung cấp'),
    receiptDate: z.string().min(1, 'Thiếu ngày nhập'),
  })
export type HeaderValues = z.infer<typeof headerSchema>

export const headerDefaults = (branchId: string): HeaderValues => ({
  branchId,
  supplierId: '',
  invoiceNo: '',
  receiptDate: todayIso(),
  note: '',
})
