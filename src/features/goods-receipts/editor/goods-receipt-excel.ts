import { ITEM_NOTE_MAX, codeIssue, downloadXlsxTemplate, normHeader, normText, parseDateCell, parseNonNegativeInt, parseNoteCell, parseOptionalMoney, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { attachResolved, barcodeNotes, type ResolvedMap } from '@/components/stock-doc/doc-excel-resolve'
import { lotIssue, mergeLotDates } from './goods-receipt-draft'

/**
 * File mẫu: mỗi dòng = MỘT lô của một hàng. Số lô, Ngày sản xuất, Hạn dùng đều có thể để trống (dòng vẫn vào phiếu, bổ sung trên phiếu trước khi Lưu/Hoàn thành; ngày CÓ giá trị thì phải đúng dd/MM/yyyy, HSD sau NSX, chưa hết hạn);
 * ĐVT (tuỳ chọn, trống = đơn vị gốc; SL/Đơn giá/Giảm giá theo ĐVT đó), Đơn giá trống = giá nhập cuối của hàng (theo ĐVT),
 * Ghi chú (tuỳ chọn, ghi chú theo hàng ≤ 200 ký tự). Ngày dạng dd/MM/yyyy (nhận cả ô ngày của Excel).
 */
export const downloadReceiptTemplate = () =>
  downloadXlsxTemplate('MauFileNhapHang.xlsx', 'NhapHang', [
    ['Mã hàng', 'Tên hàng', 'ĐVT', 'Số lô', 'Ngày sản xuất', 'Hạn dùng', 'Số lượng', 'Đơn giá', 'Giảm giá', 'Ghi chú'],
    ['SP0001', 'Paracetamol 500mg (chỉ để tham khảo)', '', 'LO2601A', '15/01/2026', '15/01/2029', 10, 25000, 0, 'Hàng mới về'],
    ['SP0001', 'Paracetamol 500mg (cùng hàng, lô khác)', '', 'LO2601B', '20/03/2026', '20/03/2029', 5, 25000, 0, ''],
  ], [14, 40, 10, 14, 14, 14, 10, 12, 10, 30])

type Key = 'code' | 'unit' | 'lot' | 'mfg' | 'exp' | 'qty' | 'cost' | 'discount' | 'note'
const HEADER_KEYS: Record<string, Key> = {
  'mã hàng': 'code',
  'đvt': 'unit', 'đơn vị tính': 'unit', 'đơn vị': 'unit',
  'số lô': 'lot', 'lô': 'lot', 'lot': 'lot',
  'ngày sản xuất': 'mfg', 'ngày sx': 'mfg', 'nsx': 'mfg',
  'hạn dùng': 'exp', 'hạn sử dụng': 'exp', 'hsd': 'exp',
  'số lượng': 'qty', 'sl': 'qty',
  'đơn giá': 'cost', 'giá nhập': 'cost',
  'giảm giá': 'discount',
  'ghi chú': 'note', 'note': 'note',
}
export type ImportedRow = {
  rowNo: number; code: string; unit: string; lotNumber: string; mfgDate: string; expDate: string
  qty: number; cost: number | null; discount: number; note: string
}

const MISSING_COLS = 'File thiếu cột bắt buộc ("Mã hàng", "Số lô", "Ngày sản xuất", "Hạn dùng", "Số lượng"). Hãy dùng file mẫu.'
const MAX_LOT_LENGTH = 50

/** Đọc file → các dòng hợp lệ về cú pháp (ngày có giá trị thì đúng luật như form nhập lô; Số lô/NSX/HSD trống được chấp nhận) + dòng lỗi. Mã hàng tra qua BE ở hook. */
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
    if (lotNumber.length > MAX_LOT_LENGTH) { fail(`Số lô quá dài (tối đa ${MAX_LOT_LENGTH} ký tự)`); continue }
    // Ngày trống không phải lỗi (điền trên phiếu); ngày CÓ giá trị mà sai/không có thật (31/02) vẫn là lỗi dòng.
    const mfgDate = parseDateCell(cells.mfg)
    if (mfgDate === null) { fail('Ngày sản xuất không hợp lệ (dd/MM/yyyy)'); continue }
    const expDate = parseDateCell(cells.exp)
    if (expDate === null) { fail('Hạn dùng không hợp lệ (dd/MM/yyyy)'); continue }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) { fail('Số lượng phải là số nguyên lớn hơn 0'); continue }
    // Luật form nhập lô: HSD sau NSX, lô chưa hết hạn.
    // Số lô/NSX/HSD trống không phải lỗi (điền trên phiếu) → đưa placeholder để lotIssue chỉ kiểm phần có thật
    // (HSD không quá khứ; HSD sau NSX chỉ so khi có cả hai).
    const issue = lotIssue({ lotNumber: lotNumber || '-', mfgDate: mfgDate || '1900-01-01', expDate: expDate || '9999-12-31', qty })
    if (issue) { fail(issue); continue }
    // Cùng bộ đọc số với Số lượng: số nguyên ≥ 0 (ô chữ nhận dấu chấm nghìn), thập phân/âm/chữ → lỗi.
    const costCell = parseOptionalMoney(cells.cost)
    const discountCell = parseOptionalMoney(cells.discount)
    const cost = costCell ?? null
    const discount = discountCell ?? 0
    if (costCell === null || discountCell === null || (cost !== null && discount > cost)) {
      fail('Đơn giá / giảm giá không hợp lệ'); continue
    }
    const note = parseNoteCell(cells.note)
    if (note === null) { fail(`Ghi chú quá dài (tối đa ${ITEM_NOTE_MAX} ký tự)`); continue }
    ok.push({ rowNo, code, unit: String(cells.unit ?? '').trim(), lotNumber, mfgDate, expDate, qty, cost, discount, note })
  }
  return { ok, errors }
}

