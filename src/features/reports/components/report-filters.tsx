import { ChevronsUpDown } from 'lucide-react'
import type { Branch } from '@/api/contract'
import { daysBetweenInclusive, lastDaysRange } from '@/lib/date-range'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DateInput } from '@/components/date-input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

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
      <span className='text-muted-foreground text-sm'>Từ</span>
      <DateInput
        aria-label='Từ ngày'
        size='sm'
        className='w-36'
        value={range.from}
        max={range.to}
        // Bỏ qua giá trị rỗng/đảo ngược: người dùng đang gõ dở thì không gọi API.
        onChange={(v) => v && onChange({ ...range, from: v })}
      />
      <span className='text-muted-foreground text-sm'>Đến</span>
      <DateInput
        aria-label='Đến ngày'
        size='sm'
        className='w-36'
        value={range.to}
        min={range.from}
        onChange={(v) => v && onChange({ ...range, to: v })}
      />
    </div>
  )
}

/** Giá trị đặc biệt của BranchSingleSelect: toàn chuỗi (không gửi branchId). */
export const ALL_BRANCHES = 'all'

/**
 * Chọn MỘT chi nhánh cho tab báo cáo kho (BE nhận branchId đơn). `allowAll` chỉ bật cho ADMIN và tab hỗ trợ
 * toàn chuỗi; `value` rỗng = chưa chọn (hiện placeholder).
 */
export function BranchSingleSelect({
  branches,
  value,
  onChange,
  allowAll,
}: {
  branches: Branch[]
  value: string
  onChange: (id: string) => void
  allowAll: boolean
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size='sm' className='w-52' aria-label='Chi nhánh'>
        <SelectValue placeholder='Chọn chi nhánh' />
      </SelectTrigger>
      <SelectContent>
        {allowAll && <SelectItem value={ALL_BRANCHES}>Toàn chuỗi</SelectItem>}
        {branches.map((b) => (
          <SelectItem key={b.id} value={b.id}>
            {b.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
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
