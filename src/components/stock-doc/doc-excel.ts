/**
 * Lõi đọc/ghi Excel cho chứng từ kho ("Thêm sản phẩm từ file excel" của KiotViet).
 * SheetJS chỉ tải khi người dùng bấm (lazy import) để không nặng trang.
 */

/**
 * Chuẩn hoá mã hàng gửi BE: bỏ khoảng trắng đầu/cuối và gộp khoảng trắng bên trong thành MỘT dấu cách.
 * BE (`normalizeCodes`) làm y hệt — FE và BE cùng một quy ước.
 */
export const cleanCode = (s: string) => s.trim().replace(/\s+/g, ' ')

export const normText = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** Tên cột tiêu đề: như `normText` nhưng bỏ dấu tiếng Việt ("Số lô" = "so lo" = "SỐ LÔ"). */
export const normHeader = (s: string) => normText(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')

/** Ghi chú theo hàng trên phiếu (ô `ItemNoteCell`): tối đa 200 ký tự. */
export const ITEM_NOTE_MAX = 200
/** Lý do/ghi chú của dòng gửi BE (DTO adjustment): tối đa 500 ký tự. */
export const LINE_REASON_MAX = 500

/** Ô ghi chú → chuỗi đã trim; `null` = quá dài (> `max`). */
export function parseNoteCell(v: unknown, max = ITEM_NOTE_MAX): string | null {
  const s = String(v ?? '').trim()
  return s.length > max ? null : s
}

/** Ô giá tuỳ chọn: trống → `undefined`; số nguyên ≥ 0 → số; còn lại (âm, thập phân, chữ) → `null`. */
export function parseOptionalMoney(v: unknown): number | null | undefined {
  if (v === undefined || v === null || String(v).trim() === '') return undefined
  return parseNonNegativeInt(v)
}

/** Tải file mẫu .xlsx: `rows[0]` là tiêu đề, còn lại là dòng ví dụ. */
export async function downloadXlsxTemplate(fileName: string, sheetName: string, rows: (string | number)[][], widths: number[]) {
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = widths.map((wch) => ({ wch }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, fileName)
}

export type SheetRow<K extends string> = { rowNo: number; cells: Partial<Record<K, unknown>> }

/**
 * Đọc sheet đầu tiên; nhận cột theo TÊN tiêu đề (đã normText) qua `headerKeys` — thứ tự cột không quan trọng.
 * Thiếu cột bắt buộc → ném lỗi `missingMsg` để UI hiện nguyên văn.
 */
export async function readSheetByHeaders<K extends string>(
  file: File,
  headerKeys: Record<string, K>,
  required: K[],
  missingMsg: string
): Promise<SheetRow<K>[]> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer())
  const ws = wb.Sheets[wb.SheetNames[0]]
  if (!ws) return []
  // Giữ dòng trống để biết số dòng THẬT trong Excel (rowNo), rồi tự lọc dòng trống.
  const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, blankrows: true, defval: '' })
  const firstRow = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).s.r : 0
  const isBlank = (r: unknown[]) => r.every((c) => String(c ?? '').trim() === '')
  const numbered = raw.map((r, i) => ({ r, rowNo: firstRow + i + 1 })).filter((x) => !isBlank(x.r))
  const [{ r: header = [] } = { r: [] as unknown[] }, ...body] = numbered
  const keyOfHeader = new Map(Object.entries(headerKeys).map(([name, k]) => [normHeader(name), k]))
  const colOf = new Map<K, number>()
  header.forEach((h, i) => {
    const key = keyOfHeader.get(normHeader(String(h)))
    if (key && !colOf.has(key)) colOf.set(key, i)
  })
  if (required.some((k) => !colOf.has(k))) throw new Error(missingMsg)
  return body.map(({ r, rowNo }) => ({
    rowNo,
    cells: Object.fromEntries([...colOf].map(([k, idx]) => [k, r[idx]])) as Partial<Record<K, unknown>>,
  }))
}

/**
 * Ô số: số nguyên ≥ 0. Ô kiểu số của Excel: nhận đúng số nguyên (1.5 / 7500.5 → null).
 * Ô chữ: chữ số thuần ("1500"), hoặc có dấu chấm/phẩy phân cách nghìn đúng chỗ ("1.500", "250,000" → 1500, 250000);
 * còn lại (thập phân "2.5", âm, chữ) → null.
 */
export function parseNonNegativeInt(v: unknown): number | null {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? v : null
  const s = String(v ?? '').trim().replace(/\s/g, '')
  if (/^\d+$/.test(s)) return Number(s)
  return /^\d{1,3}([.,]\d{3})+$/.test(s) ? Number(s.replace(/[.,]/g, '')) : null
}

const pad2 = (n: number) => String(n).padStart(2, '0')
const isoOf = (y: number, m: number, d: number): string | null => {
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return `${y}-${pad2(m)}-${pad2(d)}`
}

/**
 * Ô ngày → 'yyyy-MM-dd'. Nhận: ô ngày Excel (số serial / Date), chữ dd/MM/yyyy (cũng dd-MM-yyyy, dd.MM.yyyy), yyyy-MM-dd.
 * Ô trống → '' ; sai định dạng / ngày không có thật → null.
 */
export function parseDateCell(v: unknown): string | null {
  if (v === undefined || v === null) return ''
  // eslint-disable-next-line no-restricted-syntax -- Date do xlsx dựng theo giờ máy để đại diện ô ngày, đọc bằng getter máy là đúng
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : isoOf(v.getFullYear(), v.getMonth() + 1, v.getDate())
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 1 || v > 2958465) return null // 1900-01-01 .. 9999-12-31
    const dt = new Date(Math.round((Math.floor(v) - 25569) * 86_400_000)) // serial Excel → UTC (1970-01-01 = 25569)
    return isoOf(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
  }
  const s = String(v).trim()
  if (!s) return ''
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s)
  if (m) return isoOf(Number(m[3]), Number(m[2]), Number(m[1]))
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (m) return isoOf(Number(m[1]), Number(m[2]), Number(m[3]))
  return null
}

/** BE: mã gửi tra tối đa 50 ký tự. */
export const MAX_CODE_LENGTH = 50

/** Lỗi dòng của ô Mã hàng (đã trim); `null` = hợp lệ. Dòng lỗi này chỉ bỏ dòng đó, các dòng khác vẫn xử lý. */
export const codeIssue = (code: string): string | null =>
  !code ? 'Thiếu mã hàng' : code.length > MAX_CODE_LENGTH ? `Mã hàng quá dài (tối đa ${MAX_CODE_LENGTH} ký tự)` : null
