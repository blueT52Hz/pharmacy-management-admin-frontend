import { useState } from 'react'
import { vi } from 'date-fns/locale'
import { CalendarIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { vnParts } from '@/lib/vn-time'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** 'YYYY-MM-DD' → 'dd/mm/yyyy'; rỗng/sai → ''. */
export function isoToDisplay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

/** 'dd/mm/yyyy' (đủ 8 chữ số, ngày có thật) → 'YYYY-MM-DD'; chưa đủ/không hợp lệ → ''. */
export function displayToIso(text: string): string {
  const digits = text.replace(/\D/g, '')
  if (digits.length !== 8) return ''
  const d = Number(digits.slice(0, 2))
  const m = Number(digits.slice(2, 4))
  const y = Number(digits.slice(4))
  const date = new Date(y, m - 1, d)
  // eslint-disable-next-line no-restricted-syntax -- kiểm tra ngày lịch người dùng gõ, Date dựng theo giờ máy nên đọc bằng getter máy
  if (y < 1900 || date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return ''
  return `${digits.slice(4)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`
}

/** Gõ chữ số → tự chèn "/" thành dd/mm/yyyy. */
function mask(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8)
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/')
}

/** 'Hôm nay' theo giờ VN, dựng thành Date lịch (00:00 giờ máy) để lịch tô đúng ngày. */
const vnToday = () => {
  const p = vnParts(new Date())
  return new Date(p.year, p.month - 1, p.day)
}

const isoToDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const dateToIso = (date: Date) =>
  // eslint-disable-next-line no-restricted-syntax -- Date do react-day-picker dựng theo giờ máy để đại diện ngày bấm, đọc bằng getter máy là đúng
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/**
 * Ô ngày hiển thị dd/mm/yyyy (ô `type='date'` gốc theo ngôn ngữ trình duyệt → máy tiếng Anh hiện mm/dd/yyyy).
 * Giá trị vào/ra vẫn 'YYYY-MM-DD' như ô gốc — thay `<Input type='date' onChange={(e) => f(e.target.value)} />`
 * bằng `<DateInput onChange={f} />`. Gõ tay (tự chèn "/") hoặc bấm biểu tượng lịch để chọn. Đang gõ dở hoặc ngày
 * không có thật → onChange(''); `min`/`max` ('YYYY-MM-DD') chặn ngày trên lịch và ngày gõ tay ngoài khoảng (viền đỏ).
 * Rời ô khi đang gõ dở/sai/xoá trắng → hiện lại giá trị đang giữ (người gọi bỏ qua '' thì ô không "nói dối").
 * `className` chỉ gắn wrapper (w-*, shrink-0, m-*); chiều cao dùng `size`; nền/căn chữ của ô dùng `inputClassName`.
 */
export function DateInput({
  value, onChange, onBlur, min, max, disabled, className, inputClassName, size, placeholder = 'dd/mm/yyyy', ...aria
}: {
  value: string
  onChange: (iso: string) => void
  onBlur?: () => void
  min?: string
  max?: string
  disabled?: boolean
  /** Wrapper (bố cục: w-*, shrink-0, m-*). */
  className?: string
  /** Ô input (bg-background, text-end…). */
  inputClassName?: string
  /** sm = h-8, default = h-9. Bỏ trống: lấy class `h-*` trong `className` (tương thích chỗ gọi cũ `className='h-8 w-36'`). */
  size?: 'sm' | 'default'
  placeholder?: string
  id?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
}) {
  const [text, setText] = useState(isoToDisplay(value))
  const [open, setOpen] = useState(false)
  // Giá trị đổi từ ngoài (reset form, preset ngày…) → ô hiện đúng; không đè lúc đang gõ dở (cùng ra '').
  // Chỉnh state ngay lúc render thay vì effect (react.dev: "Adjusting some state when a prop changes").
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    if (toIso(text) !== value) setText(isoToDisplay(value))
  }

  function toIso(t: string) {
    const iso = displayToIso(t)
    return iso && (min && iso < min ? '' : max && iso > max ? '' : iso)
  }

  const emit = (t: string) => {
    setText(t)
    const iso = toIso(t)
    if (iso !== value) onChange(iso)
  }

  const typedIso = displayToIso(text)
  const outOfRange = !!typedIso && !toIso(text)
  // Chỗ gọi cũ gắn chiều cao qua className → vẫn áp cho ô input khi chưa truyền `size`.
  const legacyHeight = size ? undefined : className?.split(/\s+/).filter((c) => /^h-/.test(c))

  return (
    <div className={cn('relative', className)}>
      <Input
        {...aria}
        aria-invalid={aria['aria-invalid'] || outOfRange || undefined}
        inputMode='numeric'
        autoComplete='off'
        placeholder={placeholder}
        disabled={disabled}
        className={cn(size === 'sm' ? 'h-8' : 'h-9', legacyHeight, 'pe-8 tabular-nums', inputClassName)}
        value={text}
        onChange={(e) => emit(mask(e.target.value))}
        onBlur={() => {
          // Gõ dở / sai / ngoài khoảng / xoá trắng → ô hiện đúng giá trị đang giữ (rỗng nếu người gọi nhận '').
          const iso = toIso(text)
          if (!iso || iso !== value) setText(isoToDisplay(value))
          onBlur?.()
        }}
      />
      <Popover open={open} onOpenChange={setOpen}>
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
            selected={value ? isoToDate(value) : undefined}
            defaultMonth={value ? isoToDate(value) : undefined}
            disabled={[
              ...(min ? [{ before: isoToDate(min) }] : []),
              ...(max ? [{ after: isoToDate(max) }] : []),
            ]}
            onSelect={(date) => {
              if (!date) return
              emit(isoToDisplay(dateToIso(date)))
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}
