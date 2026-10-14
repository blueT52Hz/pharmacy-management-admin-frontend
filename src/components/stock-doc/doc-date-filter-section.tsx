import { useState } from 'react'
import { CalendarDays, ChevronRight } from 'lucide-react'
import { DATE_PRESET_GROUPS, DATE_PRESET_LABELS, datePresetRange, type DatePreset } from '@/lib/date-presets'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { FilterSection } from '@/features/drugs/components/products-filter-sections'

export type DocDateFilterValue = { period?: DatePreset; from?: string; to?: string }
/** Có from/to = "Tùy chỉnh" (bỏ qua period). */
export const isCustomDateRange = (v: DocDateFilterValue) => Boolean(v.from || v.to)

const BOX =
  'border-input dark:bg-input/30 flex h-8 min-w-0 flex-1 items-center justify-between gap-2 rounded-md border bg-transparent px-2.5 text-start text-sm shadow-xs'

/** Chấm tròn radio — chỉ để nhìn, cả hàng là nút bấm. */
const Dot = ({ on }: { on: boolean }) => (
  <span className={cn('flex size-4 shrink-0 items-center justify-center rounded-full border', on ? 'border-primary' : 'border-input')}>
    {on && <span className='bg-primary size-2 rounded-full' />}
  </span>
)

const fmt = (ymd?: string) => (ymd ? ymd.split('-').reverse().join('/') : '…')

/**
 * Lọc thời gian như KiotViet: [● Tháng này  >] mở bảng mốc ngày/tuần/tháng/quý/năm;
 * [○ Tùy chỉnh  📅] mở ô chọn từ–đến. Không tự đọc URL — trang truyền `value` + `onChange`.
 */
/** Mốc trong ô: preset thường, hoặc 'all-time' khi trang bật allTime (không ghi lên URL — là mặc định). */
type PresetChoice = DatePreset | 'all-time'
const presetLabel = (p: PresetChoice) => (p === 'all-time' ? 'Toàn thời gian' : DATE_PRESET_LABELS[p])

export function DocDateFilterSection({ title = 'Ngày tạo', value, onChange, allTime = false, bare = false }: {
  title?: string
  value: DocDateFilterValue
  onChange: (next: DocDateFilterValue) => void
  /** Có mốc "Toàn thời gian" và lấy nó làm mặc định (danh sách NCC). */
  allTime?: boolean
  /** Chỉ phần chọn mốc, không bọc thẻ — để nhúng vào thẻ khác (Tổng mua của NCC). */
  bare?: boolean
}) {
  const custom = isCustomDateRange(value)
  const fallback: PresetChoice = allTime ? 'all-time' : 'this-month'
  const preset: PresetChoice = value.period ?? fallback
  const [presetOpen, setPresetOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  // Nháp từ–đến: chỉ ghi URL khi bấm Áp dụng.
  const [from, setFrom] = useState(value.from ?? '')
  const [to, setTo] = useState(value.to ?? '')
  const invalid = Boolean(from && to && from > to)

  const choosePreset = (p: PresetChoice) => {
    // Đúng mặc định thì xoá khỏi URL.
    onChange({ period: p === fallback || p === 'all-time' ? undefined : p, from: undefined, to: undefined })
    setPresetOpen(false)
  }
  const openCustom = (open: boolean) => {
    if (open && !custom) {
      // Gợi ý sẵn khoảng của mốc đang chọn ("Toàn thời gian" → gợi ý tháng này).
      const r = datePresetRange(preset === 'all-time' ? 'this-month' : preset)
      setFrom(r.from)
      setTo(r.to)
    }
    setCustomOpen(open)
  }

  const body = (
      <div className='space-y-2'>
        <Popover open={presetOpen} onOpenChange={setPresetOpen}>
          <div className='flex items-center gap-2'>
            <button type='button' aria-label='Chọn mốc thời gian' onClick={() => choosePreset(preset)}>
              <Dot on={!custom} />
            </button>
            <PopoverTrigger asChild>
              <button type='button' className={cn(BOX, !custom && 'border-primary/60')}>
                <span className='truncate'>{presetLabel(preset)}</span>
                <ChevronRight className='text-muted-foreground size-4 shrink-0' />
              </button>
            </PopoverTrigger>
          </div>
          <PopoverContent side='right' align='start' sideOffset={12} className='w-auto p-4'>
            <div className='flex gap-6'>
              {allTime && (
                <div className='space-y-2'>
                  <p className='text-sm font-semibold whitespace-nowrap'>Tất cả</p>
                  <button
                    type='button'
                    onClick={() => choosePreset('all-time')}
                    className={cn(
                      'rounded-full border px-3 py-1 text-sm whitespace-nowrap transition-colors',
                      !custom && preset === 'all-time' ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-accent'
                    )}
                  >
                    Toàn thời gian
                  </button>
                </div>
              )}
              {DATE_PRESET_GROUPS.map((g) => (
                <div key={g.title} className='space-y-2'>
                  <p className='text-sm font-semibold whitespace-nowrap'>{g.title}</p>
                  <div className='flex flex-col items-start gap-2'>
                    {g.presets.map((p) => {
                      const on = !custom && p === preset
                      return (
                        <button
                          key={p}
                          type='button'
                          onClick={() => choosePreset(p)}
                          className={cn(
                            'rounded-full border px-3 py-1 text-sm whitespace-nowrap transition-colors',
                            on ? 'bg-primary text-primary-foreground border-primary' : 'hover:bg-accent'
                          )}
                        >
                          {DATE_PRESET_LABELS[p]}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <Popover open={customOpen} onOpenChange={openCustom}>
          <div className='flex items-center gap-2'>
            <button type='button' aria-label='Tùy chỉnh khoảng ngày' onClick={() => openCustom(true)}>
              <Dot on={custom} />
            </button>
            <PopoverTrigger asChild>
              <button type='button' className={cn(BOX, custom && 'border-primary/60')}>
                <span className='truncate'>{custom ? `${fmt(value.from)} - ${fmt(value.to)}` : 'Tùy chỉnh'}</span>
                <CalendarDays className='text-muted-foreground size-4 shrink-0' />
              </button>
            </PopoverTrigger>
          </div>
          <PopoverContent side='right' align='start' sideOffset={12} className='w-72 space-y-3'>
            <div className='grid grid-cols-[3rem_1fr] items-center gap-2 text-sm'>
              <span className='text-muted-foreground'>Từ</span>
              <Input type='date' aria-label='Từ ngày' className='h-8' value={from} onChange={(e) => setFrom(e.target.value)} />
              <span className='text-muted-foreground'>Đến</span>
              <Input type='date' aria-label='Đến ngày' className='h-8' value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            {invalid && <p className='text-destructive text-xs'>Ngày bắt đầu đang sau ngày kết thúc</p>}
            <div className='flex justify-end gap-2'>
              <Button variant='outline' size='sm' onClick={() => setCustomOpen(false)}>Bỏ qua</Button>
              <Button
                size='sm'
                disabled={invalid || (!from && !to)}
                onClick={() => {
                  onChange({ from: from || undefined, to: to || undefined, period: undefined })
                  setCustomOpen(false)
                }}
              >
                Áp dụng
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
  )
  if (bare) return body
  return (
    <FilterSection title={title} active={custom || preset !== fallback}>
      {body}
    </FilterSection>
  )
}
