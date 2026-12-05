import { ChevronDown } from 'lucide-react'
import { formatVnDateTime } from '@/lib/vn-time'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { AssistantAnswerMarkdown } from '@/features/drug-assistant/components/assistant-answer-markdown'
import { AssistantSourceList } from '@/features/drug-assistant/components/assistant-source-list'
import { ReportQueryGate } from '@/features/reports/components/report-query-gate'
import { useDislikedAnswers, type ChatbotStatsParams, type DislikedAnswers } from '../api/chatbot-stats-api'

function DislikedItem({ item }: { item: DislikedAnswers['items'][number] }) {
  return (
    <li className='rounded-md border'>
      <Collapsible>
        <CollapsibleTrigger className='group flex w-full items-start gap-3 p-3 text-start text-sm'>
          <span className='min-w-0 flex-1'>
            <span className='text-muted-foreground block text-xs'>
              {formatVnDateTime(item.askedAt)} · {item.fullName}
            </span>
            <span className='block break-words'>{item.question}</span>
          </span>
          <ChevronDown className='mt-1 size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180' />
        </CollapsibleTrigger>
        <CollapsibleContent className='border-t p-3 text-sm'>
          {item.answer ? (
            <AssistantAnswerMarkdown text={item.answer} sources={item.sources} />
          ) : (
            <p className='text-muted-foreground'>Không có nội dung</p>
          )}
          <AssistantSourceList sources={item.sources} />
        </CollapsibleContent>
      </Collapsible>
    </li>
  )
}

export function ChatbotStatsDislikedList({
  params,
  page,
  onPageChange,
}: {
  params: ChatbotStatsParams
  page: number
  onPageChange: (page: number) => void
}) {
  const { data, isLoading, error, refetch } = useDislikedAnswers({ ...params, page })
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  return (
    <Card>
      <CardHeader>
        <CardTitle>Câu bị 👎</CardTitle>
        <CardDescription>Bấm vào câu hỏi để xem câu trả lời và nguồn của lượt đó</CardDescription>
      </CardHeader>
      <CardContent className='space-y-3'>
        <ReportQueryGate isLoading={isLoading} error={error}>
          {!data || data.total === 0 ? (
            <p className='text-muted-foreground py-6 text-center text-sm'>Không có dữ liệu trong khoảng này</p>
          ) : (
            <>
              <ul className='space-y-2'>
                {data.items.map((item) => (
                  <DislikedItem key={item.messageId} item={item} />
                ))}
              </ul>
              {(pages > 1 || page > 1) && (
                <div className='flex items-center justify-end gap-2 text-sm'>
                  <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
                    Trước
                  </Button>
                  <span className='tabular-nums'>
                    Trang {page} / {pages}
                  </span>
                  <Button variant='outline' size='sm' disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
                    Sau
                  </Button>
                </div>
              )}
            </>
          )}
        </ReportQueryGate>
        {!!error && (
          <Button variant='outline' size='sm' onClick={() => void refetch()}>
            Thử lại
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
