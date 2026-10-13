import { Inbox } from 'lucide-react'
import { DATE_PRESET_LABELS, type DatePreset } from '@/lib/date-presets'
import { isCustomDateRange, type DocDateFilterValue } from './doc-date-filter-section'

/** Mốc rộng hơn để "tìm tiếp" — KiotViet nới khoảng thời gian khi bấm "vào đây". */
const WIDER: Partial<Record<DatePreset, DatePreset>> = {
  today: 'this-week',
  yesterday: 'this-week',
  'this-week': 'this-month',
  'last-week': 'this-month',
  'last-7-days': 'last-30-days',
  'this-month': 'this-quarter',
  'last-month': 'this-quarter',
  'last-30-days': 'this-quarter',
  'this-quarter': 'this-year',
  'last-quarter': 'this-year',
}

/** Ô trống của danh sách chứng từ kho, như KiotViet. */
export function DocListEmptyState({ value, onWiden }: { value: DocDateFilterValue; onWiden: (p: DatePreset) => void }) {
  const custom = isCustomDateRange(value)
  const preset: DatePreset = value.period ?? 'this-month'
  const wider = custom ? undefined : WIDER[preset]
  const when = custom ? 'trong khoảng thời gian đã chọn' : `trong ${DATE_PRESET_LABELS[preset].toLowerCase()}`

  return (
    <div className='flex flex-col items-center py-20 text-center'>
      <div className='mb-5 flex size-28 items-center justify-center rounded-full bg-sky-500/10'>
        <div className='flex size-20 items-center justify-center rounded-full bg-sky-500/15'>
          <Inbox className='size-10 text-sky-600 dark:text-sky-400' strokeWidth={1.5} />
        </div>
      </div>
      <p className='text-base font-semibold'>Không tìm thấy kết quả</p>
      <p className='text-muted-foreground mt-2 text-sm'>Không tìm thấy giao dịch nào phù hợp {when}.</p>
      {wider && (
        <p className='text-muted-foreground text-sm'>
          Nhấn{' '}
          <button type='button' className='text-sky-600 hover:underline dark:text-sky-400' onClick={() => onWiden(wider)}>
            vào đây
          </button>{' '}
          để tiếp tục tìm kiếm.
        </p>
      )}
    </div>
  )
}
