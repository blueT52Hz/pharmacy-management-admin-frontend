/**
 * Rút gọn `source` do BE trả: CSV `<file>#dòng N` thành "Dòng N", ZIP `<zip>/<đường dẫn>.txt` thành đường dẫn trong ZIP.
 * Không khớp mẫu nào thì giữ nguyên. Tên file CSV/ZIP lấy riêng bằng `textImportSourceFile` để hiện 1 lần ở dòng tóm tắt.
 */
const CSV_SOURCE = /^(.+)#dòng (\d+)$/
const ZIP_SOURCE = /^([^/]+)\/(.+\.txt)$/i

export type TextImportSourceInfo = { kind: 'csv' | 'zip' | 'other'; file: string | null; label: string }

export function parseTextImportSource(source: string): TextImportSourceInfo {
  const csv = CSV_SOURCE.exec(source)
  if (csv) return { kind: 'csv', file: csv[1], label: `Dòng ${csv[2]}` }
  const zip = ZIP_SOURCE.exec(source)
  if (zip) return { kind: 'zip', file: zip[1], label: zip[2] }
  return { kind: 'other', file: null, label: source }
}

export const formatTextImportSource = (source: string): string => parseTextImportSource(source).label
