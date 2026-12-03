import { useState } from 'react'
import { ArrowLeft, MessageSquarePlus, Search, Trash2 } from 'lucide-react'
import { normalizeVi } from '@/lib/text'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SCROLL_BODY } from '@/components/ui/scroll-layout'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useAssistantChatStore } from '../lib/assistant-chat-store'
import { useChatHistoryStore, type Conversation } from '../lib/chat-history-store'
import { formatConversationTime, groupByDay } from '../lib/group-conversations'

/** Màn lịch sử: tìm theo tiêu đề, bấm một dòng để mở và chat tiếp, xoá phải xác nhận trong hộp thoại. */
export function AssistantHistoryView() {
  const ownerId = useAuthStore((s) => String(s.auth.user?.id ?? ''))
  const conversations = useChatHistoryStore((s) => s.conversations)
  const remove = useChatHistoryStore((s) => s.remove)
  const activeId = useAssistantChatStore((s) => s.activeId)
  const open = useAssistantChatStore((s) => s.open)
  const discardActive = useAssistantChatStore((s) => s.discardActive)
  const [query, setQuery] = useState('')
  // Giữ `target` sau khi đóng để tên cuộc trò chuyện không biến mất giữa hiệu ứng đóng.
  const [target, setTarget] = useState<Conversation | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const mine = conversations.filter((c) => c.ownerId === ownerId)
  const needle = normalizeVi(query.trim())
  const groups = groupByDay(
    needle ? mine.filter((c) => normalizeVi(c.title).includes(needle)) : mine,
    new Date()
  )

  const confirmRemove = () => {
    if (!target) return
    if (target.id === activeId) discardActive()
    remove(target.id)
    setConfirmOpen(false)
  }

  return (
    <div className='animate-in fade-in slide-in-from-right-2 flex min-h-0 flex-1 flex-col gap-3 duration-200'>
      <div className='flex items-center gap-2 border-b pb-2'>
        <Button type='button' variant='ghost' size='icon' className='size-8' onClick={() => open(activeId)}
          title='Quay lại' aria-label='Quay lại hội thoại'>
          <ArrowLeft className='size-4' />
        </Button>
        <h2 className='font-semibold'>Lịch sử trò chuyện</h2>
        <Button type='button' variant='ghost' size='icon' className='ms-auto size-8' onClick={() => open(null)}
          title='Cuộc trò chuyện mới' aria-label='Cuộc trò chuyện mới'>
          <MessageSquarePlus className='size-4' />
        </Button>
      </div>

      <div className='relative'>
        <Search className='text-muted-foreground absolute start-3 top-1/2 size-4 -translate-y-1/2' />
        <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} className='ps-9'
          placeholder='Tìm trong lịch sử' aria-label='Tìm trong lịch sử' />
      </div>

      <div className={`${SCROLL_BODY} space-y-4 text-sm`}>
        {groups.length === 0 && (
          <p className='text-muted-foreground py-8 text-center'>
            {mine.length === 0 ? 'Chưa có cuộc trò chuyện nào' : 'Không tìm thấy cuộc trò chuyện nào'}
          </p>
        )}
        {groups.map((group) => (
          <section key={group.label}>
            <h3 className='text-muted-foreground px-2 pb-1 text-xs font-medium'>{group.label}</h3>
            <ul>
              {group.items.map((c) => (
                <li key={c.id}
                  className={cn(
                    'group flex items-center gap-1 rounded-lg pe-1 transition-colors',
                    c.id === activeId ? 'bg-primary/10' : 'hover:bg-accent'
                  )}>
                  <button type='button' onClick={() => open(c.id)} aria-current={c.id === activeId || undefined}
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
                    onClick={() => {
                      setTarget(c)
                      setConfirmOpen(true)
                    }}
                    title='Xóa cuộc trò chuyện' aria-label={`Xóa cuộc trò chuyện ${c.title}`}>
                    <Trash2 className='size-3.5' />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title='Xóa cuộc trò chuyện?'
        desc={`Cuộc trò chuyện "${target?.title ?? ''}" sẽ bị xóa và không khôi phục được.`}
        cancelBtnText='Hủy'
        confirmText='Xóa'
        destructive
        handleConfirm={confirmRemove}
      />
    </div>
  )
}
