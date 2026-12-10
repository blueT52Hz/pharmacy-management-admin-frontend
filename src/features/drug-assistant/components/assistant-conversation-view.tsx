import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Bot, History, MessageSquarePlus } from 'lucide-react'
import type { NluFilters } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SCROLL_BODY } from '@/components/ui/scroll-layout'
import type { AssistantMention } from '../api/assistant-contract'
import { CAPABILITY_ANSWER, SAMPLE_DOSE_ANSWER } from '../api/assistant-mock-answers'
import { createMockAssistantStream, RECOMMEND_QUESTION } from '../api/assistant-mock-stream'
import { streamAssistantChat } from '../api/assistant-stream-client'
import { useAssistantInfo } from '../api/use-assistant-info'
import { useAssistantChatStore } from '../lib/assistant-chat-store'
import { useAssistantMockPreferenceStore } from '../lib/assistant-mock-preference-store'
import { useChatHistoryStore } from '../lib/chat-history-store'
import { useAssistantChat } from '../lib/use-assistant-chat'
import { useServerConversation } from '../lib/use-server-conversation'
import { AssistantComposer } from './assistant-composer'
import { AssistantMessageItem } from './assistant-message-item'
import type { RenderSuggestedDrugs } from './assistant-suggested-drugs-result'
import { AssistantSuggestions } from './assistant-suggestions'

/** Cách đáy bao nhiêu px thì vẫn coi là "đang ở cuối" và tự cuộn theo chữ mới. */
const STICK_TO_BOTTOM_PX = 80

const MOCK_SUGGESTIONS = [
  CAPABILITY_ANSWER.question,
  SAMPLE_DOSE_ANSWER.question,
  RECOMMEND_QUESTION,
  'thuốc giảm đau dạng viên còn hàng dưới 50 nghìn',
  'thuốc ho dạng siro còn hàng',
]

export type RenderDrugResults = (
  filters: NluFilters,
  onChange: (next: NluFilters) => void,
  recommended?: boolean
) => ReactNode

/** Màn hội thoại: thanh tiêu đề, tin nhắn (hoặc màn trống canh giữa) và khung nhập. */
export function AssistantConversationView({
  renderDrugResults,
  renderSuggestedDrugs,
}: {
  renderDrugResults: RenderDrugResults
  renderSuggestedDrugs: RenderSuggestedDrugs
}) {
  const { data: categories } = useDrugCategories()
  const mockAnswers = useAssistantMockPreferenceStore((s) => s.mockAnswers)
  const info = useAssistantInfo(!mockAnswers)
  const stream = useMemo(
    () => (mockAnswers ? createMockAssistantStream(categories ?? []) : streamAssistantChat),
    [mockAnswers, categories]
  )
  const suggestions = mockAnswers ? MOCK_SUGGESTIONS : (info.data?.suggestions ?? [])
  const { conversation, messages, busy, ask, stop } = useAssistantChat(stream, { persist: !mockAnswers })
  const loaded = useServerConversation(!mockAnswers)
  const open = useAssistantChatStore((s) => s.open)
  const showHistory = useAssistantChatStore((s) => s.showHistory)
  const patch = useChatHistoryStore((s) => s.patch)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)

  useEffect(() => {
    const el = scrollRef.current
    if (el && stickRef.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const onAsk = (q: string, mentions?: AssistantMention[]) => {
    stickRef.current = true
    void ask(q, mentions)
  }

  return (
    <div className='animate-in fade-in flex min-h-0 flex-1 flex-col duration-200'>
      <div className='flex items-center gap-2 border-b pb-2'>
        <div className='min-w-0 flex-1'>
          <div className='flex items-center gap-2'>
            <h2 className='min-w-0 truncate font-semibold tracking-tight' title={conversation?.title}>
              {conversation?.title ?? (loaded.missing ? 'Cuộc trò chuyện' : 'Cuộc trò chuyện mới')}
            </h2>
            {mockAnswers && (
              <Badge variant='secondary' className='shrink-0 text-[10px]'>
                Bản mẫu
              </Badge>
            )}
          </div>
          <p className='text-muted-foreground mt-0.5 text-xs'>
            Chỉ để tham khảo, dược sĩ chịu trách nhiệm tư vấn cuối cùng.
          </p>
        </div>
        <Button type='button' variant='ghost' size='icon' className='size-8 shrink-0' onClick={showHistory}
          title='Lịch sử trò chuyện' aria-label='Lịch sử trò chuyện'>
          <History className='size-4' />
        </Button>
        <Button type='button' variant='ghost' size='icon' className='size-8 shrink-0'
          disabled={!conversation && !loaded.missing}
          onClick={() => open(null)} title='Cuộc trò chuyện mới' aria-label='Cuộc trò chuyện mới'>
          <MessageSquarePlus className='size-4' />
        </Button>
      </div>

      <div
        ref={scrollRef}
        className={`${SCROLL_BODY} py-4 text-sm`}
        onScroll={(e) => {
          const el = e.currentTarget
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_TO_BOTTOM_PX
        }}
      >
        {loaded.missing ? (
          <div className='text-muted-foreground flex min-h-full flex-col items-center justify-center gap-3 text-center'>
            <p>{loaded.failed ? 'Không tải được cuộc trò chuyện' : 'Đang tải...'}</p>
            {loaded.failed && (
              <Button type='button' variant='outline' size='sm' onClick={loaded.retry}>
                Thử lại
              </Button>
            )}
          </div>
        ) : messages.length === 0 ? (
          <div className='flex min-h-full flex-col items-center justify-center gap-4 text-center'>
            <span className='bg-primary/10 text-primary grid size-14 place-items-center rounded-2xl'>
              <Bot className='size-7' />
            </span>
            <p className='text-muted-foreground max-w-72'>
              {mockAnswers
                ? 'Hỏi về thuốc hoặc mô tả loại thuốc bạn cần tìm.'
                : 'Hỏi về công dụng, liều dùng, chống chỉ định của thuốc.'}
            </p>
            <div className='w-full max-w-sm'>
              <AssistantSuggestions serverSuggestions={suggestions} onPick={onAsk} disabled={busy} />
            </div>
          </div>
        ) : (
          <div className='space-y-4'>
            {messages.map((m, i) => {
              // Trả lời lỗi: cho hỏi lại đúng câu hỏi ngay trước nó.
              const question = messages[i - 1]
              const retry =
                m.status === 'error' && question?.role === 'user' && !busy
                  ? () => void ask(question.content, question.mentions)
                  : undefined
              const drugResults = m.drugFilters
                ? renderDrugResults(m.drugFilters, (next) => patch(m.id, () => ({ drugFilters: next })), m.recommended)
                : undefined
              return (
                <AssistantMessageItem key={m.id} message={m} feedbackEnabled={!mockAnswers} onRetry={retry}
                  drugResults={drugResults} renderSuggestedDrugs={renderSuggestedDrugs} />
              )
            })}
          </div>
        )}
      </div>

      <div className='pt-2'>
        <AssistantComposer busy={busy} mode={mockAnswers ? 'mock' : 'real'} onAsk={onAsk} onStop={stop}
          disabled={loaded.missing} />
      </div>
    </div>
  )
}
