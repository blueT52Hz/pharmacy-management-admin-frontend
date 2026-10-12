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
    <div role='tablist' className='flex gap-1 border-b'>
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
          {COUNT_TAB_LABELS[t]} ({counts[t]})
        </button>
      ))}
    </div>
  )
}
