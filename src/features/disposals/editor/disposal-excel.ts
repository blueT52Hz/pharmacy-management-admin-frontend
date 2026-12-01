import { ITEM_NOTE_MAX, codeIssue, downloadXlsxTemplate, parseNonNegativeInt, parseNoteCell, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import type { LotQtyRow } from '@/components/stock-doc/doc-excel-resolve'

/**
 * File mẫu: Mã hàng (hoặc barcode) + SL huỷ bắt buộc; Số lô (tuỳ chọn, trống = tự rải lô hết hạn trước) và Ghi chú (tuỳ chọn,
 * ghi chú theo hàng như ô "Ghi chú..." trên phiếu). Tên hàng chỉ để tham khảo.
 */
export const downloadDisposalTemplate = () =>
  downloadXlsxTemplate('MauFileXuatHuy.xlsx', 'XuatHuy', [
    ['Mã hàng', 'Tên hàng', 'Số lô', 'SL huỷ', 'Ghi chú'],
    ['SP0001', 'Paracetamol 500mg (chỉ để tham khảo)', '', 10, 'Hết hạn sử dụng'],
    ['SP0004', 'Hàng nhiều lô (chỉ định đúng lô)', 'NSK2604', 5, 'Vỡ vỏ'],
  ], [14, 40, 14, 10, 30])

type Key = 'code' | 'qty' | 'lot' | 'note'
const HEADER_KEYS: Record<string, Key> = {
  'mã hàng': 'code', 'sl hủy': 'qty', 'sl huỷ': 'qty', 'số lượng': 'qty',
  'số lô': 'lot', 'lô': 'lot', 'lot': 'lot',
  'ghi chú': 'note', 'note': 'note',
}

/** Đọc file → các dòng hợp lệ về cú pháp + dòng lỗi. Mã hàng tra qua BE ở hook (xem `doc-excel-resolve.ts`). */
export async function readDisposalFile(file: File): Promise<{ rows: LotQtyRow[]; errors: ImportRowError[] }> {
  const sheet = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "SL huỷ". Hãy dùng file mẫu.')
  const rows: LotQtyRow[] = []
  const errors: ImportRowError[] = []
  for (const { rowNo, cells } of sheet) {
    const code = String(cells.code ?? '').trim()
    const fail = (message: string) => errors.push({ rowNo, code, message })
    const codeErr = codeIssue(code)
    if (codeErr) { fail(codeErr); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { fail('SL huỷ phải là số nguyên lớn hơn 0'); continue }
    const note = parseNoteCell(cells.note)
    if (note === null) { fail(`Ghi chú quá dài (tối đa ${ITEM_NOTE_MAX} ký tự)`); continue }
    rows.push({ rowNo, code, qty, lot: String(cells.lot ?? '').trim(), note })
  }
  return { rows, errors }
}
