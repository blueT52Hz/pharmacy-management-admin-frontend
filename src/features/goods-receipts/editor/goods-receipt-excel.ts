import { downloadXlsxTemplate, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { attachResolved, barcodeNotes, type ResolvedMap } from '@/components/stock-doc/doc-excel-resolve'

/** File mẫu: Mã hàng (hoặc barcode) + Số lượng + Đơn giá + Giảm giá (ĐVT gốc). Lô/HSD nhập trên màn hình. */
export const downloadReceiptTemplate = () =>
  downloadXlsxTemplate('MauFileNhapHang.xlsx', 'NhapHang', [
    ['Mã hàng', 'Tên hàng', 'Số lượng', 'Đơn giá', 'Giảm giá'],
    ['TH0001', 'Paracetamol 500mg (chỉ để tham khảo)', 10, 25000, 0],
  ], [14, 40, 10, 12, 10])

type Key = 'code' | 'qty' | 'cost' | 'discount'
const HEADER_KEYS: Record<string, Key> = {
  'mã hàng': 'code', 'số lượng': 'qty', 'sl': 'qty', 'đơn giá': 'cost', 'giá nhập': 'cost', 'giảm giá': 'discount',
}
export type ImportedRow = { rowNo: number; code: string; qty: number; cost: number | null; discount: number }

/** Đọc file → các dòng hợp lệ về cú pháp + dòng lỗi. Mã hàng tra qua BE ở hook. */
export async function readReceiptFile(file: File) {
  const rows = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "Số lượng". Hãy dùng file mẫu.')
  const ok: ImportedRow[] = []
  const errors: ImportRowError[] = []
  for (const { rowNo, cells } of rows) {
    const code = String(cells.code ?? '').trim()
    if (!code) { errors.push({ rowNo, code, message: 'Thiếu mã hàng' }); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { errors.push({ rowNo, code, message: 'Số lượng phải là số nguyên lớn hơn 0' }); continue }
    const cost = cells.cost === undefined || cells.cost === '' ? null : Number(cells.cost)
    const discount = cells.discount === undefined || cells.discount === '' ? 0 : Number(cells.discount)
    if ((cost !== null && !(cost >= 0)) || !(discount >= 0) || (cost !== null && discount > cost)) {
      errors.push({ rowNo, code, message: 'Đơn giá / giảm giá không hợp lệ' }); continue
    }
    ok.push({ rowNo, code, qty, cost, discount })
  }
  return { ok, errors }
}

export type ReceiptGroup = { drugId: string; rowNo: number; code: string; qty: number; cost: number | null; discount: number; rows: number }

/**
 * Nhập hàng tra theo phạm vi `chain`: chỉ `found` (hàng chưa có lô ở chi nhánh vẫn thêm được);
 * `not_found`/`inactive` → lỗi dòng. Gộp theo hàng: cộng SL, giữ giá/giảm giá/số dòng của dòng đầu.
 */
export function planReceiptImport(rows: ImportedRow[], map: ResolvedMap, parseErrors: ImportRowError[] = []) {
  const errors = [...parseErrors]
  const ok = attachResolved(rows, map, 'chain', errors)
  const byDrug = new Map<string, ReceiptGroup>()
  for (const r of ok) {
    const g = byDrug.get(r.drugId)
    if (g) { g.qty += r.qty; g.rows++ }
    else byDrug.set(r.drugId, { drugId: r.drugId, rowNo: r.rowNo, code: r.code, qty: r.qty, cost: r.cost, discount: r.discount, rows: 1 })
  }
  return { groups: [...byDrug.values()], errors, notes: barcodeNotes(ok) }
}
