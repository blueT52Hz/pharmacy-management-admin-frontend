import { ChevronsUpDown } from 'lucide-react'
import type { Branch } from '@/api/contract'
import { daysBetweenInclusive, lastDaysRange } from '@/lib/date-range'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export interface DateRange {
  from: string
  to: string
}

const PRESETS = [7, 30, 90] as const

/** Preset đang chọn: khoảng kết thúc hôm nay và đúng N ngày. */
function activePreset(range: DateRange): number | null {
  const today = lastDaysRange(1).to
  if (range.to !== today) return null
  const n = daysBetweenInclusive(range.from, range.to)
  return (PRESETS as readonly number[]).includes(n) ? n : null
}

export function DateRangeFilter({
  range,
  onChange,
}: {
  range: DateRange
  onChange: (r: DateRange) => void
}) {
  const active = activePreset(range)
  return (
    <div className='flex flex-wrap items-center gap-2'>
      {PRESETS.map((n) => (
        <Button
          key={n}
          size='sm'
          variant={active === n ? 'default' : 'outline'}
          onClick={() => onChange(lastDaysRange(n))}
        >
          {n} ngày
        </Button>
      ))}
      <Input
        type='date'
        aria-label='Từ ngày'
        className='h-8 w-36'
        value={range.from}
        max={range.to}
        // Bỏ qua giá trị rỗng/đảo ngược: người dùng đang gõ dở thì không gọi API.
        onChange={(e) => e.target.value && onChange({ ...range, from: e.target.value })}
      />
      <span className='text-muted-foreground text-sm'>đến</span>
      <Input
        type='date'
        aria-label='Đến ngày'
        className='h-8 w-36'
        value={range.to}
        min={range.from}
        onChange={(e) => e.target.value && onChange({ ...range, to: e.target.value })}
      />
    </div>
  )
}

/**
 * Chọn nhiều chi nhánh. `selected` luôn là tập hiệu lực (không rỗng): bỏ chọn
 * chi nhánh cuối cùng bị chặn để báo cáo không rơi vào trạng thái "không chi nhánh".
 */
export function BranchMultiSelect({
  branches,
  selected,
  onChange,
}: {
  branches: Branch[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const toggle = (id: string) => {
    const next = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id]
    if (next.length > 0) onChange(next)
  }
  const label =
    selected.length === branches.length
      ? 'Tất cả chi nhánh'
      : `${selected.length}/${branches.length} chi nhánh`

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant='outline' size='sm' className='justify-between gap-2'>
          {label}
          <ChevronsUpDown className='size-4 opacity-50' />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='start' className='w-64 space-y-2 p-3'>
        {branches.map((b) => (
          <label key={b.id} className='flex cursor-pointer items-center gap-2 text-sm'>
            <Checkbox
              checked={selected.includes(b.id)}
              onCheckedChange={() => toggle(b.id)}
            />
            <span className='truncate'>{b.name}</span>
          </label>
        ))}
      </PopoverContent>
    </Popover>
  )
}