/** `rowNos` = mọi dòng Excel đã gộp vào lô này (cùng số lô, ngày tương thích) — để báo/đếm đúng khi lô bị bỏ. */
export type ReceiptLot = { rowNo: number; rowNos: number[]; lotNumber: string; mfgDate: string; expDate: string; qty: number }
/** Một hàng của file: các lô (đã gộp dòng trùng cả số lô + NSX + HSD); giá = dòng đầu của hàng. */
export type ReceiptGroup = {
  drugId: string; rowNo: number; code: string; cost: number | null; discount: number; lots: ReceiptLot[]; rows: number
  /** ĐVT ghi trong file (đã tra ra id); undefined = đơn vị gốc. */
  unitId?: string
  /** Ghi chú theo hàng (dòng đầu có ghi chú); '' = không có. */
  note: string
}
/** ĐVT của hàng (id + tên) như ô chọn ĐVT trên phiếu. */
export type UnitsOf = (drugId: string) => { id: string; name: string }[]

/**
 * Nhập hàng tra theo phạm vi `chain`: chỉ `found` (hàng chưa có lô ở chi nhánh vẫn thêm được);
 * `not_found`/`inactive` → lỗi dòng. Mỗi dòng Excel = một lô (thiếu số lô → lô riêng, số lô trống); cùng hàng nhiều lô → nhiều lô trên một dòng hàng.
 * Trùng số lô của cùng hàng: ngày tương thích (bằng nhau, hoặc một bên để trống → lấy ngày có giá trị) thì CỘNG SL,
 * hai bên đều có ngày mà khác nhau thì báo lỗi dòng (BE cấm hai dòng cùng hàng + số lô).
 * Giá/giảm giá/ĐVT/ghi chú lấy theo dòng đầu của hàng; dòng sau ghi giá/ghi chú khác thì có ghi chú, ghi ĐVT khác thì lỗi dòng
 * (mỗi hàng chỉ một ĐVT trên phiếu). ĐVT lạ (hàng không có đơn vị đó) → lỗi dòng.
 */
export function planReceiptImport(rows: ImportedRow[], map: ResolvedMap, unitsOf: UnitsOf, parseErrors: ImportRowError[] = []) {
  const errors = [...parseErrors]
  const ok = attachResolved(rows, map, 'chain', errors)
  const notes = barcodeNotes(ok)
  const byDrug = new Map<string, ReceiptGroup>()
  for (const r of ok) {
    // ĐVT: trống = đơn vị gốc. Hàng chưa có trong danh mục editor (không có đơn vị nào) để hook báo "không tìm thấy".
    let unitId: string | undefined
    const units = unitsOf(r.drugId)
    if (r.unit && units.length) {
      unitId = units.find((u) => normHeader(u.name) === normHeader(r.unit))?.id
      if (!unitId) { errors.push({ rowNo: r.rowNo, code: r.code, message: `Hàng này không có ĐVT "${r.unit}"` }); continue }
    }
    const baseId = r.product.drug?.unit.id
    let g = byDrug.get(r.drugId)
    if (g && (unitId ?? baseId) !== (g.unitId ?? baseId)) {
      errors.push({ rowNo: r.rowNo, code: r.code, message: `ĐVT khác với dòng ${g.rowNo}: mỗi hàng chỉ một ĐVT trên phiếu` })
      continue
    }
    if (!g) {
      g = { drugId: r.drugId, rowNo: r.rowNo, code: r.code, cost: r.cost, discount: r.discount, lots: [], rows: 0, unitId, note: r.note }
      byDrug.set(r.drugId, g)
    } else if (r.cost !== null && (r.cost !== g.cost || r.discount !== g.discount)) {
      notes.push(`Dòng ${r.rowNo}: hàng ${r.code} đã có đơn giá ở dòng ${g.rowNo}, dùng đơn giá đó`)
    }
    if (r.note) {
      if (!g.note) g.note = r.note
      else if (g.note !== r.note) notes.push(`Dòng ${r.rowNo}: hàng ${r.code} đã có ghi chú ở dòng trước, dùng ghi chú đó`)
    }
    // Dòng thiếu số lô: không gộp/không báo trùng, mỗi dòng Excel là một lô riêng (điền số lô trên phiếu).
    const same = r.lotNumber.trim() ? g.lots.find((l) => normText(l.lotNumber) === normText(r.lotNumber)) : undefined
    if (same) {
      const dates = mergeLotDates(same, r)
      if (dates) { same.mfgDate = dates.mfgDate; same.expDate = dates.expDate; same.qty += r.qty; same.rowNos.push(r.rowNo); g.rows++ }
      else errors.push({ rowNo: r.rowNo, code: r.code, message: `Trùng số lô ${r.lotNumber} với dòng ${same.rowNo} nhưng khác ngày sản xuất / hạn dùng` })
      continue
    }
    g.lots.push({ rowNo: r.rowNo, rowNos: [r.rowNo], lotNumber: r.lotNumber.trim(), mfgDate: r.mfgDate, expDate: r.expDate, qty: r.qty })
    g.rows++
  }
  return { groups: [...byDrug.values()], errors, notes }
}
