import type { StockRow } from '@/api/contract'
import { ITEM_NOTE_MAX, codeIssue, downloadXlsxTemplate, parseNonNegativeInt, parseNoteCell, parseOptionalMoney, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { planLotImport, type LotQtyRow, type ResolvedMap } from '@/components/stock-doc/doc-excel-resolve'

/**
 * File mẫu: Mã hàng (hoặc barcode) + Số lượng bắt buộc; Số lô (trống = tự rải lô hết hạn sớm nhất), Giá trả lại
 * (trống = giá vốn lô) và Ghi chú (ghi chú theo hàng) tuỳ chọn. Tên hàng chỉ để tham khảo.
 */
export const downloadPurchaseReturnTemplate = () =>
  downloadXlsxTemplate('MauFileTraHangNhap.xlsx', 'TraHangNhap', [
    ['Mã hàng', 'Tên hàng', 'Số lô', 'Số lượng', 'Giá trả lại', 'Ghi chú'],
    ['SP0001', 'Paracetamol 500mg (chỉ để tham khảo)', '', 10, '', ''],
    ['SP0004', 'Hàng nhiều lô (chỉ định đúng lô)', '12354', 5, 9000, 'NCC nhận lại'],
  ], [14, 40, 14, 10, 12, 30])

type Key = 'code' | 'qty' | 'lot' | 'price' | 'note'
const HEADER_KEYS: Record<string, Key> = {
  'mã hàng': 'code', 'số lượng': 'qty', 'sl': 'qty', 'sl trả': 'qty',
  'số lô': 'lot', 'lô': 'lot', 'lot': 'lot',
  'giá trả lại': 'price', 'giá trả': 'price',
  'ghi chú': 'note', 'note': 'note',
}

/** Đọc file → dòng hợp lệ về cú pháp (Mã hàng + Số lượng bắt buộc; Số lô, Giá trả lại, Ghi chú tuỳ chọn) + dòng lỗi. */
export async function readPurchaseReturnFile(file: File): Promise<{ rows: LotQtyRow[]; errors: ImportRowError[] }> {
  const sheet = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "Số lượng". Hãy dùng file mẫu.')
  const rows: LotQtyRow[] = []
  const errors: ImportRowError[] = []
  for (const { rowNo, cells } of sheet) {
    const code = String(cells.code ?? '').trim()
    const fail = (message: string) => errors.push({ rowNo, code, message })
    const codeErr = codeIssue(code)
    if (codeErr) { fail(codeErr); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { fail('Số lượng phải là số nguyên lớn hơn 0'); continue }
    const price = parseOptionalMoney(cells.price)
    if (price === null) { fail('Giá trả lại phải là số nguyên từ 0 trở lên'); continue }
    const note = parseNoteCell(cells.note)
    if (note === null) { fail(`Ghi chú quá dài (tối đa ${ITEM_NOTE_MAX} ký tự)`); continue }
    rows.push({ rowNo, code, qty, lot: String(cells.lot ?? '').trim(), note, ...(price !== undefined ? { price } : {}) })
  }
  return { rows, errors }
}

/**
 * Trả nhanh, tra qua `resolve` scope `branch-in-stock`. Mỗi hàng chia SL vào lô còn tồn (kể cả hết hạn / lô khoá — luật của editor):
 * Số lô có → đúng lô đó, trống → rải HSD sớm nhất; vượt tồn → lỗi dòng (xem `planLotImport`). `current` = SL đã có trên phiếu theo lô.
 * Kết quả: `add` (SL CỘNG THÊM theo lô), `prices` (giá trả lại theo hàng, chỉ hàng có ghi giá), `itemNotes` (ghi chú theo hàng).
 */
export function planPurchaseReturnImport(
  rows: LotQtyRow[],
  map: ResolvedMap,
  stockRows: StockRow[],
  current: Record<string, number>,
  parseErrors: ImportRowError[] = []
) {
  return planLotImport(rows, map, 'branch-in-stock', stockRows, { allowExpired: true }, current, 'error', parseErrors)
}
