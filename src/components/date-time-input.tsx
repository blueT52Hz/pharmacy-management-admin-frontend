import { useState } from 'react'
import { vi } from 'date-fns/locale'
import { CalendarIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { displayToIso } from '@/components/date-input'
import { vnNowHm, vnParts, vnTodayIso } from '@/lib/vn-time'

const pad = (n: number) => String(n).padStart(2, '0')

/** 'YYYY-MM-DDTHH:mm' (giá trị ô datetime-local) → 'dd/mm/yyyy HH:mm'; rỗng/sai → ''. */
export function localToDisplay(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v)
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : ''
}

/** 'dd/mm/yyyy HH:mm' (đủ 12 chữ số, ngày có thật, giờ 00–23, phút 00–59) → 'YYYY-MM-DDTHH:mm'; chưa đủ/sai → ''. */
export function displayToLocal(text: string): string {
  const d = text.replace(/\D/g, '')
  if (d.length !== 12) return ''
  const date = displayToIso(d.slice(0, 8))
  const hh = Number(d.slice(8, 10))
  const mm = Number(d.slice(10, 12))
  return date && hh <= 23 && mm <= 59 ? `${date}T${d.slice(8, 10)}:${d.slice(10, 12)}` : ''
}

/** Gõ chữ số → 'dd/mm/yyyy HH:mm' (tự chèn "/", " ", ":"). */
export function maskDateTime(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 12)
  const date = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join('/')
  const time = [d.slice(8, 10), d.slice(10, 12)].filter(Boolean).join(':')
  return time ? `${date} ${time}` : date
}

/** Gõ chữ số → 'HH:mm'. */
function maskTime(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 4)
  return [d.slice(0, 2), d.slice(2)].filter(Boolean).join(':')
}

/** Chuỗi 'YYYY-MM-DDTHH:mm' (đủ 16 ký tự, có số 0 đệm) so sánh được theo thứ tự chữ → kẹp vào [min, max]. */
export function clampLocal(v: string, min?: string, max?: string): string {
  if (min && v < min) return min
  if (max && v > max) return max
  return v
}

