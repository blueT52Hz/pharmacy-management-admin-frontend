import type { ReactNode } from 'react'
import { Info, ThumbsDown, ThumbsUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import type { ChatbotStats } from '../api/chatbot-stats-api'
import { formatTokens, formatUsd } from '../lib/format-chatbot-stats'

/**
 * Lưới 4x2 kín ô: chi phí là thẻ chính (2x2) và chứa luôn các chú thích về độ đầy đủ của số liệu,
 * bốn số còn lại là thẻ nhỏ chỉ có nhãn và số.
 */
export function ChatbotStatsSummaryCards({ totals }: { totals: ChatbotStats['totals'] }) {
  const caveats = [
    totals.unpricedCalls > 0 && `${totals.unpricedCalls} lời gọi không rõ giá.`,
    'Chi phí có thể thấp hơn thực tế vì không tính được câu bị Dừng hoặc lỗi giữa chừng.',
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
          </div>
          <div className='text-muted-foreground flex gap-2 border-t pt-3 text-xs leading-relaxed'>
            <Info className='mt-0.5 size-3.5 shrink-0' aria-hidden />
            <ul className='space-y-1 text-pretty'>
              {caveats.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      <StatCard label='Token vào'>{formatTokens(totals.inputTokens)}</StatCard>
      <StatCard label='Token ra'>{formatTokens(totals.outputTokens)}</StatCard>
      <StatCard label='Cuộc trò chuyện'>{totals.conversations}</StatCard>
      <StatCard label='Đánh giá'>
        <span className='flex items-center gap-4'>
          <RatingCount icon={ThumbsUp} label='Hữu ích' count={totals.ratingUp} />
          <RatingCount icon={ThumbsDown} label='Không hữu ích' count={totals.ratingDown} />
        </span>
      </StatCard>
    </div>
  )
}

function StatCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card className='py-4'>
      <CardContent className='px-4'>
        <div className='text-muted-foreground text-sm'>{label}</div>
        <div className='mt-1 text-2xl font-bold tabular-nums'>{children}</div>
      </CardContent>
    </Card>
  )
}

function RatingCount({ icon: Icon, label, count }: { icon: typeof ThumbsUp; label: string; count: number }) {
  return (
    <span className={cn('flex items-center gap-1.5', count === 0 && 'text-muted-foreground')}>
      <Icon className='size-5' aria-hidden />
      <span className='sr-only'>{label}:</span>
      {count}
    </span>
  )
}
