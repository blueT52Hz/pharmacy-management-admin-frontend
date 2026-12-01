import { codeIssue, downloadXlsxTemplate, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import type { QtyRow } from '@/components/stock-doc/doc-excel-resolve'

/** File mẫu: Mã hàng (hoặc barcode) + SL huỷ (tên chỉ để tham khảo). Lô do hệ thống rải (lô hết hạn trước), sửa được trên phiếu. */
export const downloadDisposalTemplate = () =>
  downloadXlsxTemplate('MauFileXuatHuy.xlsx', 'XuatHuy', [
    ['Mã hàng', 'Tên hàng', 'SL huỷ'],
    ['TH0001', 'Paracetamol 500mg (chỉ để tham khảo)', 10],
  ], [14, 40, 10])

const HEADER_KEYS: Record<string, 'code' | 'qty'> = { 'mã hàng': 'code', 'sl hủy': 'qty', 'sl huỷ': 'qty', 'số lượng': 'qty' }

/** Đọc file → các dòng hợp lệ về cú pháp + dòng lỗi. Mã hàng tra qua BE ở hook (xem `doc-excel-resolve.ts`). */
export async function readDisposalFile(file: File): Promise<{ rows: QtyRow[]; errors: ImportRowError[] }> {
  const sheet = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "SL huỷ". Hãy dùng file mẫu.')
  const rows: QtyRow[] = []
  const errors: ImportRowError[] = []
  for (const { rowNo, cells } of sheet) {
    const code = String(cells.code ?? '').trim()
    const codeErr = codeIssue(code)
    if (codeErr) { errors.push({ rowNo, code, message: codeErr }); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { errors.push({ rowNo, code, message: 'SL huỷ phải là số nguyên lớn hơn 0' }); continue }
    rows.push({ rowNo, code, qty })
  }
  return { rows, errors }
}