const validHm = (hm: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(hm)
const ymdToDate = (local: string) => {
  const [y, m, d] = local.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}
// eslint-disable-next-line no-restricted-syntax -- Date do react-day-picker dựng theo giờ máy để đại diện ngày bấm, đọc bằng getter máy là đúng
const dateToYmd = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
/** Giờ hiện tại theo giờ VN. */
const nowHm = () => vnNowHm()
/** 'Hôm nay' theo giờ VN, dựng thành Date lịch (00:00 giờ máy) để lịch tô đúng ngày. */
const vnToday = () => {
  const p = vnParts(new Date())
  return new Date(p.year, p.month - 1, p.day)
}

export type DateTimeInputProps = {
  value: string
  onChange: (local: string) => void
  onBlur?: () => void
  min?: string
  max?: string
  disabled?: boolean
  /** Wrapper (bố cục: w-*, shrink-0, m-*). */
  className?: string
  /** Ô input (bg-background, text-end…). Chiều cao dùng `size`. */
  inputClassName?: string
  /** sm = h-8, default = h-9. */
  size?: 'sm' | 'default'
  placeholder?: string
  id?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/**
 * Ô ngày-giờ hiển thị dd/mm/yyyy HH:mm (24h) — cùng giao diện `DateInput`. Giá trị vào/ra như ô `datetime-local`:
 * 'YYYY-MM-DDTHH:mm' (giờ Việt Nam); gõ dở/sai → onChange(''). `min`/`max` cùng định dạng (spread được `docDateBounds()`):
 * lịch chặn ngày ngoài khoảng, chọn trên lịch/ô giờ tự kẹp vào khoảng.
 * KHÁC `DateInput`: gõ tay ngoài khoảng VẪN phát giá trị (như ô gốc) + viền đỏ, để `DocDateIssue` báo lý do.
 * Rời ô: chỉ gõ ngày (8 số) → tự thêm giờ đang có (chưa có → giờ hiện tại); gõ dở/sai/xoá trắng → hiện lại giá trị đang giữ.
 * Chọn ngày trên lịch không đóng popover để còn chỉnh giờ; "Xong" đóng.
 */
export function DateTimeInput({
  value, onChange, onBlur, min, max, disabled, className, inputClassName, size = 'default',
  placeholder = 'dd/mm/yyyy hh:mm', ...aria
}: DateTimeInputProps) {
  const [text, setText] = useState(localToDisplay(value))
  const [open, setOpen] = useState(false)
  const [timeText, setTimeText] = useState('')
  // Giá trị đổi từ ngoài (reset, preset) → hiện đúng; không đè lúc đang gõ dở (react.dev: adjust state on prop change).
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    if (displayToLocal(text) !== value) setText(localToDisplay(value))
  }

  const typed = displayToLocal(text)
  const outOfRange = !!typed && ((!!min && typed < min) || (!!max && typed > max))

  const emit = (t: string) => {
    setText(t)
    const v = displayToLocal(t)
    if (v !== value) onChange(v)
  }
  const emitLocal = (local: string) => emit(localToDisplay(clampLocal(local, min, max)))

  const datePart = value.slice(0, 10)
  const timePart = value.slice(11, 16)

  return (
    <div className={cn('relative', className)}>
      <Input
        {...aria}
        aria-invalid={aria['aria-invalid'] || outOfRange || undefined}
        inputMode='numeric'
        autoComplete='off'
        placeholder={placeholder}
        disabled={disabled}
        className={cn(size === 'sm' ? 'h-8' : 'h-9', 'pe-8 tabular-nums', inputClassName)}
        value={text}
        onChange={(e) => emit(maskDateTime(e.target.value))}
        onBlur={() => {
          const digits = text.replace(/\D/g, '')
          const iso = digits.length === 8 ? displayToIso(digits) : ''
          if (iso) {
            // Chỉ gõ ngày → tự thêm giờ (không kẹp: gõ tay ngoài khoảng vẫn phát như ô gốc).
            emit(localToDisplay(`${iso}T${validHm(timePart) ? timePart : nowHm()}`))
          } else if (!displayToLocal(text) || displayToLocal(text) !== value) {
            // Gõ dở / sai / xoá trắng → ô hiện đúng giá trị đang giữ (rỗng nếu người gọi nhận '').
            setText(localToDisplay(value))
          }
          onBlur?.()
        }}
      />
      <Popover
        open={open}
        onOpenChange={(o) => {
          if (o) setTimeText(validHm(timePart) ? timePart : nowHm())
          setOpen(o)
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            disabled={disabled}
            aria-label='Mở lịch'
            className='text-muted-foreground absolute inset-y-0 end-0 h-full w-8 rounded-s-none'
          >
            <CalendarIcon className='size-4' />
          </Button>
        </PopoverTrigger>
        <PopoverContent className='w-auto p-0' align='end'>
          <Calendar
            mode='single'
            locale={vi}
            captionLayout='dropdown'
            startMonth={new Date(1900, 0)}
            endMonth={new Date(vnParts(new Date()).year + 20, 11)}
            today={vnToday()}
            // eslint-disable-next-line no-restricted-syntax -- Date do react-day-picker dựng theo giờ máy để đại diện ngày bấm, đọc bằng getter máy là đúng
            formatters={{ formatMonthDropdown: (date) => `Th${date.getMonth() + 1}` }}
            selected={datePart ? ymdToDate(datePart) : undefined}
            defaultMonth={datePart ? ymdToDate(datePart) : max ? ymdToDate(max) : undefined}
            disabled={[
              ...(min ? [{ before: ymdToDate(min) }] : []),
              ...(max ? [{ after: ymdToDate(max) }] : []),
            ]}
            onSelect={(date) => {
              if (!date) return
              // Giữ giờ đang có; chưa có → giờ hiện tại. Không đóng để còn chỉnh giờ.
              emitLocal(`${dateToYmd(date)}T${validHm(timeText) ? timeText : nowHm()}`)
            }}
          />
          <div className='flex items-center gap-2 border-t px-3 py-2'>
            <span className='text-muted-foreground text-sm'>Giờ</span>
            <Input
              aria-label='Giờ (HH:mm)'
              inputMode='numeric'
              autoComplete='off'
              placeholder='hh:mm'
              className='h-8 w-20 text-center tabular-nums'
              value={timeText}
              aria-invalid={timeText.length === 5 && !validHm(timeText) ? true : undefined}
              onChange={(e) => {
                const t = maskTime(e.target.value)
                setTimeText(t)
                if (validHm(t)) emitLocal(`${datePart || vnTodayIso()}T${t}`)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  setOpen(false)
                }
              }}
            />
            <Button
              type='button'
              variant='ghost'
              size='sm'
              className='ms-auto'
              onClick={() => {
                emitLocal(`${vnTodayIso()}T${nowHm()}`)
                setOpen(false)
              }}
            >
              Bây giờ
            </Button>
            <Button type='button' size='sm' onClick={() => setOpen(false)}>
              Xong
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
