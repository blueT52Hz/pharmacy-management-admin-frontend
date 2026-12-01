import { codeIssue, downloadXlsxTemplate, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import type { QtyRow } from '@/components/stock-doc/doc-excel-resolve'

/** File mẫu: Mã hàng (hoặc barcode) + SL xuất (tên chỉ để tham khảo). Lô do hệ thống rải FEFO, sửa được trên phiếu. */
export const downloadInternalUseTemplate = () =>
  downloadXlsxTemplate('MauFileXuatDungNoiBo.xlsx', 'XuatDungNoiBo', [
    ['Mã hàng', 'Tên hàng', 'SL xuất'],
    ['TH0001', 'Paracetamol 500mg (chỉ để tham khảo)', 10],
  ], [14, 40, 10])

const HEADER_KEYS: Record<string, 'code' | 'qty'> = { 'mã hàng': 'code', 'sl xuất': 'qty', 'số lượng': 'qty' }

/** Đọc file → các dòng hợp lệ về cú pháp + dòng lỗi. Mã hàng tra qua BE ở hook (xem `doc-excel-resolve.ts`). */
export async function readInternalUseFile(file: File): Promise<{ rows: QtyRow[]; errors: ImportRowError[] }> {
  const sheet = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "SL xuất". Hãy dùng file mẫu.')
  const rows: QtyRow[] = []
  const errors: ImportRowError[] = []
  for (const { rowNo, cells } of sheet) {
    const code = String(cells.code ?? '').trim()
    const codeErr = codeIssue(code)
    if (codeErr) { errors.push({ rowNo, code, message: codeErr }); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { errors.push({ rowNo, code, message: 'SL xuất phải là số nguyên lớn hơn 0' }); continue }
    rows.push({ rowNo, code, qty })
  }
  return { rows, errors }
}
