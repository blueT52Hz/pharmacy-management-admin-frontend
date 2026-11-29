import { cn } from '@/lib/utils'
import { COUNT_TAB_LABELS, type CountTab } from './count-editor-groups'

const TABS: CountTab[] = ['all', 'match', 'diff', 'uncounted']

/** Tab gạch chân như KiotViet: Tất cả (n) · Khớp (n) · Lệch (n) · Chưa kiểm (n). */
export function CountEditorTabs({ value, counts, onChange }: {
  value: CountTab
  counts: Record<CountTab, number>
  onChange: (tab: CountTab) => void
}) {
  return (
    <div role='tablist' data-tour='stock-count-editor-tabs' className='flex gap-1 border-b'>
      {TABS.map((t) => (
        <button
          key={t}
          type='button'
          role='tab'
          aria-selected={value === t}
          onClick={() => onChange(t)}
          className={cn(
            '-mb-px border-b-2 px-4 py-2 text-sm transition-colors',
            value === t
              ? 'border-primary text-foreground font-medium'
              : 'text-muted-foreground hover:text-foreground border-transparent'
          )}
        >
          {COUNT_TAB_LABELS[t]}
          {/* Số đếm thành nhãn nhỏ; Lệch đỏ / Chưa kiểm vàng khi > 0 — biết ngay còn việc gì. */}
          <span
            className={cn(
              'ms-1.5 inline-flex min-w-5 justify-center rounded-full px-1.5 text-xs font-medium tabular-nums',
              counts[t] > 0 && t === 'diff'
                ? 'bg-destructive/10 text-destructive'
                : counts[t] > 0 && t === 'uncounted'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                  : counts[t] > 0 && t === 'match'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'bg-muted text-muted-foreground'
            )}
          >
            {counts[t]}
          </span>
        </button>
      ))}
    </div>
  )
}
