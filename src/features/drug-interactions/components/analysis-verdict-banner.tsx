import {
  CircleCheck,
  CircleMinus,
  ShieldAlert,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import {
  ANALYSIS_VERDICT_LABELS,
  INTERACTION_SEVERITY_LABELS,
  type AnalysisVerdict,
  type DrugAnalysisResponse,
  type InteractionSeverity,
} from '@/api/contract'
import { cn } from '@/lib/utils'

export const VERDICT_STYLES: Record<
  AnalysisVerdict,
  { icon: LucideIcon; box: string; text: string }
> = {
  avoid: {
    icon: ShieldAlert,
    box: 'border-destructive/50 bg-destructive/5',
    text: 'text-destructive',
  },
  caution: {
    icon: TriangleAlert,
    box: 'border-amber-500/50 bg-amber-500/5',
    text: 'text-amber-700 dark:text-amber-400',
  },
  ok: {
    icon: CircleCheck,
    box: 'border-emerald-500/50 bg-emerald-500/5',
    text: 'text-emerald-700 dark:text-emerald-400',
  },
}

const ORDER: InteractionSeverity[] = ['major', 'moderate', 'minor']

/** "1 nghiêm trọng, 2 trung bình" — bỏ mức không có cảnh báo. */
function severityLine(result: DrugAnalysisResponse): string {
  return ORDER.map((s) => [s, result.warnings.filter((w) => w.severity === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${n} ${INTERACTION_SEVERITY_LABELS[s].toLowerCase()}`)
    .join(', ')
}

/** Kết luận chung đặt trên cùng — câu trả lời dược sĩ cần trước tiên. */
export function AnalysisVerdictBanner({ result }: { result: DrugAnalysisResponse }) {
  // Một thuốc, không mô tả bệnh nhân → mọi mục đều "bỏ qua". Khi đó màu xanh
  // "chưa phát hiện vấn đề" sẽ bị đọc thành "an toàn" dù chưa kiểm gì cả.
  if (result.checks.every((c) => c.status === 'skipped')) {
    return (
      <div className='flex gap-3 rounded-lg border border-dashed p-4'>
        <CircleMinus className='text-muted-foreground mt-0.5 size-5 shrink-0' aria-hidden />
        <div className='space-y-1 text-sm'>
          <p className='text-base font-semibold'>Chưa đủ thông tin để đánh giá</p>
          <p className='text-muted-foreground'>
            Thêm thuốc thứ hai để kiểm tra tương tác, hoặc mô tả bệnh nhân để
            kiểm tra chống chỉ định và dị ứng.
          </p>
        </div>
      </div>
    )
  }

  const style = VERDICT_STYLES[result.verdict]
  const Icon = style.icon
  // "Chưa phát hiện vấn đề" chỉ đúng trong phạm vi đã kiểm, nên luôn nói rõ phần chưa kiểm.
  const gaps =
    result.checks.filter((c) => c.status === 'unsupported').length +
    (result.patient?.unrecognized.length ?? 0)

  return (
    <div className={cn('flex gap-3 rounded-lg border p-4', style.box)}>
      <Icon className={cn('mt-0.5 size-5 shrink-0', style.text)} aria-hidden />
      <div className='space-y-1 text-sm'>
        <p className={cn('text-base font-semibold', style.text)}>
          {ANALYSIS_VERDICT_LABELS[result.verdict]}
        </p>
        <p className='text-muted-foreground'>
          {result.warnings.length > 0
            ? `${result.warnings.length} cảnh báo: ${severityLine(result)}.`
            : 'Không có cảnh báo trong phạm vi đã kiểm tra.'}
          {gaps > 0 && ` Có ${gaps} yếu tố chưa kiểm tra được, xem bên dưới.`}
        </p>
      </div>
    </div>
  )
}
