import type { PriceRow } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'

/** Xuất các dòng đang lọc: Mã hàng, Tên hàng, ĐVT, Giá chung. */
export function downloadPriceRowsCsv(rows: PriceRow[]) {
  downloadCsv(
    'GiaChung',
    ['Mã hàng', 'Tên hàng', 'ĐVT', 'Giá chung'],
    rows.map((r) => [r.code, r.name, r.unitName, r.generalPrice])
  )
}
