import type { PriceBook, PriceRow } from '@/api/contract'
import { downloadCsv } from '@/lib/download-csv'

/** Xuất các dòng đang lọc: cột cố định + Bảng giá chung + mỗi bảng đang chọn (trống = không có trong bảng). */
export function downloadPriceRowsCsv(rows: PriceRow[], books: PriceBook[]) {
  const header = ['Mã hàng', 'Tên hàng', 'ĐVT', 'Giá vốn', 'Giá nhập cuối', 'Bảng giá chung', ...books.map((b) => b.name)]
  downloadCsv(
    'BangGia',
    header,
    rows.map((r) => [
      // null = chưa biết giá vốn → ô trống, không ghi 0.
      r.code, r.name, r.unitName, r.avgCost ?? '', r.lastPurchaseCost ?? '', r.generalPrice,
      ...books.map((b) => r.prices[b.id] ?? ''),
    ])
  )
}
