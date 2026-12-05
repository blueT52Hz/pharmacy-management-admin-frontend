import { lastDaysRange } from '@/lib/date-range'
import { addDaysIso, vnTodayIso } from '@/lib/vn-time'
import { Button } from '@/components/ui/button'
import { DateInput } from '@/components/date-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export type StatsPreset = '7d' | '30d' | 'month' | 'custom'

export interface StatsPeriod {
  preset: StatsPreset
  from: string
  to: string
}

/** BE nhận tối đa 366 ngày, tính cả hai đầu. */
const MAX_SPAN_DAYS = 366
const ALL_USERS = 'all'

const PRESETS: { value: StatsPreset; label: string }[] = [
  { value: '7d', label: '7 ngày' },
  { value: '30d', label: '30 ngày' },
  { value: 'month', label: 'Tháng này' },
  { value: 'custom', label: 'Tùy chọn' },
]

export const defaultStatsPeriod = (): StatsPeriod => ({ preset: '30d', ...lastDaysRange(30) })

function periodFor(preset: StatsPreset, current: StatsPeriod): StatsPeriod {
  if (preset === '7d') return { preset, ...lastDaysRange(7) }
  if (preset === '30d') return { preset, ...lastDaysRange(30) }
  if (preset === 'month') {
    const today = vnTodayIso()
    return { preset, from: `${today.slice(0, 8)}01`, to: today }
  }
  return { ...current, preset }
}

export function ChatbotStatsFilters({
  period,
  onPeriodChange,
  users,
  userId,
  onUserChange,
}: {
  period: StatsPeriod
  onPeriodChange: (period: StatsPeriod) => void
  users: { userId: string; fullName: string }[]
  userId: string | undefined
  onUserChange: (user: { userId: string; fullName: string } | undefined) => void
}) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      {PRESETS.map((p) => (
        <Button
          key={p.value}
          size='sm'
          variant={period.preset === p.value ? 'default' : 'outline'}
          onClick={() => onPeriodChange(periodFor(p.value, period))}
        >
          {p.label}
        </Button>
      ))}
      {period.preset === 'custom' && (
        <>
          {/* DateInput trả '' khi đang gõ dở hoặc ngoài min/max: bỏ qua để không gọi API sai. */}
          <DateInput
            aria-label='Từ ngày'
            size='sm'
            className='w-36'
            value={period.from}
            min={addDaysIso(period.to, -(MAX_SPAN_DAYS - 1))}
            max={period.to}
            onChange={(from) => from && onPeriodChange({ ...period, from })}
          />
          <span className='text-muted-foreground text-sm'>đến</span>
          <DateInput
            aria-label='Đến ngày'
            size='sm'
            className='w-36'
            value={period.to}
            min={period.from}
            max={addDaysIso(period.from, MAX_SPAN_DAYS - 1)}
            onChange={(to) => to && onPeriodChange({ ...period, to })}
          />
        </>
      )}
      <Select
        value={userId ?? ALL_USERS}
        onValueChange={(value) => onUserChange(users.find((u) => u.userId === value))}
      >
        <SelectTrigger size='sm' className='w-52' aria-label='Nhân viên'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_USERS}>Tất cả nhân viên</SelectItem>
          {users.map((u) => (
            <SelectItem key={u.userId} value={u.userId}>
              {u.fullName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
