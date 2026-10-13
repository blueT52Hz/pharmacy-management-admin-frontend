import type { StockRow } from '@/api/contract'
import type { EditorLine } from './count-editor-groups'

/**
 * Nhập phiếu kiểm kho từ Excel (như KiotViet "Thêm sản phẩm từ file excel").
 * SheetJS chỉ tải khi người dùng bấm (lazy import) để không nặng trang.
 */

export const TEMPLATE_HEADERS = ['Mã hàng', 'Tên hàng', 'Số lô', 'Thực tế', 'Lý do lệch'] as const

/** Tải file mẫu .xlsx: tiêu đề + 2 dòng ví dụ (một thuốc 1 lô, một thuốc ghi rõ lô). */
export async function downloadCountTemplate() {
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.aoa_to_sheet([
    [...TEMPLATE_HEADERS],
    ['TH0001', 'Paracetamol 500mg (chỉ để tham khảo)', '', 120, ''],
    ['TH0005', 'Amoxicillin 500mg', 'AMX2312', 198, 'Vỡ 2 viên'],
  ])
  ws['!cols'] = [{ wch: 14 }, { wch: 38 }, { wch: 14 }, { wch: 10 }, { wch: 30 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'KiemKho')
  XLSX.writeFile(wb, 'MauFileKiemKho.xlsx')
}

export type RawCountRow = { rowNo: number; code: string; lot: string; counted: unknown; reason: string }

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const HEADER_KEYS: Record<string, keyof Omit<RawCountRow, 'rowNo'>> = {
  'mã hàng': 'code',
  'số lô': 'lot',
  'thực tế': 'counted',
  'lý do lệch': 'reason',
  'lý do': 'reason',
}

/** Đọc sheet đầu tiên; nhận cột theo TÊN tiêu đề (thứ tự cột không quan trọng). */
export async function readCountFile(file: File): Promise<RawCountRow[]> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer())
  const ws = wb.Sheets[wb.SheetNames[0]]
  if (!ws) return []
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, blankrows: false, defval: '' })
  const [header = [], ...body] = rows
  const colOf = new Map<string, number>()
  header.forEach((h, i) => {
    const key = HEADER_KEYS[norm(String(h))]
    if (key && !colOf.has(key)) colOf.set(key, i)
  })
  if (!colOf.has('code') || !colOf.has('counted')) {
    throw new Error('File thiếu cột "Mã hàng" hoặc "Thực tế". Hãy dùng file mẫu.')
  }
  const cell = (r: unknown[], key: string) => {
    const i = colOf.get(key)
    return i === undefined ? '' : r[i]
  }
  return body.map((r, i) => ({
    rowNo: i + 2, // dòng 1 là tiêu đề
    code: String(cell(r, 'code') ?? '').trim(),
    lot: String(cell(r, 'lot') ?? '').trim(),
    counted: cell(r, 'counted'),
    reason: String(cell(r, 'reason') ?? '').trim(),
  }))
}

export type ImportEntry = { drugId: string; lotId: string; counted: number; reason: string }
export type ImportError = { rowNo: number; code: string; message: string }

/** Ô "Thực tế": số nguyên ≥ 0 (ô số của Excel, hoặc chữ chỉ gồm chữ số / dấu chấm nghìn). */
function parseQty(v: unknown): number | null {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? v : null
  const s = String(v ?? '').trim().replace(/[.\s]/g, '')
  return /^\d+$/.test(s) ? Number(s) : null
}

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
    const code = norm(r.code)
    // Lô của thuốc: lấy theo phiếu nếu thuốc đã có, không thì theo tồn còn hàng ở chi nhánh.
    const inCount = lines.filter((l) => norm(l.drugCode) === code)
    const lots = inCount.length
      ? inCount.map((l) => ({ drugId: l.drugId, lotId: l.lotId, lotNumber: l.lotNumber }))
      : stockRows
          .filter((s) => norm(s.drugCode) === code && s.qtyOnHand > 0)
          .map((s) => ({ drugId: s.drugId, lotId: s.lot.id, lotNumber: s.lot.lotNumber }))
    if (lots.length === 0) {
      fail('Mã hàng không có hoặc đã hết tồn ở chi nhánh')
      continue
    }
    const lot = r.lot ? lots.find((l) => norm(l.lotNumber) === norm(r.lot)) : lots.length === 1 ? lots[0] : undefined
    if (!lot) {
      fail(r.lot ? `Không có lô ${r.lot} của hàng này` : `Hàng có ${lots.length} lô — cần ghi rõ Số lô`)
      continue
    }
    const counted = parseQty(r.counted)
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
