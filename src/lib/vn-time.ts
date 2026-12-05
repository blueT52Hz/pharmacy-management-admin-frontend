/**
 * Nguồn duy nhất cho giờ Việt Nam. DB/BE lưu thời điểm tuyệt đối (ISO có `Z`); FE LUÔN hiển thị/tính theo
 * `Asia/Ho_Chi_Minh` bất kể múi giờ máy. Không dùng getHours/getDate/toLocale* trực tiếp ở nơi khác.
 * Cột ngày-không-giờ ('YYYY-MM-DD': HSD, NSX, ngày hoá đơn) là ngày lịch thuần — xử lý bằng chuỗi, không đổi múi.
 */
export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh'

/** VN không có DST, luôn UTC+7 → dùng offset cố định cho các phép đổi giờ-VN → UTC. */
const VN_OFFSET_MS = 7 * 3_600_000
const DAY_MS = 86_400_000

export type VnParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  /** 0 = Chủ nhật … 6 = Thứ bảy. */
  weekday: number
}

// Cache formatter (tạo Intl.DateTimeFormat khá tốn).
const partsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: VN_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
})
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

const toDate = (input: Date | string | number): Date => (input instanceof Date ? input : new Date(input))

/** Chuỗi 'YYYY-MM-DD' thuần (ngày lịch, không giờ). */
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

/** Các thành phần ngày giờ theo giờ VN của một thời điểm. Input không hợp lệ → null. */
export function vnPartsOrNull(input: Date | string | number): VnParts | null {
  const d = toDate(input)
  if (Number.isNaN(d.getTime())) return null
  const o: Record<string, string> = {}
  for (const p of partsFmt.formatToParts(d)) o[p.type] = p.value
  return {
    year: Number(o.year),
    month: Number(o.month),
    day: Number(o.day),
    hour: Number(o.hour),
    minute: Number(o.minute),
    second: Number(o.second),
    weekday: WEEKDAYS.indexOf(o.weekday),
  }
}

/** Như `vnPartsOrNull` nhưng ném lỗi khi input không hợp lệ. */
export function vnParts(input: Date | string | number): VnParts {
  const p = vnPartsOrNull(input)
  if (!p) throw new RangeError(`Thời điểm không hợp lệ: ${String(input)}`)
  return p
}

/**
 * ISO/Date → 'dd/MM/yyyy HH:mm' (giờ VN); `{ seconds: true }` → 'dd/MM/yyyy HH:mm:ss'.
 * Rỗng/không hợp lệ → '—'. Chuỗi 'YYYY-MM-DD' thuần (phiếu cũ) hiểu là 00:00 giờ VN của ngày đó.
 */
export function formatVnDateTime(
  iso: Date | string | number | null | undefined,
  opts?: { seconds?: boolean },
): string {
  if (iso === null || iso === undefined || iso === '') return '-'
  const src = typeof iso === 'string' && DATE_ONLY.test(iso) ? `${iso}T00:00:00+07:00` : iso
  const p = vnPartsOrNull(src)
  if (!p) return '-'
  const hm = `${pad(p.hour)}:${pad(p.minute)}${opts?.seconds ? `:${pad(p.second)}` : ''}`
  return `${pad(p.day)}/${pad(p.month)}/${p.year} ${hm}`
}

/**
 * → 'dd/MM/yyyy'. Chuỗi 'YYYY-MM-DD' thuần: cắt chuỗi, không đổi múi. Timestamp: ngày theo giờ VN.
 * Rỗng/không hợp lệ → '—'.
 */
export function formatVnDate(iso: Date | string | number | null | undefined): string {
  if (iso === null || iso === undefined || iso === '') return '-'
  if (typeof iso === 'string') {
    const m = DATE_ONLY.exec(iso)
    if (m) return `${m[3]}/${m[2]}/${m[1]}`
  }
  const p = vnPartsOrNull(iso)
  return p ? `${pad(p.day)}/${pad(p.month)}/${p.year}` : '-'
}

