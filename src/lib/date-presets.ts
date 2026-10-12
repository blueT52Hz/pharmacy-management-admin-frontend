/**
 * Mốc thời gian nhanh của bộ lọc ngày kiểu KiotViet (Theo ngày / tuần / tháng / quý / năm).
 * Chưa có các mốc âm lịch (cần thư viện đổi lịch âm).
 */
export const DATE_PRESETS = [
  'today', 'yesterday',
  'this-week', 'last-week', 'last-7-days',
  'this-month', 'last-month', 'last-30-days',
  'this-quarter', 'last-quarter',
  'this-year', 'last-year',
] as const
export type DatePreset = (typeof DATE_PRESETS)[number]

export const DATE_PRESET_LABELS: Record<DatePreset, string> = {
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  'this-week': 'Tuần này',
  'last-week': 'Tuần trước',
  'last-7-days': '7 ngày qua',
  'this-month': 'Tháng này',
  'last-month': 'Tháng trước',
  'last-30-days': '30 ngày qua',
  'this-quarter': 'Quý này',
  'last-quarter': 'Quý trước',
  'this-year': 'Năm nay',
  'last-year': 'Năm trước',
}

/** Các cột trong bảng chọn mốc, đúng thứ tự KiotViet. */
export const DATE_PRESET_GROUPS: { title: string; presets: DatePreset[] }[] = [
  { title: 'Theo ngày', presets: ['today', 'yesterday'] },
  { title: 'Theo tuần', presets: ['this-week', 'last-week', 'last-7-days'] },
  { title: 'Theo tháng', presets: ['this-month', 'last-month', 'last-30-days'] },
  { title: 'Theo quý', presets: ['this-quarter', 'last-quarter'] },
  { title: 'Theo năm', presets: ['this-year', 'last-year'] },
]

/** 'YYYY-MM-DD' theo giờ máy. */
export const toYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Khoảng ngày LOCAL (YYYY-MM-DD, gồm cả hai đầu) của một mốc. Tuần bắt đầu thứ Hai. */
export function datePresetRange(p: DatePreset, now = new Date()): { from: string; to: string } {
  const y = now.getFullYear()
  const m = now.getMonth()
  const d = now.getDate()
  const day = (yy: number, mm: number, dd: number) => toYmd(new Date(yy, mm, dd))
  const monday = d - ((now.getDay() + 6) % 7)
  const q = Math.floor(m / 3) * 3
  switch (p) {
    case 'today': return { from: day(y, m, d), to: day(y, m, d) }
    case 'yesterday': return { from: day(y, m, d - 1), to: day(y, m, d - 1) }
    case 'this-week': return { from: day(y, m, monday), to: day(y, m, monday + 6) }
    case 'last-week': return { from: day(y, m, monday - 7), to: day(y, m, monday - 1) }
    case 'last-7-days': return { from: day(y, m, d - 6), to: day(y, m, d) }
    case 'this-month': return { from: day(y, m, 1), to: day(y, m + 1, 0) }
    case 'last-month': return { from: day(y, m - 1, 1), to: day(y, m, 0) }
    case 'last-30-days': return { from: day(y, m, d - 29), to: day(y, m, d) }
    case 'this-quarter': return { from: day(y, q, 1), to: day(y, q + 3, 0) }
    case 'last-quarter': return { from: day(y, q - 3, 1), to: day(y, q, 0) }
    case 'this-year': return { from: day(y, 0, 1), to: day(y, 11, 31) }
    case 'last-year': return { from: day(y - 1, 0, 1), to: day(y - 1, 11, 31) }
  }
}
