/**
 * Tách `source` do BE trả thành cột "Dòng" và "File":
 * - CSV `<file>#dòng N` -> line = N, file = tên file CSV.
 * - ZIP `<zip>/<đường dẫn>.txt` -> line = null, file = đường dẫn trong ZIP.
 * - Không khớp mẫu -> line = null, file = source nguyên.
 * `origin` là tên file CSV/ZIP gốc (null nếu không khớp), dùng hiện 1 lần ở dòng tóm tắt.
 */
const CSV_SOURCE = /^(.+)#dòng (\d+)$/
const ZIP_SOURCE = /^([^/]+)\/(.+\.txt)$/i

export type TextImportSourceInfo = {
  kind: 'csv' | 'zip' | 'other'
  line: number | null
  file: string
  origin: string | null
}

export function parseTextImportSource(source: string): TextImportSourceInfo {
  const csv = CSV_SOURCE.exec(source)
  if (csv) return { kind: 'csv', line: Number(csv[2]), file: csv[1], origin: csv[1] }
  const zip = ZIP_SOURCE.exec(source)
  if (zip) return { kind: 'zip', line: null, file: zip[2], origin: zip[1] }
  return { kind: 'other', line: null, file: source, origin: null }
}
