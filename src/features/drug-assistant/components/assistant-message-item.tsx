import { AlertCircle, Loader2, ThumbsDown, ThumbsUp } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { AssistantRating } from '../api/assistant-contract'
import { useAssistantFeedback } from '../api/use-assistant-info'
import { useAssistantChatStore, type AssistantMessage } from '../lib/assistant-chat-store'
import { AssistantAnswerMarkdown } from './assistant-answer-markdown'
import { AssistantSourceList } from './assistant-source-list'

/** 👍/👎 — chỉ hiện khi pipeline báo hỗ trợ feedback và câu trả lời có `answerId` (baseline không có). */
function FeedbackButtons({ message }: { message: AssistantMessage }) {
  const feedback = useAssistantFeedback()
  const patch = useAssistantChatStore((s) => s.patch)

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
        return (
          <Button
            key={rating}
            type='button'
            variant='ghost'
            size='icon'
            className={cn('size-6', message.rating === rating && 'text-primary')}
            disabled={!!message.rating || feedback.isPending}
            onClick={() => rate(rating)}
            aria-label={rating === 'up' ? 'Câu trả lời hữu ích' : 'Câu trả lời chưa tốt'}
          >
            <Icon className='size-3.5' />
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
}: {
  message: AssistantMessage
  feedbackEnabled: boolean
  /** Có khi câu trả lời lỗi: gửi lại câu hỏi trước đó. */
  onRetry?: () => void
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
  return (
    <div className='max-w-[95%]'>
      {message.content && <AssistantAnswerMarkdown text={message.content} sources={message.sources ?? []} />}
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
      {!streaming && <AssistantSourceList sources={message.sources ?? []} />}
      {feedbackEnabled && message.status === 'done' && message.answerId && <FeedbackButtons message={message} />}
    </div>
  )
}
