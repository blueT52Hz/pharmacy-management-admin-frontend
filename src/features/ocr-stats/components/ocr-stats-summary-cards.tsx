import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import type { OcrStats } from '../api/ocr-stats-api'
import { formatCount, formatTokens, formatUsd } from '../lib/format-ocr-stats'

/** Thẻ chi phí chính tách Vision và LLM; các thẻ nhỏ đếm lượt, ảnh và token. */
export function OcrStatsSummaryCards({ totals }: { totals: OcrStats['totals'] }) {
  const caveats = [
    totals.unpricedCalls > 0 && `${totals.unpricedCalls} lời gọi LLM không rõ giá.`,
  ].filter((text): text is string => Boolean(text))

  return (
    <div className='grid grid-flow-dense gap-3 sm:grid-cols-2 lg:grid-cols-4'>
      <Card className='py-5 sm:col-span-2 lg:row-span-2'>
        <CardContent className='flex h-full flex-col justify-between gap-5 px-5'>
          <div>
            <div className='text-muted-foreground text-sm'>Chi phí</div>
            <div className='mt-1 text-4xl font-bold tracking-tight tabular-nums lg:text-5xl'>
              {formatUsd(totals.costUsd)}
            </div>
            <dl className='mt-3 space-y-1 text-sm'>
              <div className='flex justify-between gap-4'>
                <dt className='text-muted-foreground'>Vision</dt>
                <dd className='tabular-nums'>{formatUsd(totals.estimatedCostUsd)}</dd>
              </div>
              <div className='flex justify-between gap-4'>
                <dt className='text-muted-foreground'>LLM</dt>
                <dd className='tabular-nums'>{formatUsd(totals.actualCostUsd)}</dd>
              </div>
            </dl>
          </div>
          {caveats.length > 0 && (
            <div className='text-muted-foreground flex gap-2 border-t pt-3 text-xs leading-relaxed'>
              <Info className='mt-0.5 size-3.5 shrink-0' aria-hidden />
              <ul className='space-y-1 text-pretty'>
                {caveats.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <StatCard label='Lượt OCR'>{formatCount(totals.ocrRuns)}</StatCard>
      <StatCard label='Request Vision đã dùng'>{formatCount(totals.visionImages)}</StatCard>
      <StatCard label='Lời gọi LLM' className='sm:col-span-2'>
        <span className='flex items-baseline gap-2'>
          {formatCount(totals.llmCalls)}
          <span className='text-muted-foreground text-sm font-normal'>
            {formatTokens(totals.inputTokens)} / {formatTokens(totals.outputTokens)} token
          </span>
        </span>
      </StatCard>
    </div>
  )
}

function StatCard({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <Card className={cn('py-4', className)}>
      <CardContent className='px-4'>
        <div className='text-muted-foreground text-sm'>{label}</div>
        <div className='mt-1 text-2xl font-bold tabular-nums'>{children}</div>
      </CardContent>
    </Card>
  )
}
