import type { StockRow } from '@/api/contract'
import { downloadXlsxTemplate, normText, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { EditorLine } from './count-editor-groups'

/**
 * Nhập phiếu kiểm kho từ Excel (như KiotViet "Thêm sản phẩm từ file excel").
 * Lõi đọc/ghi file ở components/stock-doc/doc-excel.ts.
 */

export const TEMPLATE_HEADERS = ['Mã hàng', 'Tên hàng', 'Số lô', 'Thực tế', 'Lý do lệch'] as const

/** Tải file mẫu .xlsx: tiêu đề + 2 dòng ví dụ (một thuốc 1 lô, một thuốc ghi rõ lô). */
export async function downloadCountTemplate() {
  await downloadXlsxTemplate('MauFileKiemKho.xlsx', 'KiemKho', [
    [...TEMPLATE_HEADERS],
    ['TH0001', 'Paracetamol 500mg (chỉ để tham khảo)', '', 120, ''],
    ['TH0005', 'Amoxicillin 500mg', 'AMX2312', 198, 'Vỡ 2 viên'],
  ], [14, 38, 14, 10, 30])
}

export type RawCountRow = { rowNo: number; code: string; lot: string; counted: unknown; reason: string }

const HEADER_KEYS: Record<string, keyof Omit<RawCountRow, 'rowNo'>> = {
  'mã hàng': 'code',
  'số lô': 'lot',
  'thực tế': 'counted',
  'lý do lệch': 'reason',
  'lý do': 'reason',
}

/** Đọc sheet đầu tiên; nhận cột theo TÊN tiêu đề (thứ tự cột không quan trọng). */
export async function readCountFile(file: File): Promise<RawCountRow[]> {
  const rows = await readSheetByHeaders(file, HEADER_KEYS, ['code', 'counted'], 'File thiếu cột "Mã hàng" hoặc "Thực tế". Hãy dùng file mẫu.')
  return rows.map(({ rowNo, cells }) => ({
    rowNo,
    code: String(cells.code ?? '').trim(),
    lot: String(cells.lot ?? '').trim(),
    counted: cells.counted,
    reason: String(cells.reason ?? '').trim(),
  }))
}

export type ImportEntry = { drugId: string; lotId: string; counted: number; reason: string }
export type ImportError = { rowNo: number; code: string; message: string }

/**
 * Đối chiếu từng dòng với hàng của phiếu (`lines`, ưu tiên — gồm cả lô đã chụp) và tồn chi nhánh
 * (`stockRows`, cho thuốc chưa có trong phiếu). Dòng lỗi bị bỏ qua và trả về kèm lý do.
 */
export function resolveCountRows(rows: RawCountRow[], lines: EditorLine[], stockRows: StockRow[]) {
  const entries: ImportEntry[] = []
  const errors: ImportError[] = []
  for (const r of rows) {
    const fail = (message: string) => errors.push({ rowNo: r.rowNo, code: r.code, message })
    if (!r.code) {
      fail('Thiếu mã hàng')
      continue
    }
    const code = normText(r.code)
    // Lô của thuốc: lấy theo phiếu nếu thuốc đã có, không thì theo tồn còn hàng ở chi nhánh.
    const inCount = lines.filter((l) => normText(l.drugCode) === code)
    const lots = inCount.length
      ? inCount.map((l) => ({ drugId: l.drugId, lotId: l.lotId, lotNumber: l.lotNumber }))
      : stockRows
          .filter((s) => normText(s.drugCode) === code && s.qtyOnHand > 0)
          .map((s) => ({ drugId: s.drugId, lotId: s.lot.id, lotNumber: s.lot.lotNumber }))
    if (lots.length === 0) {
      fail('Mã hàng không có hoặc đã hết tồn ở chi nhánh')
      continue
    }
    const lot = r.lot ? lots.find((l) => normText(l.lotNumber) === normText(r.lot)) : lots.length === 1 ? lots[0] : undefined
    if (!lot) {
      fail(r.lot ? `Không có lô ${r.lot} của hàng này` : `Hàng có ${lots.length} lô — cần ghi rõ Số lô`)
      continue
    }
    const counted = parseNonNegativeInt(r.counted)
    if (counted === null) {
      fail('Thực tế phải là số nguyên không âm')
      continue
    }
    // Trùng lô trong file: dòng sau ghi đè dòng trước.
    const prev = entries.findIndex((e) => e.lotId === lot.lotId)
    const entry = { drugId: lot.drugId, lotId: lot.lotId, counted, reason: r.reason }
    if (prev >= 0) entries[prev] = entry
    else entries.push(entry)
  }
  return { entries, errors }
}
