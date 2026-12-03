import { CircleCheck, CircleHelp } from 'lucide-react'
import { INTERACTION_SEVERITY_LABELS, type InteractionSeverity } from '@/api/contract'
import { cn } from '@/lib/utils'
import { SEVERITY_ICONS } from '@/components/interaction-warning-list'
import type { DetailTab, LineInteractionSummary } from '../lib/line-interaction-summary'

const BADGE = 'inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs whitespace-nowrap'

const REAL_CLASS: Record<InteractionSeverity, string> = {
  major: 'bg-destructive border-destructive font-semibold text-white',
  moderate: 'border-amber-500 bg-amber-100 font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  minor: 'bg-muted font-medium',
  unknown: 'bg-muted font-medium',
}

const SEVERITY_ORDER: InteractionSeverity[] = ['major', 'moderate', 'minor', 'unknown']

type Props = {
  summary: LineInteractionSummary
  prescription?: boolean
  /** Ô ghi chú bên trái hàng nhãn. */
  note: React.ReactNode
  onOpen: (tab: DetailTab) => void
}

/** Hàng cuối mỗi thẻ hàng: ghi chú bên trái; thuốc kê đơn và cảnh báo (bấm để mở ngăn chi tiết) bên phải. */
export function InteractionLineBadges({ summary, prescription, note, onOpen }: Props) {
  const { real, risk, allApproved, diseaseCount, foodCount, uncheckedReason } = summary
  const hasNotes = diseaseCount + foodCount > 0

  const top = SEVERITY_ORDER.find((s) => real.some((w) => w.severity === s))
  const topCount = top === 'major' ? real.filter((w) => w.severity === 'major').length : real.length
  const TopIcon = top ? SEVERITY_ICONS[top] : null

  return (
    <div className='flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pb-2.5 max-md:px-3'>
      <div className='min-w-40 flex-1 ps-[4.75rem] max-md:ps-0'>{note}</div>
      <div className='ms-auto flex flex-wrap items-center justify-end gap-1.5'>
      {prescription && <span className={cn(BADGE, 'bg-secondary text-secondary-foreground font-medium')}>Kê đơn</span>}
      {uncheckedReason && (
        <button type='button' className={cn(BADGE, 'text-muted-foreground border-dashed')} onClick={() => onOpen('drug')}>
          <CircleHelp className='size-3.5' /> Chưa kiểm tra được
        </button>
      )}
      {top && TopIcon && (
        <button type='button' onClick={() => onOpen('drug')}
          className={cn(BADGE, allApproved ? 'border-emerald-600 font-semibold text-emerald-700 dark:text-emerald-400' : REAL_CLASS[top])}>
          {allApproved ? (
            <><CircleCheck className='size-3.5' /> Đã duyệt ({real.filter((w) => w.severity === 'major').length})</>
          ) : (
            <><TopIcon className='size-3.5' /> {INTERACTION_SEVERITY_LABELS[top]} ({topCount})</>
          )}
        </button>
      )}
      {risk.length > 0 && (
        <button type='button' className={cn(BADGE, 'border-destructive/40 text-destructive/70 border-dashed')} onClick={() => onOpen('drug')}>
          Nguy cơ ({risk.length})
        </button>
      )}
      {hasNotes && (
        <button type='button' className={cn(BADGE, 'bg-muted text-muted-foreground')}
          onClick={() => onOpen(diseaseCount > 0 ? 'disease' : 'food')}>
          Bệnh {diseaseCount} · Thức ăn {foodCount}
        </button>
      )}
      </div>
    </div>
  )
}
