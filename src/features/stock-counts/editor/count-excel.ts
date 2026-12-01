import type { StockRow } from '@/api/contract'
import { LINE_REASON_MAX, codeIssue, downloadXlsxTemplate, normText, parseNonNegativeInt, readSheetByHeaders } from '@/components/stock-doc/doc-excel'
import type { ImportRowError } from '@/components/stock-doc/doc-excel-import-ui'
import { attachResolved, barcodeNotes, type ResolvedMap, type ResolvedRow } from '@/components/stock-doc/doc-excel-resolve'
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
    ['SP0001', 'Paracetamol 500mg (hàng 1 lô: có thể bỏ trống Số lô)', '', 120, ''],
    ['SP0005', 'Hàng nhiều lô (ghi đúng Số lô)', 'SMX2605', 95, 'Vỡ 3 viên'],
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
 * Đối chiếu từng dòng: mã hàng đã tra qua BE (`map`, scope `branch-known`) rồi tìm lô theo hàng đó trong phiếu
 * (`lines`, ưu tiên — gồm cả lô đã chụp) hoặc tồn chi nhánh (`stockRows`, cho thuốc chưa có trong phiếu).
 * `not_in_branch` (hàng chưa có lô ở chi nhánh) báo lỗi vì editor Kiểm kho chỉ có dòng theo lô đã có.
 * Dòng lỗi bị bỏ qua và trả về kèm lý do.
 */
export function resolveCountRows(rows: RawCountRow[], lines: EditorLine[], stockRows: StockRow[], map: ResolvedMap) {
  const entries: ImportEntry[] = []
  const errors: ImportError[] = []
  const matched: ResolvedRow<RawCountRow>[] = []
  for (const r of rows) {
    const fail = (message: string) => errors.push({ rowNo: r.rowNo, code: r.code, message })
    const codeErr = codeIssue(r.code)
    if (codeErr) {
      fail(codeErr)
      continue
    }
    const hit = attachResolved([r], map, 'branch-known', errors as ImportRowError[])[0]
    if (!hit) continue
    // Lô của thuốc: lấy theo phiếu nếu thuốc đã có, không thì theo lô có ở chi nhánh (kể cả tồn 0).
    const inCount = lines.filter((l) => l.drugId === hit.drugId)
    const lots = inCount.length
      ? inCount.map((l) => ({ drugId: l.drugId, lotId: l.lotId, lotNumber: l.lotNumber }))
      : stockRows
          .filter((s) => s.drugId === hit.drugId)
          .map((s) => ({ drugId: s.drugId, lotId: s.lot.id, lotNumber: s.lot.lotNumber }))
    if (lots.length === 0) {
      fail('Hàng chưa có lô ở chi nhánh, hãy tạo phiếu Nhập hàng trước khi kiểm')
      continue
    }
    const lot = r.lot ? lots.find((l) => normText(l.lotNumber) === normText(r.lot)) : lots.length === 1 ? lots[0] : undefined
    if (!lot) {
      fail(r.lot ? `Không có lô ${r.lot} của hàng này ở chi nhánh` : 'Hàng có nhiều lô, cần ghi Số lô')
      continue
    }
    const counted = parseNonNegativeInt(r.counted)
    if (counted === null) {
      fail('Thực tế phải là số nguyên không âm')
      continue
    }
    // BE: lý do dòng ≤ 500 ký tự. Lý do trống khi lệch KHÔNG lỗi: dòng giữ trạng thái "thiếu lý do", chặn Hoàn thành tới khi điền.
    if (r.reason.length > LINE_REASON_MAX) {
      fail(`Lý do lệch quá dài (tối đa ${LINE_REASON_MAX} ký tự)`)
      continue
    }
    matched.push(hit)
    // Trùng lô trong file: dòng sau ghi đè dòng trước.
    const prev = entries.findIndex((e) => e.lotId === lot.lotId)
    const entry = { drugId: lot.drugId, lotId: lot.lotId, counted, reason: r.reason }
    if (prev >= 0) entries[prev] = entry
    else entries.push(entry)
  }
  return { entries, errors, notes: barcodeNotes(matched), /** Số dòng Excel được nhận (trùng lô trong file vẫn tính từng dòng). */ imported: matched.length }
}
