import {
  CircleCheck,
  CircleMinus,
  CircleQuestionMark,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { AnalysisCheck, AnalysisCheckStatus } from '@/api/contract'
import { cn } from '@/lib/utils'

const STATUS: Record<
  AnalysisCheckStatus,
  { icon: LucideIcon; className: string; label: string }
> = {
  passed: {
    icon: CircleCheck,
    className: 'text-emerald-600 dark:text-emerald-400',
    label: 'Đạt',
  },
  flagged: {
    icon: TriangleAlert,
    className: 'text-amber-600 dark:text-amber-400',
    label: 'Có cảnh báo',
  },
  skipped: {
    icon: CircleMinus,
    className: 'text-muted-foreground',
    label: 'Bỏ qua',
  },
  unsupported: {
    icon: CircleQuestionMark,
    className: 'text-amber-600 dark:text-amber-400',
    label: 'Chưa kiểm tra được',
  },
}

/**
 * Phạm vi đã kiểm tra. Mỗi dòng có icon + nhãn trạng thái bằng chữ (không chỉ
 * màu). Dòng "chưa kiểm tra được" là thứ ngăn kết luận "an toàn" bị hiểu quá đà.
 */
export function AnalysisChecksList({ checks }: { checks: AnalysisCheck[] }) {
  return (
    <section className='space-y-2'>
      <h3 className='text-sm font-semibold'>Phạm vi đã kiểm tra</h3>
      <ul className='divide-y rounded-lg border'>
        {checks.map((c) => {
          const s = STATUS[c.status]
          const Icon = s.icon
          return (
            <li key={c.key} className='flex items-start gap-3 px-4 py-2.5 text-sm'>
              <Icon className={cn('mt-0.5 size-4 shrink-0', s.className)} aria-hidden />
              <div className='min-w-0 flex-1 sm:flex sm:gap-4'>
                <p className='font-medium sm:w-44 sm:shrink-0'>{c.label}</p>
                <p className='text-muted-foreground'>{c.detail}</p>
              </div>
              <span className={cn('shrink-0 text-xs', s.className)}>{s.label}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
