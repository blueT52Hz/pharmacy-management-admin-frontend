/**
 * Chỉ đọc: tên bảng giá nhỏ dưới tên hàng ở chi tiết đơn / hoá đơn in của đơn CŨ (hệ thống nay chỉ bán giá chung).
 * Chỉ hiện khi bảng của dòng KHÁC bảng của đơn. Đơn mới (`priceBookName` null/thiếu) → không hiện gì. Riêng đơn cũ
 * có bảng ở đầu đơn: dòng không bảng (null) là dòng chọn "Giá chung" → giữ nhãn "Giá chung" để khỏi hiểu lầm.
 */
export function lineBookLabel(
  order: { priceBookName?: string | null },
  line: { priceBookName?: string | null }
): string | null {
  const name = line.priceBookName?.trim()
  if (!name) return order.priceBookName?.trim() ? 'Giá chung' : null
  return name === order.priceBookName?.trim() ? null : name
}
