import { codeIssue, downloadXlsxTemplate, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import type { LotQtyRow } from '@/components/stock-doc/doc-excel-resolve'

/** File mẫu: Mã hàng (hoặc barcode) + Số lượng bắt buộc; Số lô tuỳ chọn (trống = tự lấy theo hạn dùng, tách nhiều lô nếu cần). */
export const downloadTransferTemplate = () =>
  downloadXlsxTemplate('MauFileDieuChuyen.xlsx', 'DieuChuyen', [
    ['Mã hàng', 'Số lượng', 'Số lô'],
    ['SP0001', 10, ''],
    ['SP0004', 5, 'NSK2604'],
  ], [14, 12, 14])

type Key = 'code' | 'qty' | 'lot'
const HEADER_KEYS: Record<string, Key> = { 'mã hàng': 'code', 'số lượng': 'qty', 'sl chuyển': 'qty', 'số lô': 'lot', 'lô': 'lot', 'lot': 'lot' }

/** Đọc file → các dòng hợp lệ về cú pháp + dòng lỗi. Mã hàng tra qua BE ở hook (xem `doc-excel-resolve.ts`). */
export async function readTransferFile(file: File): Promise<{ rows: LotQtyRow[]; errors: ImportRowError[] }> {
  const sheet = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "Số lượng". Hãy dùng file mẫu.')
  const rows: LotQtyRow[] = []
  const errors: ImportRowError[] = []
  for (const { rowNo, cells } of sheet) {
    const code = String(cells.code ?? '').trim()
    const codeErr = codeIssue(code)
    if (codeErr) { errors.push({ rowNo, code, message: codeErr }); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { errors.push({ rowNo, code, message: 'Số lượng phải là số nguyên lớn hơn 0' }); continue }
    rows.push({ rowNo, code, qty, lot: String(cells.lot ?? '').trim() })
  }
  return { rows, errors }
}
