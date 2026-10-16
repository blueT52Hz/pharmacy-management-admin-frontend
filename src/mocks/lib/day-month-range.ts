/**
 * Sinh nhật (YYYY-MM-DD) có rơi vào khoảng [from, to] theo NGÀY-THÁNG (bỏ năm) không.
 * Khoảng vắt qua năm mới (25/12 → 05/01) vẫn đúng; khoảng ≥ 1 năm = mọi ngày.
 * from/to rỗng = không chặn đầu đó.
 */
export function dayMonthInRange(birthday: string, from: string, to: string): boolean {
  const md = birthday.slice(5)
  // Thiếu một đầu: chỉ chặn theo đầu còn lại (so ngày-tháng).
  if (!from || !to) return (!from || md >= from.slice(5)) && (!to || md <= to.slice(5))
  // Khoảng ≥ 1 năm phủ mọi ngày-tháng.
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 >= 365) return true
  const a = from.slice(5)
  const b = to.slice(5)
  // a > b nghĩa là khoảng vắt qua năm mới (vd 12-25 → 01-05).
  return a <= b ? md >= a && md <= b : md >= a || md <= b
}
