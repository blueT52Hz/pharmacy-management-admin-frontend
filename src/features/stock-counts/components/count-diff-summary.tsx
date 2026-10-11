import { cn } from '@/lib/utils'
import { diffClass, type CountSummary } from './stock-count-stats'

/** Tóm tắt lệch: số dòng lệch, tổng thừa (xanh), tổng thiếu (đỏ). */
export function CountDiffSummary({ summary }: { summary: CountSummary }) {
  const cell = 'rounded-md border p-3 text-sm'
  return (
    <div className='grid gap-3 sm:grid-cols-3'>
      <div className={cell}>
        <div className='text-muted-foreground'>Số dòng lệch</div>
        <div className={cn('text-lg font-semibold', summary.diffLines > 0 && 'text-destructive')}>
          {summary.diffLines}/{summary.total}
        </div>
      </div>
      <div className={cell}>
        <div className='text-muted-foreground'>Tổng lệch dương (thừa)</div>
        <div className={cn('text-lg', diffClass(summary.positive))}>
          {summary.positive > 0 ? '+' : ''}
          {summary.positive.toLocaleString('vi-VN')}
        </div>
      </div>
      <div className={cell}>
        <div className='text-muted-foreground'>Tổng lệch âm (thiếu)</div>
        <div className={cn('text-lg', diffClass(summary.negative))}>
          {summary.negative.toLocaleString('vi-VN')}
        </div>
      </div>
    </div>
  )
}
