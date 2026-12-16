import type { ReactNode } from 'react'
import { AlertCircle, Bot, Info, Loader2, ThumbsDown, ThumbsUp } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { AssistantRating } from '../api/assistant-contract'
import { KNOWLEDGE_REPLY } from '../api/assistant-mock-stream'
import { useAssistantFeedback } from '../api/use-assistant-info'
import { useChatHistoryStore, type AssistantMessage } from '../lib/chat-history-store'
import { AssistantAnswerMarkdown } from './assistant-answer-markdown'
import { AssistantDebugTrace } from './assistant-debug-trace'
import { AssistantSourceList } from './assistant-source-list'
import type { RenderSuggestedDrugs } from './assistant-suggested-drugs-result'
import { AssistantToolResults } from './assistant-tool-results'

/** 👍/👎 - chỉ ở chế độ thật, dưới câu trả lời đã lưu xong (có `answerId` = id dòng trong lịch sử). */
function FeedbackButtons({ message }: { message: AssistantMessage }) {
  const feedback = useAssistantFeedback()
  const patch = useChatHistoryStore((s) => s.patch)

  const rate = (rating: AssistantRating) => {
    if (!message.answerId || message.rating) return
    feedback.mutate(
      { answerId: message.answerId, rating },
      {
        onSuccess: () => patch(message.id, () => ({ rating })),
        onError: () => toast.error('Không gửi được đánh giá'),
      }
    )
  }

  return (
    <div className='mt-1 flex gap-0.5'>
      {(['up', 'down'] as const).map((rating) => {
        const Icon = rating === 'up' ? ThumbsUp : ThumbsDown
        const selected = message.rating === rating
        return (
          <Button
            key={rating}
            type='button'
            variant='ghost'
            size='icon'
            // Đã đánh giá thì cả hai nút bị khoá: giữ nút được chọn rõ nét, chỉ nút còn lại mờ đi.
            className={cn('size-6', selected && 'text-primary disabled:opacity-100')}
            aria-pressed={selected}
            disabled={!!message.rating || feedback.isPending}
            onClick={() => rate(rating)}
            aria-label={rating === 'up' ? 'Câu trả lời hữu ích' : 'Câu trả lời chưa tốt'}
          >
            <Icon className={cn('size-3.5', selected && 'fill-current')} />
          </Button>
        )
      })}
    </div>
  )
}

export function AssistantMessageItem({
  message,
  feedbackEnabled,
  onRetry,
  drugResults,
  renderSuggestedDrugs,
}: {
  message: AssistantMessage
  feedbackEnabled: boolean
  /** Có khi câu trả lời lỗi: gửi lại câu hỏi trước đó. */
  onRetry?: () => void
  /** Thẻ thuốc của câu trả lời tìm thuốc. */
  drugResults?: ReactNode
  renderSuggestedDrugs: RenderSuggestedDrugs
}) {
  if (message.role === 'user') {
    return (
      <div className='flex justify-end'>
        <p className='bg-primary text-primary-foreground max-w-[85%] rounded-2xl rounded-br-sm px-3 py-2 whitespace-pre-wrap'>
          {message.content}
        </p>
      </div>
    )
  }

  const streaming = message.status === 'streaming'
  const answer = message.content && <AssistantAnswerMarkdown text={message.content} sources={message.sources ?? []} />
  return (
    <div className='flex items-start gap-2.5'>
      <span aria-hidden className='bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-full'>
        <Bot className='size-5' />
      </span>
      <div className='min-w-0 flex-1 pt-2'>
      <AssistantDebugTrace entries={message.debugTrace ?? []} />
      {/* Câu tìm thuốc: danh sách tự nói số kết quả theo bộ lọc hiện tại, không hiện câu diễn giải lúc hỏi. */}
      {drugResults && !message.recommended ? (
        !streaming && drugResults
      ) : message.recommended || message.content === KNOWLEDGE_REPLY ? (
        <div className='space-y-3'>
          {message.content && (
            // Kèm danh sách thuốc thì ghi chú chỉ là chữ nhỏ, để danh sách là phần chính.
            <div className={cn('flex gap-2',
              drugResults ? 'text-muted-foreground text-xs [&_p]:text-xs' : 'bg-muted/60 rounded-lg border p-3')}>
              <Info className={cn('text-primary mt-0.5 shrink-0', drugResults ? 'size-3.5' : 'size-4')} />
              {answer}
            </div>
          )}
          {!streaming && drugResults}
        </div>
      ) : (
        answer
      )}
      {streaming && message.statusLabel && (
        <p className='text-muted-foreground flex items-center gap-1.5 text-xs'>
          <Loader2 className='size-3.5 animate-spin' />
          {message.statusLabel}
        </p>
      )}
      {message.status === 'stopped' && <p className='text-muted-foreground mt-1 text-xs italic'>Đã dừng.</p>}
      {message.status === 'error' && (
        <p className='text-destructive mt-1 flex items-start gap-1.5 text-xs'>
          <AlertCircle className='mt-px size-3.5 shrink-0' />
          <span>
            {message.error}
            {onRetry && (
              <Button type='button' variant='link' size='sm' className='ms-1 h-auto p-0 text-xs' onClick={onRetry}>
                Hỏi lại
              </Button>
            )}
          </span>
        </p>
      )}
      <AssistantToolResults results={message.toolResults ?? []} renderSuggestedDrugs={renderSuggestedDrugs} />
      {!streaming && <AssistantSourceList sources={message.sources ?? []} />}
      {feedbackEnabled && message.status === 'done' && message.answerId && <FeedbackButtons message={message} />}
      </div>
    </div>
  )
}
