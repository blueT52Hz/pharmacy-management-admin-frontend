import { strToU8, zipSync } from 'fflate'
import type { LeafletTextImportResult } from '@/api/contract'

/** BOM UTF-8 để Excel đọc đúng tiếng Việt. */
const BOM = '﻿'

const escapeCell = (value: string) => `"${value.replace(/"/g, '""')}"`

/** File CSV mẫu: tiêu đề cột và 2 dòng (một dòng có ô nhiều dòng trong dấu nháy kép). */
export const SAMPLE_TEXT_IMPORT_CSV =
  `${BOM}Tên thuốc,Số đăng ký,rawText\r\n` +
  `Forlax 4g,300100126124,"TỜ HƯỚNG DẪN SỬ DỤNG\n1. Thành phần: ..."\r\n` +
  `Thuốc ví dụ,VD-12345-19,Nội dung tờ hướng dẫn sử dụng trên một dòng\r\n`

/** ZIP mẫu: mỗi file .txt là 1 thuốc, tên file là số đăng ký, nội dung là text tờ HDSD. */
export function buildSampleTextImportZip(): Uint8Array {
  return zipSync({
    '300100126124.txt': strToU8('TỜ HƯỚNG DẪN SỬ DỤNG\n1. Thành phần: ...'),
    '893110372725.txt': strToU8('Nội dung tờ hướng dẫn sử dụng trên một dòng'),
  })
}

/** Báo cáo các dòng chưa tạo (không khớp, khớp nhiều, sai, lỗi...) để sửa và nhập lại. */
export function buildUnimportedReportCsv(result: LeafletTextImportResult): Blob {
  const header = ['Nguồn', 'Số đăng ký', 'Tên thuốc', 'Trạng thái', 'Lý do'].map(escapeCell).join(',')
  const lines = result.items
    .filter((item) => item.status !== 'CREATED' && item.status !== 'UNCHANGED')
    .map((item) =>
      [item.source, item.registrationNumber, item.name ?? '', item.status, item.message ?? ''].map(escapeCell).join(','),
    )
  return new Blob([BOM, [header, ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Thu hồi sau khi trình duyệt đã bắt đầu tải, tránh hủy tải ở một số trình duyệt.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