/** → 'HH:mm' theo giờ VN. Rỗng/không hợp lệ → '—'. */
export function formatVnTime(iso: Date | string | number | null | undefined): string {
  if (iso === null || iso === undefined || iso === '') return '-'
  const p = vnPartsOrNull(iso)
  return p ? `${pad(p.hour)}:${pad(p.minute)}` : '-'
}

/** Ngày theo giờ VN của một thời điểm → 'YYYY-MM-DD'. Không hợp lệ → ném lỗi. */
export function vnDateIso(input: Date | string | number): string {
  const p = vnParts(input)
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`
}

/** Hôm nay theo giờ VN, 'YYYY-MM-DD'. */
export function vnTodayIso(now: Date | number = new Date()): string {
  return vnDateIso(now)
}

/** Giờ hiện tại theo giờ VN, 'HH:mm'. */
export function vnNowHm(now: Date | number = new Date()): string {
  return formatVnTime(now)
}

/** Ngày lịch 'YYYY-MM-DD' → số ngày kể từ epoch (thuần lịch, không phụ thuộc múi). Sai định dạng → NaN. */
function ymdToDayNumber(ymd: string): number {
  const m = DATE_ONLY.exec(ymd)
  if (!m) return NaN
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS
}

const dayNumberToYmd = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10)

/** Cộng `days` ngày (âm = trừ) vào 'YYYY-MM-DD', theo lịch. */
export function addDaysIso(ymd: string, days: number): string {
  const n = ymdToDayNumber(ymd)
  if (Number.isNaN(n)) throw new RangeError(`Ngày không hợp lệ: ${ymd}`)
  return dayNumberToYmd(n + days)
}

/** Ngày lịch dựng từ (năm, tháng 1-12, ngày); tháng/ngày tràn được chuẩn hoá (vd ngày 0 = ngày cuối tháng trước). */
export function ymdFromParts(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10)
}

/** Số ngày giữa hai 'YYYY-MM-DD' (b - a). */
export function diffDaysIso(a: string, b: string): number {
  return ymdToDayNumber(b) - ymdToDayNumber(a)
}

/** Thứ trong tuần của 'YYYY-MM-DD': 0 = Chủ nhật … 6 = Thứ bảy. */
export function weekdayOfIso(ymd: string): number {
  return (((ymdToDayNumber(ymd) + 4) % 7) + 7) % 7 // 1970-01-01 là thứ Năm
}

/** ISO UTC của 00:00:00.000 giờ VN ngày `ymd`. */
export function vnDayStartIso(ymd: string): string {
  const n = ymdToDayNumber(ymd)
  if (Number.isNaN(n)) throw new RangeError(`Ngày không hợp lệ: ${ymd}`)
  return new Date(n * DAY_MS - VN_OFFSET_MS).toISOString()
}

/** ISO UTC của 23:59:59.999 giờ VN ngày `ymd`. */
export function vnDayEndIso(ymd: string): string {
  const n = ymdToDayNumber(ymd)
  if (Number.isNaN(n)) throw new RangeError(`Ngày không hợp lệ: ${ymd}`)
  return new Date((n + 1) * DAY_MS - VN_OFFSET_MS - 1).toISOString()
}

/** Thời điểm → giá trị ô `datetime-local` 'YYYY-MM-DDTHH:mm' theo giờ VN. Rỗng/không hợp lệ → ''. */
export function isoToVnLocalInput(iso: Date | string | number | null | undefined): string {
  if (iso === null || iso === undefined || iso === '') return ''
  const p = vnPartsOrNull(iso)
  return p ? `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}` : ''
}

/**
 * Giá trị ô `datetime-local` (hiểu là GIỜ VN) → ISO UTC. Chấp nhận thêm: 'YYYY-MM-DD' (= 00:00 VN) và chuỗi
 * đã có múi giờ (`Z`/`+hh:mm`, giữ nguyên thời điểm). Rỗng/không hợp lệ → ''.
 */
export function vnLocalInputToIso(value: string | null | undefined): string {
  if (!value) return ''
  let s = value.trim()
  if (DATE_ONLY.test(s)) s = `${s}T00:00`
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(s)
  const d = new Date(hasZone ? s : `${s}${/T\d{2}:\d{2}:\d{2}/.test(s) ? '' : ':00'}+07:00`)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString()
}
