/** "1.200.000" → 1200000; rỗng → undefined. Chỉ giữ chữ số (số tiền không âm). */
export const parseAmount = (v: string) => {
  const digits = v.replace(/\D/g, '')
  return digits ? Number(digits) : undefined
}

/** Làm tròn tới đồng: số lẻ (giá nhập lẻ) không hiện "1.234,5" rồi đọc lại thành 12345. */
export const formatAmount = (n?: number) => (n === undefined ? '' : Math.round(n).toLocaleString('vi-VN'))

/**
 * Chữ mới trong ô số nguyên → chuỗi chữ số, hoặc null = TỪ CHỐI (giữ giá trị cũ).
 * Không bao giờ âm thầm đổi độ lớn: dán "12.5" / "1,5" / "1969500.50" bị từ chối (không thành 125...).
 * Chấp nhận: số thuần ("1969500"), nhóm nghìn đúng ("1.969.500"), và mọi chỉnh sửa mà đoạn chữ MỚI chèn vào
 * (so với chữ cũ) chỉ gồm chữ số — gõ/dán chữ số, xoá, thay vùng chọn ("1.969.500" chọn "969" gõ "1").
 * Đoạn chèn có dấu . , (gõ đơn lẻ hoặc dán số lẻ) bị từ chối.
 */
export const acceptIntText = (prev: string, raw: string): string | null => {
  const t = raw.trim()
  if (t === '') return ''
  if (/^\d+$/.test(t) || /^\d{1,3}(\.\d{3})+$/.test(t)) return t.replace(/\D/g, '')
  const max = Math.min(prev.length, raw.length)
  let head = 0
  while (head < max && prev[head] === raw[head]) head++
  let tail = 0
  while (tail < max - head && prev[prev.length - 1 - tail] === raw[raw.length - 1 - tail]) tail++
  const inserted = raw.slice(head, raw.length - tail)
  return /^\d*$/.test(inserted) ? raw.replace(/\D/g, '') : null
}
