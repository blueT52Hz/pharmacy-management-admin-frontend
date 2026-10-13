/** ISO → 'YYYY-MM-DD' theo giờ máy (lọc "Hôm nay / Tháng này" khớp đồng hồ người dùng). */
export function localDay(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
