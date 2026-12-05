import { KpiCard } from '@/components/kpi-card'
import type { ChatbotStats } from '../api/chatbot-stats-api'
import { formatRate, formatTokens, formatUsd } from '../lib/format-chatbot-stats'

export function ChatbotStatsSummaryCards({ totals }: { totals: ChatbotStats['totals'] }) {
  const rated = totals.ratingUp + totals.ratingDown
  return (
    <div className='space-y-2'>
      <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-5'>
        <KpiCard label='Chi phí' value={formatUsd(totals.costUsd)} />
        <KpiCard label='Token vào' value={formatTokens(totals.inputTokens)} />
        <KpiCard label='Token ra' value={formatTokens(totals.outputTokens)} />
        <KpiCard label='Cuộc / Câu hỏi' value={`${totals.conversations} / ${totals.questions}`} />
        <KpiCard
          label='Đánh giá'
          value={`👍 ${totals.ratingUp} · 👎 ${totals.ratingDown}`}
          note={`Hài lòng ${formatRate(totals.ratingUp, rated)} · Được đánh giá ${formatRate(rated, totals.doneAnswers)}`}
        />
      </div>
      <ul className='text-muted-foreground space-y-0.5 text-xs'>
        {totals.answersWithoutUsage > 0 && (
          <li>
            {totals.answersWithoutUsage} câu không có số liệu token (Dừng, lỗi, trước khi bật ghi nhận hoặc không tìm
            thấy dữ liệu)
          </li>
        )}
        {totals.unpricedCalls > 0 && <li>{totals.unpricedCalls} lời gọi không rõ giá</li>}
        <li>Chi phí có thể thấp hơn hóa đơn OpenRouter vì câu bị Dừng hoặc lỗi giữa chừng không nhận được số liệu.</li>
      </ul>
    </div>
  )
}
