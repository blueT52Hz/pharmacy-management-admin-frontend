import { vnTodayIso } from './vn-time'

/** Ô CSV: bọc ngoặc kép, nhân đôi ngoặc kép bên trong (RFC 4180). */
const cell = (v: string | number | undefined) => `"${String(v ?? '').replaceAll('"', '""')}"`

/**
 * Tải file CSV (Excel mở được nhờ BOM UTF-8).
 * Tên file = `${prefix}_yyyymmdd.csv` — giống cách đặt tên file xuất của KiotViet.
 */
export function downloadCsv(prefix: string, header: string[], rows: (string | number | undefined)[][]) {
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  // Ngày theo giờ VN (toISOString là UTC → 0h–7h sáng VN vẫn ra ngày hôm trước).
  const stamp = vnTodayIso().replaceAll('-', '')
  a.href = url
  a.download = `${prefix}_${stamp}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
