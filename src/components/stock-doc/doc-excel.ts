/**
 * Lõi đọc/ghi Excel cho chứng từ kho ("Thêm sản phẩm từ file excel" của KiotViet).
 * SheetJS chỉ tải khi người dùng bấm (lazy import) để không nặng trang.
 */

export const normText = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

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
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, blankrows: false, defval: '' })
  const [header = [], ...body] = rows
  const colOf = new Map<K, number>()
  header.forEach((h, i) => {
    const key = headerKeys[normText(String(h))]
    if (key && !colOf.has(key)) colOf.set(key, i)
  })
  if (required.some((k) => !colOf.has(k))) throw new Error(missingMsg)
  return body.map((r, i) => ({
    rowNo: i + 2, // dòng 1 là tiêu đề
    cells: Object.fromEntries([...colOf].map(([k, idx]) => [k, r[idx]])) as Partial<Record<K, unknown>>,
  }))
}

/** Ô số: số nguyên ≥ 0 (ô số của Excel, hoặc chữ chỉ gồm chữ số / dấu chấm nghìn). */
export function parseNonNegativeInt(v: unknown): number | null {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? v : null
  const s = String(v ?? '').trim().replace(/[.\s]/g, '')
  return /^\d+$/.test(s) ? Number(s) : null
}
