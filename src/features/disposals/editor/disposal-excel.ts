import type { StockRow } from '@/api/contract'
import { downloadXlsxTemplate, normText, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { usableLots } from '@/components/stock-doc/stock-doc-lot-groups'

/** File mẫu: Mã hàng + SL huỷ (tên chỉ để tham khảo). Lô do hệ thống rải (lô hết hạn trước), sửa được trên phiếu. */
export const downloadDisposalTemplate = () =>
  downloadXlsxTemplate('MauFileXuatHuy.xlsx', 'XuatHuy', [
    ['Mã hàng', 'Tên hàng', 'SL huỷ'],
    ['TH0001', 'Paracetamol 500mg (chỉ để tham khảo)', 10],
  ], [14, 40, 10])

const HEADER_KEYS: Record<string, 'code' | 'qty'> = { 'mã hàng': 'code', 'sl hủy': 'qty', 'sl huỷ': 'qty', 'số lượng': 'qty' }

/** Đọc file → tổng SL theo thuốc (dòng trùng mã CỘNG dồn) + dòng lỗi. Vượt tồn vẫn nhập — phiếu tô đỏ. */
export async function readDisposalFile(file: File, stockRows: StockRow[]) {
  const rows = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'qty'], 'File thiếu cột "Mã hàng" hoặc "SL huỷ". Hãy dùng file mẫu.')
  const totals: Record<string, number> = {}
  const errors: ImportRowError[] = []
  let imported = 0
  for (const { rowNo, cells } of rows) {
    const code = String(cells.code ?? '').trim()
    const fail = (message: string) => errors.push({ rowNo, code, message })
    if (!code) {
      fail('Thiếu mã hàng')
      continue
    }
    const drugId = stockRows.find((r) => normText(r.drugCode) === normText(code))?.drugId
    if (!drugId || usableLots(stockRows, drugId, { allowExpired: true }).length === 0) {
      fail('Mã hàng không có hoặc hết tồn ở chi nhánh')
      continue
    }
    const qty = parseNonNegativeInt(cells.qty)
    if (!qty) {
      fail('SL huỷ phải là số nguyên lớn hơn 0')
      continue
    }
    totals[drugId] = (totals[drugId] ?? 0) + qty
    imported++
  }
  return { totals, errors, imported }
}
