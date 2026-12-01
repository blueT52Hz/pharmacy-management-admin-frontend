import type { StockRow } from '@/api/contract'
import { codeIssue, downloadXlsxTemplate, normText, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { attachResolved, barcodeNotes, type ResolvedMap, type ResolvedRow } from '@/components/stock-doc/doc-excel-resolve'
import { usableLots } from '@/components/stock-doc/stock-doc-lot-groups'

/**
 * File mẫu: Mã hàng (hoặc barcode) + Số lượng + Số lô (tuỳ chọn, để trống = tự rải lô hết hạn sớm nhất). Tên hàng chỉ để tham khảo.
 * Không có cột giá: giá trả lấy theo giá vốn của lô.
 */
export const downloadPurchaseReturnTemplate = () =>
  downloadXlsxTemplate('MauFileTraHangNhap.xlsx', 'TraHangNhap', [
    ['Mã hàng', 'Tên hàng', 'Số lượng', 'Số lô'],
    ['TH0001', 'Paracetamol 500mg (chỉ để tham khảo)', 10, ''],
    ['TH0005', 'Amoxicillin 500mg', 5, 'L2401'],
  ], [14, 40, 10, 14])

type Key = 'code' | 'qty' | 'lot'
const HEADER_KEYS: Record<string, Key> = { 'mã hàng': 'code', 'số lượng': 'qty', 'sl': 'qty', 'sl trả': 'qty', 'số lô': 'lot', 'lô': 'lot' }

export type PurchaseReturnRow = { rowNo: number; code: string; qty: number; lot: string }

/** Đọc file → dòng hợp lệ về cú pháp (cột Mã hàng + Số lượng bắt buộc, Số lô tuỳ chọn) + dòng lỗi. */
export async function readPurchaseReturnFile(file: File): Promise<{ rows: PurchaseReturnRow[]; errors: ImportRowError[] }> {
  const sheet = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "Số lượng". Hãy dùng file mẫu.')
  const rows: PurchaseReturnRow[] = []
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

/**
 * Trả nhanh, tra qua `resolve` scope `branch-in-stock`. Mỗi hàng chia SL vào lô còn tồn (kể cả hết hạn / lô khoá — luật của editor):
 * - Dòng có Số lô: trừ đúng lô đó; không có lô ấy → lỗi; vượt tồn còn lại của lô → lỗi.
 * - Dòng để trống Số lô: rải theo HSD sớm nhất trước trên phần tồn còn lại; vượt tổng tồn còn lại → lỗi.
 * Dòng có Số lô xử lý TRƯỚC để dòng tự rải không chiếm mất lô được chỉ định. `current` = SL đã có trên phiếu theo lô
 * (Excel thêm sau F3 thì cộng dồn, không vượt tồn). Kết quả là SL CỘNG THÊM theo lô.
 */
export function planPurchaseReturnImport(
  rows: PurchaseReturnRow[],
  map: ResolvedMap,
  stockRows: StockRow[],
  current: Record<string, number>,
  parseErrors: ImportRowError[] = []
) {
  const errors = [...parseErrors]
  const ok = attachResolved(rows, map, 'branch-in-stock', errors)
  const add: Record<string, number> = {}
  const accepted = new Set<number>()
  const byDrug = new Map<string, ResolvedRow<PurchaseReturnRow>[]>()
  for (const r of ok) byDrug.set(r.drugId, [...(byDrug.get(r.drugId) ?? []), r])

  for (const [drugId, drugRows] of byDrug) {
    const lots = usableLots(stockRows, drugId, { allowExpired: true })
    const left = new Map(lots.map((l) => [l.lotId, (l.onHand ?? 0) - (current[l.lotId] ?? 0)]))
    const fail = (r: ResolvedRow<PurchaseReturnRow>, message: string) => errors.push({ rowNo: r.rowNo, code: r.code, message })
    if (lots.length === 0) {
      for (const r of drugRows) fail(r, 'Không còn lô tồn khả dụng (còn hạn) ở chi nhánh')
      continue
    }
    const take = (lotId: string, n: number) => {
      add[lotId] = (add[lotId] ?? 0) + n
      left.set(lotId, (left.get(lotId) ?? 0) - n)
    }
    for (const r of drugRows.filter((x) => x.lot)) {
      const lot = lots.find((l) => normText(l.lotNumber) === normText(r.lot))
      if (!lot) { fail(r, `Không có lô ${r.lot} của hàng này ở chi nhánh`); continue }
      const avail = Math.max(0, left.get(lot.lotId) ?? 0)
      if (r.qty > avail) { fail(r, `Vượt tồn lô ${lot.lotNumber} (còn ${avail})`); continue }
      take(lot.lotId, r.qty)
      accepted.add(r.rowNo)
    }
    for (const r of drugRows.filter((x) => !x.lot)) {
      const avail = lots.reduce((s, l) => s + Math.max(0, left.get(l.lotId) ?? 0), 0)
      if (r.qty > avail) { fail(r, `Vượt tồn (còn ${avail})`); continue }
      let rest = r.qty
      for (const l of lots) {
        const n = Math.min(Math.max(0, left.get(l.lotId) ?? 0), rest)
        if (n > 0) { take(l.lotId, n); rest -= n }
        if (rest === 0) break
      }
      accepted.add(r.rowNo)
    }
  }
  const good = ok.filter((r) => accepted.has(r.rowNo))
  const drugIds = [...new Set(good.map((r) => r.drugId))]
  return { add, drugIds, imported: good.length, errors: errors.sort((a, b) => a.rowNo - b.rowNo), notes: barcodeNotes(good) }
}
