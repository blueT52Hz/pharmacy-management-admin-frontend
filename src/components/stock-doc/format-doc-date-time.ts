const pad = (n: number) => String(n).padStart(2, '0')

/** dd/MM/yyyy HH:mm theo giờ máy (như KiotViet). */
export const formatDocDateTime = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
