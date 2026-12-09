import type { ReactNode } from 'react'
import { CircleHelp, Info, ShieldAlert, TriangleAlert, type LucideIcon } from 'lucide-react'
import {
  INTERACTION_KIND_LABELS,
  INTERACTION_SEVERITY_LABELS,
  type InteractionSeverity,
  type InteractionWarning,
  type WarningSource,
} from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

/** Nhãn nguồn bắt buộc hiện: người dùng phải biết câu nào đáng tin tới mức nào. */
const SOURCE_LABELS: Record<WarningSource, string> = {
  knowledge_base: 'Theo CSDL tương tác',
  ai_interpretation: 'Diễn giải bởi AI - cần dược sĩ kiểm chứng',
}

const CARD_CLASS: Record<InteractionSeverity, string> = {
  major: 'border-destructive/50 bg-destructive/5',
  moderate: 'border-amber-500/50 bg-amber-500/5',
  minor: 'bg-muted/40',
  unknown: 'border-dashed bg-muted/20',
}

const BADGE_CLASS: Record<InteractionSeverity, string> = {
  major: 'border-destructive/50 text-destructive',
  moderate: 'border-amber-500/60 text-amber-700 dark:text-amber-400',
  minor: 'text-muted-foreground',
  unknown: 'text-muted-foreground',
}

const SEVERITY_ORDER: InteractionSeverity[] = ['major', 'moderate', 'minor', 'unknown']

/**
 * Mỗi mức có icon riêng để mức độ không chỉ được truyền tải bằng màu — người
 * mù màu và bản in đen trắng vẫn phân biệt được. Dùng chung với dải tóm tắt.
 */
export const SEVERITY_ICONS: Record<InteractionSeverity, LucideIcon> = {
  major: ShieldAlert,
  moderate: TriangleAlert,
  minor: Info,
  unknown: CircleHelp,
}

export function InteractionReviewItem({ warning }: { warning: InteractionWarning }) {
  const Icon = SEVERITY_ICONS[warning.severity]
  return (
    <article className='space-y-2.5 px-4 py-4 [overflow-wrap:anywhere] sm:px-5'>
      <div className='flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs'>
        <span className={cn('inline-flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1 font-semibold', BADGE_CLASS[warning.severity])}>
          <Icon aria-hidden strokeWidth={1.5} className='size-3.5' />
          {INTERACTION_SEVERITY_LABELS[warning.severity]}
        </span>
        <span className='text-muted-foreground'>{INTERACTION_KIND_LABELS[warning.kind]}</span>
      </div>
      <h3 className='text-lg leading-snug font-semibold tracking-tight'>{warning.drugNames.join(' + ')}</h3>
      <p className='text-sm leading-relaxed'>{warning.description}</p>
      <p className='border-s-2 border-foreground/25 ps-3 text-sm leading-relaxed'>
        <strong className='font-semibold'>Khuyến nghị: </strong>{warning.recommendation}
      </p>
      <p className='text-xs leading-relaxed text-muted-foreground'>Nguồn: {warning.reference} · {SOURCE_LABELS[warning.source]}</p>
    </article>
  )
}

export function InteractionWarningCard({
  warning: w,
  hideDrugNames = false,
}: {
  warning: InteractionWarning
  /** Bật khi thẻ đã nằm dưới dòng tên thuốc, tránh lặp tên. */
  hideDrugNames?: boolean
}) {
  const Icon = SEVERITY_ICONS[w.severity]
  return (
    <div className={cn('space-y-1.5 rounded-md border p-3 text-sm', CARD_CLASS[w.severity])}>
      <div className='flex flex-wrap items-center gap-1.5'>
        <Icon className={cn('size-4 shrink-0', BADGE_CLASS[w.severity])} aria-hidden />
        <Badge variant='outline'>{INTERACTION_KIND_LABELS[w.kind]}</Badge>
        <Badge variant='outline' className={BADGE_CLASS[w.severity]}>
          {INTERACTION_SEVERITY_LABELS[w.severity]}
        </Badge>
        {!hideDrugNames && <span className='font-medium'>{w.drugNames.join(' + ')}</span>}
      </div>
      <p>{w.description}</p>
      <p>
        <span className='font-medium'>Khuyến nghị: </span>
        {w.recommendation}
      </p>
      <p className='text-muted-foreground text-xs'>
        Nguồn: {w.reference} · <span className='font-medium'>{SOURCE_LABELS[w.source]}</span>
      </p>
    </div>
  )
}

type Props = {
  warnings: InteractionWarning[]
  /** Nội dung cuối khối `major` (câu chặn thanh toán, nút ghi đè...). */
  majorFooter?: ReactNode
  /** Tắt khi nơi dùng đã có dải đếm theo mức, tránh lặp thông tin. */
  showGroupHeadings?: boolean
}

/** Cảnh báo nhóm theo mức, nghiêm trọng trước. Dùng chung POS và trang tra cứu. */
export function InteractionWarningList({
  warnings,
  majorFooter,
  showGroupHeadings = true,
}: Props) {
  return (
    <div className='space-y-3'>
      {SEVERITY_ORDER.map((severity) => {
        const items = warnings.filter((w) => w.severity === severity)
        if (items.length === 0) return null
        return (
          <section key={severity} className='space-y-2'>
            {showGroupHeadings && (
              <h4 className='text-sm font-semibold'>
                {INTERACTION_SEVERITY_LABELS[severity]} ({items.length})
              </h4>
            )}
            {items.map((w) => (
              <InteractionWarningCard key={w.id} warning={w} />
            ))}
            {severity === 'major' && majorFooter}
          </section>
        )
      })}
    </div>
  )
}
