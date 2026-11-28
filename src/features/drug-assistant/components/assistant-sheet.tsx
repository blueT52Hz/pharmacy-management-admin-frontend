import { useEffect, useRef } from 'react'
import { Bot, MessageSquarePlus } from 'lucide-react'
import { getApiError } from '@/lib/get-api-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useAssistantInfo } from '../api/use-assistant-info'
import { useAssistantChat } from '../lib/use-assistant-chat'
import { AssistantComposer } from './assistant-composer'
import { AssistantMessageItem } from './assistant-message-item'
import { AssistantSuggestions } from './assistant-suggestions'
import { SCROLL_BODY, SCROLL_SHEET_CONTENT } from '@/components/ui/scroll-layout'

/** Cách đáy bao nhiêu px thì vẫn coi là "đang ở cuối" và tự cuộn theo chữ mới. */
const STICK_TO_BOTTOM_PX = 80

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Khung chat trợ lý thuốc trượt từ phải. Hội thoại nằm ở store nên đóng/mở lại không mất,
 * stream đang chạy vẫn tiếp tục khi đóng khung.
 */
export function AssistantSheet({ open, onOpenChange }: Props) {
  const info = useAssistantInfo(open)
  const { messages, busy, ask, stop, clear } = useAssistantChat()
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)

  useEffect(() => {
    const el = scrollRef.current
    if (el && stickRef.current) el.scrollTop = el.scrollHeight
  }, [messages, open])

  const infoError = info.error ? (getApiError(info.error)?.message ?? 'Không kết nối được trợ lý.') : null
  const feedbackEnabled = info.data?.features.feedback === true
  const suggestions = info.data?.suggestions ?? []
  const onAsk = (q: string) => {
    stickRef.current = true
    void ask(q)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className={`${SCROLL_SHEET_CONTENT} w-full gap-0 p-0 sm:max-w-[460px]`}>
        <SheetHeader className='border-b pe-12'>
          <div className='flex items-center gap-2'>
            <Bot className='text-primary size-5' />
            <SheetTitle>Trợ lý thuốc</SheetTitle>
            {info.data && (
              <Badge variant='secondary' className='text-[10px]' title='Pipeline RAG đang chạy'>
                {info.data.pipeline}
              </Badge>
            )}
            <Button
              type='button'
              variant='ghost'
              size='sm'
              className='ms-auto h-7 gap-1 px-2 text-xs'
              disabled={!messages.length}
              onClick={clear}
              title='Xoá hội thoại, bắt đầu cuộc mới'
            >
              <MessageSquarePlus className='size-3.5' />
              Cuộc mới
            </Button>
          </div>
          <SheetDescription className='text-xs'>
            Tra cứu từ nhãn thuốc — chỉ để tham khảo, dược sĩ chịu trách nhiệm tư vấn cuối cùng.
          </SheetDescription>
        </SheetHeader>

        <div
          ref={scrollRef}
          className={`${SCROLL_BODY} space-y-4 p-4 text-sm`}
          onScroll={(e) => {
            const el = e.currentTarget
            stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_TO_BOTTOM_PX
          }}
        >
          {infoError && (
            <p className='bg-destructive/10 text-destructive rounded-md px-3 py-2 text-xs'>{infoError}</p>
          )}
          {messages.length === 0 ? (
            <div className='space-y-3'>
              <p className='text-muted-foreground text-xs'>Thử hỏi:</p>
              <AssistantSuggestions serverSuggestions={suggestions} onPick={onAsk} disabled={busy} />
            </div>
          ) : (
            messages.map((m, i) => {
              // Trả lời lỗi (trợ lý quá lâu / bận — BE L3, D6): cho hỏi lại đúng câu hỏi ngay trước nó.
              const question = messages[i - 1]
              const retry =
                m.status === 'error' && question?.role === 'user' && !busy ? () => void ask(question.content) : undefined
              return <AssistantMessageItem key={m.id} message={m} feedbackEnabled={feedbackEnabled} onRetry={retry} />
            })
          )}
        </div>

        <div className='space-y-2 border-t p-3'>
          {messages.length > 0 && (
            <AssistantSuggestions serverSuggestions={[]} onPick={onAsk} disabled={busy} compact />
          )}
          <AssistantComposer busy={busy} onAsk={onAsk} onStop={stop} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
