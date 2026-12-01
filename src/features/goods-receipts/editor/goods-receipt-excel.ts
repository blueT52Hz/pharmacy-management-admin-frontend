import { codeIssue, downloadXlsxTemplate, normText, parseDateCell, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { attachResolved, barcodeNotes, type ResolvedMap } from '@/components/stock-doc/doc-excel-resolve'
import { lotIssue } from './goods-receipt-draft'

/**
 * File mẫu: mỗi dòng = MỘT lô của một hàng. Số lô, Ngày sản xuất, Hạn dùng bắt buộc (phiếu nhập luôn có đủ lô);
 * Đơn giá trống = giá nhập cuối của hàng. Ngày dạng dd/MM/yyyy (nhận cả ô ngày của Excel).
 */
export const downloadReceiptTemplate = () =>
  downloadXlsxTemplate('MauFileNhapHang.xlsx', 'NhapHang', [
    ['Mã hàng', 'Tên hàng', 'Số lô', 'Ngày sản xuất', 'Hạn dùng', 'Số lượng', 'Đơn giá', 'Giảm giá'],
    ['TH0001', 'Paracetamol 500mg (chỉ để tham khảo)', 'LO2601A', '15/01/2026', '15/01/2029', 10, 25000, 0],
    ['TH0001', 'Paracetamol 500mg (cùng hàng, lô khác)', 'LO2601B', '20/03/2026', '20/03/2029', 5, 25000, 0],
  ], [14, 40, 14, 14, 14, 10, 12, 10])

type Key = 'code' | 'lot' | 'mfg' | 'exp' | 'qty' | 'cost' | 'discount'
const HEADER_KEYS: Record<string, Key> = {
  'mã hàng': 'code',
  'số lô': 'lot', 'lô': 'lot', 'lot': 'lot',
  'ngày sản xuất': 'mfg', 'ngày sx': 'mfg', 'nsx': 'mfg',
  'hạn dùng': 'exp', 'hạn sử dụng': 'exp', 'hsd': 'exp',
  'số lượng': 'qty', 'sl': 'qty',
  'đơn giá': 'cost', 'giá nhập': 'cost',
  'giảm giá': 'discount',
}
export type ImportedRow = {
  rowNo: number; code: string; lotNumber: string; mfgDate: string; expDate: string
  qty: number; cost: number | null; discount: number
}

const MISSING_COLS = 'File thiếu cột bắt buộc ("Mã hàng", "Số lô", "Ngày sản xuất", "Hạn dùng", "Số lượng"). Hãy dùng file mẫu.'
const MAX_LOT_LENGTH = 50

/** Đọc file → các dòng hợp lệ về cú pháp (lô + ngày đủ và đúng luật như form nhập lô) + dòng lỗi. Mã hàng tra qua BE ở hook. */
export async function readReceiptFile(file: File) {
  const rows = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'lot', 'mfg', 'exp', 'qty'], MISSING_COLS)
  const ok: ImportedRow[] = []
  const errors: ImportRowError[] = []
  for (const { rowNo, cells } of rows) {
    const code = String(cells.code ?? '').trim()
    const fail = (message: string) => errors.push({ rowNo, code, message })
    const codeErr = codeIssue(code)
    if (codeErr) { fail(codeErr); continue }
    const lotNumber = String(cells.lot ?? '').trim()
    if (!lotNumber) { fail('Thiếu số lô'); continue }
    if (lotNumber.length > MAX_LOT_LENGTH) { fail(`Số lô quá dài (tối đa ${MAX_LOT_LENGTH} ký tự)`); continue }
    const mfgDate = parseDateCell(cells.mfg)
    if (mfgDate === '') { fail('Thiếu ngày sản xuất'); continue }
    if (mfgDate === null) { fail('Ngày sản xuất không hợp lệ (dd/MM/yyyy)'); continue }
    const expDate = parseDateCell(cells.exp)
    if (expDate === '') { fail('Thiếu hạn dùng'); continue }
    if (expDate === null) { fail('Hạn dùng không hợp lệ (dd/MM/yyyy)'); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { fail('Số lượng phải là số nguyên lớn hơn 0'); continue }
    // Luật form nhập lô: HSD sau NSX, lô chưa hết hạn.
    const issue = lotIssue({ lotNumber, mfgDate, expDate, qty })
    if (issue) { fail(issue); continue }
    const cost = cells.cost === undefined || cells.cost === '' ? null : Number(cells.cost)
    const discount = cells.discount === undefined || cells.discount === '' ? 0 : Number(cells.discount)
    if ((cost !== null && !(cost >= 0)) || !(discount >= 0) || (cost !== null && discount > cost)) {
      fail('Đơn giá / giảm giá không hợp lệ'); continue
    }
    ok.push({ rowNo, code, lotNumber, mfgDate, expDate, qty, cost, discount })
  }
  return { ok, errors }
}

export type ReceiptLot = { rowNo: number; lotNumber: string; mfgDate: string; expDate: string; qty: number }
/** Một hàng của file: các lô (đã gộp dòng trùng cả số lô + NSX + HSD); giá = dòng đầu của hàng. */
export type ReceiptGroup = { drugId: string; rowNo: number; code: string; cost: number | null; discount: number; lots: ReceiptLot[]; rows: number }

/**
 * Nhập hàng tra theo phạm vi `chain`: chỉ `found` (hàng chưa có lô ở chi nhánh vẫn thêm được);
 * `not_found`/`inactive` → lỗi dòng. Mỗi dòng Excel = một lô; cùng hàng nhiều lô → nhiều lô trên một dòng hàng.
 * Trùng số lô của cùng hàng: cùng NSX + HSD thì CỘNG SL, khác ngày thì báo lỗi dòng (BE cấm hai dòng cùng hàng + số lô).
 * Giá/giảm giá lấy theo dòng đầu của hàng; dòng sau ghi giá khác thì có ghi chú.
 */
export function planReceiptImport(rows: ImportedRow[], map: ResolvedMap, parseErrors: ImportRowError[] = []) {
  const errors = [...parseErrors]
  const ok = attachResolved(rows, map, 'chain', errors)
  const notes = barcodeNotes(ok)
  const byDrug = new Map<string, ReceiptGroup>()
  for (const r of ok) {
    let g = byDrug.get(r.drugId)
    if (!g) {
      g = { drugId: r.drugId, rowNo: r.rowNo, code: r.code, cost: r.cost, discount: r.discount, lots: [], rows: 0 }
      byDrug.set(r.drugId, g)
    } else if (r.cost !== null && (r.cost !== g.cost || r.discount !== g.discount)) {
      notes.push(`Dòng ${r.rowNo}: hàng ${r.code} đã có đơn giá ở dòng ${g.rowNo}, dùng đơn giá đó`)
    }
    const same = g.lots.find((l) => normText(l.lotNumber) === normText(r.lotNumber))
    if (same) {
      if (same.mfgDate === r.mfgDate && same.expDate === r.expDate) { same.qty += r.qty; g.rows++ }
      else errors.push({ rowNo: r.rowNo, code: r.code, message: `Trùng số lô ${r.lotNumber} với dòng ${same.rowNo} nhưng khác ngày sản xuất / hạn dùng` })
      continue
    }
    g.lots.push({ rowNo: r.rowNo, lotNumber: r.lotNumber, mfgDate: r.mfgDate, expDate: r.expDate, qty: r.qty })
    g.rows++
  }
  return { groups: [...byDrug.values()], errors, notes }
}
