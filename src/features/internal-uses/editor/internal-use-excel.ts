import { codeIssue, downloadXlsxTemplate, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import type { LotQtyRow } from '@/components/stock-doc/doc-excel-resolve'

/**
 * File mẫu: Mã hàng (hoặc barcode) + SL xuất bắt buộc; Số lô tuỳ chọn (trống = tự rải FEFO). Tên hàng chỉ để tham khảo.
 * Phiếu này không có ghi chú theo hàng nên không có cột Ghi chú.
 */
export const downloadInternalUseTemplate = () =>
  downloadXlsxTemplate('MauFileXuatDungNoiBo.xlsx', 'XuatDungNoiBo', [
    ['Mã hàng', 'Tên hàng', 'Số lô', 'SL xuất'],
    ['SP0001', 'Paracetamol 500mg (chỉ để tham khảo)', '', 10],
    ['SP0005', 'Hàng nhiều lô (chỉ định đúng lô)', 'SMX2605', 5],
  ], [14, 40, 14, 10])

type Key = 'code' | 'qty' | 'lot'
const HEADER_KEYS: Record<string, Key> = { 'mã hàng': 'code', 'sl xuất': 'qty', 'số lượng': 'qty', 'số lô': 'lot', 'lô': 'lot', 'lot': 'lot' }

/** Đọc file → các dòng hợp lệ về cú pháp + dòng lỗi. Mã hàng tra qua BE ở hook (xem `doc-excel-resolve.ts`). */
export async function readInternalUseFile(file: File): Promise<{ rows: LotQtyRow[]; errors: ImportRowError[] }> {
  const sheet = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "SL xuất". Hãy dùng file mẫu.')
  const rows: LotQtyRow[] = []
  const errors: ImportRowError[] = []
  for (const { rowNo, cells } of sheet) {
    const code = String(cells.code ?? '').trim()
    const codeErr = codeIssue(code)
    if (codeErr) { errors.push({ rowNo, code, message: codeErr }); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { errors.push({ rowNo, code, message: 'SL xuất phải là số nguyên lớn hơn 0' }); continue }
    rows.push({ rowNo, code, qty, lot: String(cells.lot ?? '').trim() })
  }
  return { rows, errors }
}
