import { useRef, useState } from 'react'
import { Check, CircleX, ImageIcon, Search, X } from 'lucide-react'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'

const MAX_TAGS = 1

/**
 * Ô "Theo mã, tên hàng" như KiotViet: gõ để gợi ý hàng (ảnh, tên, mã), bấm để chọn/bỏ;
 * hàng đã chọn thành tag theo mã (+N, nút xoá hết) và bảng chỉ còn những hàng này.
 */
export function PriceProductPicker({ value, onChange }: { value: string[]; onChange: (codes: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const q = useDebouncedValue(text.trim(), 250)
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  // Server đã bỏ dấu khi tìm; 20 gợi ý là đủ (KiotViet cũng chỉ hiện vài dòng).
  const { data, isFetching } = useDrugs({ q, statuses: ['active'], page: 1, pageSize: 20 })
  const items = data?.items ?? []

  const toggle = (code: string) =>
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code])

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        // Đóng mà chưa chọn gì → bỏ chữ dở, ô chỉ còn tag.
        if (!o) setText('')
      }}
    >
      <PopoverAnchor asChild>
        <div
          ref={wrapRef}
          data-tour='price-book-search'
          className='border-input dark:bg-input/30 focus-within:border-ring focus-within:ring-ring/50 flex h-8 w-full items-center gap-1.5 rounded-md border bg-transparent px-2.5 text-sm shadow-xs focus-within:ring-[3px] sm:max-w-md'
          onClick={() => inputRef.current?.focus()}
        >
          <Search className='text-muted-foreground size-4 shrink-0' />
          {value.slice(0, MAX_TAGS).map((code) => (
            <Badge key={code} variant='secondary' className='shrink-0 gap-1 rounded-sm px-1.5 font-normal'>
              {code}
              <button type='button' aria-label={`Bỏ ${code}`} className='hover:text-destructive' onClick={(e) => { e.stopPropagation(); toggle(code) }}>
                <X className='size-3' />
              </button>
            </Badge>
          ))}
          <input
            ref={inputRef}
            value={text}
            placeholder={value.length ? '' : 'Theo mã, tên hàng'}
            aria-label='Theo mã, tên hàng'
            className='placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none'
            onFocus={() => setOpen(true)}
            onChange={(e) => { setText(e.target.value); setOpen(true) }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false)
              // Xoá lùi khi ô trống → bỏ tag cuối (như ô tag thông thường).
              if (e.key === 'Backspace' && text === '' && value.length) onChange(value.slice(0, -1))
            }}
          />
          {value.length > MAX_TAGS && (
            <Badge variant='default' className='shrink-0 rounded-sm px-1.5'>+{value.length - MAX_TAGS}</Badge>
          )}
          {value.length > 0 && (
            <button type='button' aria-label='Bỏ chọn tất cả hàng' className='text-muted-foreground hover:text-foreground shrink-0' onClick={(e) => { e.stopPropagation(); onChange([]) }}>
              <CircleX className='size-4' />
            </button>
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent
        align='start'
        className='w-(--radix-popover-trigger-width) min-w-80 p-0'
        // Giữ focus ở ô gõ; bấm vào chính ô (anchor) không tính là bấm ra ngoài.
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => { if (wrapRef.current?.contains(e.target as Node)) e.preventDefault() }}
      >
        <ul className='max-h-80 overflow-y-auto py-1'>
          {items.length === 0 && (
            <li className='text-muted-foreground px-3 py-2 text-sm'>{isFetching ? 'Đang tìm...' : 'Không tìm thấy hàng hóa'}</li>
          )}
          {items.map((d) => {
            const checked = value.includes(d.code)
            return (
              <li
                key={d.id}
                role='option'
                aria-selected={checked}
                className={cn('hover:bg-accent flex cursor-pointer items-center gap-3 px-3 py-2', checked && 'bg-accent/60')}
                // mousedown thay click: không làm ô gõ mất focus (popover không tự đóng).
                // Chọn xong thì xoá chữ đang gõ để tìm tiếp hàng khác (như KiotViet).
                onMouseDown={(e) => { e.preventDefault(); toggle(d.code); setText('') }}
              >
                <div className='bg-muted flex size-10 shrink-0 items-center justify-center overflow-hidden rounded'>
                  {d.images?.[0] ? <img src={d.images[0]} alt='' className='size-full object-cover' /> : <ImageIcon className='text-muted-foreground size-5' />}
                </div>
                <div className='min-w-0 flex-1'>
                  <p className='truncate text-sm font-medium'>{d.name}</p>
                  <p className='text-muted-foreground text-xs'>{d.code}</p>
                </div>
                {checked && <Check className='text-primary size-4 shrink-0' />}
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
