import { Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { formatConversationTime, groupByDay } from '../lib/group-conversations'

export interface HistoryItem {
  id: string
  title: string
  updatedAt: number
}

/** Danh sách cuộc trò chuyện nhóm theo ngày: bấm một dòng để mở, nút thùng rác để xin xoá. */
export function AssistantHistoryList({
  items,
  activeId,
  onOpen,
  onDelete,
}: {
  items: HistoryItem[]
  activeId: string | null
  onOpen: (id: string) => void
  onDelete: (item: HistoryItem) => void
}) {
  return groupByDay(items, new Date()).map((group) => (
    <section key={group.label}>
      <h3 className='text-muted-foreground px-2 pb-1 text-xs font-medium'>{group.label}</h3>
      <ul>
        {group.items.map((c) => (
          <li key={c.id}
            className={cn(
              'group flex items-center gap-1 rounded-lg pe-1 transition-colors',
              c.id === activeId ? 'bg-primary/10' : 'hover:bg-accent'
            )}>
            <button type='button' onClick={() => onOpen(c.id)} aria-current={c.id === activeId || undefined}
              className='flex min-w-0 flex-1 items-center gap-3 px-2 py-2.5 text-start'>
              <span className={cn('min-w-0 flex-1 truncate', c.id === activeId && 'text-primary font-medium')}>
                {c.title}
              </span>
              <span className='text-muted-foreground shrink-0 text-xs tabular-nums'>
                {formatConversationTime(c.updatedAt, group.label)}
              </span>
            </button>
            <Button type='button' variant='ghost' size='icon'
              className='text-muted-foreground hover:text-destructive size-7 shrink-0'
              onClick={() => onDelete(c)} title='Xóa cuộc trò chuyện' aria-label={`Xóa cuộc trò chuyện ${c.title}`}>
              <Trash2 className='size-3.5' />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  ))
}
