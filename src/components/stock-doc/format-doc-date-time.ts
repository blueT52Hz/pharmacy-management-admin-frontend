const pad = (n: number) => String(n).padStart(2, '0')

/** dd/MM/yyyy HH:mm theo giờ máy (như KiotViet). */
export const formatDocDateTime = (iso?: string) => {
  if (!iso) return '—'
  // Chuỗi chỉ-ngày ('YYYY-MM-DD', phiếu cũ) hiểu là 00:00 giờ máy, không phải UTC.
  const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
