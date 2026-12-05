import { useState } from 'react'
import { ArrowLeft, MessageSquarePlus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { normalizeVi } from '@/lib/text'
import { useAuthStore } from '@/stores/auth-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SCROLL_BODY } from '@/components/ui/scroll-layout'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useConversationList, useDeleteConversation } from '../api/assistant-history-api'
import { useAssistantChatStore } from '../lib/assistant-chat-store'
import { useAssistantMockPreferenceStore } from '../lib/assistant-mock-preference-store'
import { useChatHistoryStore } from '../lib/chat-history-store'
import { AssistantHistoryList, type HistoryItem } from './assistant-history-list'

/**
 * Màn lịch sử: tìm theo tiêu đề, bấm một dòng để mở và chat tiếp, xoá phải xác nhận trong hộp thoại.
 * Chế độ thật lấy danh sách từ BE; chế độ mock lấy từ kho trong bộ nhớ.
 */
export function AssistantHistoryView() {
  const mockAnswers = useAssistantMockPreferenceStore((s) => s.mockAnswers)
  const ownerId = useAuthStore((s) => String(s.auth.user?.id ?? ''))
  const conversations = useChatHistoryStore((s) => s.conversations)
  const removeLocal = useChatHistoryStore((s) => s.remove)
  const list = useConversationList(!mockAnswers)
  const deleteConversation = useDeleteConversation()
  const activeId = useAssistantChatStore((s) => s.activeId)
  const open = useAssistantChatStore((s) => s.open)
  const discardActive = useAssistantChatStore((s) => s.discardActive)
  const [query, setQuery] = useState('')
  // Giữ `target` sau khi đóng để tên cuộc trò chuyện không biến mất giữa hiệu ứng đóng.
  const [target, setTarget] = useState<HistoryItem | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const mine: HistoryItem[] = mockAnswers
    ? conversations.filter((c) => c.ownerId === ownerId && c.source === 'mock')
    : (list.data ?? [])
  const needle = normalizeVi(query.trim())
  const shown = needle ? mine.filter((c) => normalizeVi(c.title).includes(needle)) : mine
  const loading = !mockAnswers && list.isPending
  const failed = !mockAnswers && list.isError && !list.data

  const emptyText = () => {
    if (loading) return 'Đang tải...'
    if (failed) return 'Không tải được lịch sử'
    return mine.length === 0 ? 'Chưa có cuộc trò chuyện nào' : 'Không tìm thấy cuộc trò chuyện nào'
  }

  const confirmRemove = async () => {
    if (!target) return
    const { id } = target
    setConfirmOpen(false)
    // Chế độ thật: xoá được ở BE rồi mới bỏ cuộc đang mở. `mutateAsync` vẫn chạy tiếp khi đã rời màn lịch sử.
    if (!mockAnswers) {
      try {
        await deleteConversation.mutateAsync(id)
      } catch {
        toast.error('Không xóa được cuộc trò chuyện')
        return
      }
    }
    if (useAssistantChatStore.getState().activeId === id) discardActive()
    removeLocal(id)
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
        {shown.length === 0 && (
          <div className='text-muted-foreground flex flex-col items-center gap-3 py-8 text-center'>
            <p>{emptyText()}</p>
            {failed && (
              <Button type='button' variant='outline' size='sm' onClick={() => void list.refetch()}>
                Thử lại
              </Button>
            )}
          </div>
        )}
        <AssistantHistoryList items={shown} activeId={activeId} onOpen={open}
          onDelete={(item) => {
            setTarget(item)
            setConfirmOpen(true)
          }} />
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title='Xóa cuộc trò chuyện?'
        desc={`Cuộc trò chuyện "${target?.title ?? ''}" sẽ bị xóa khỏi lịch sử của bạn.`}
        cancelBtnText='Hủy'
        confirmText='Xóa'
        destructive
        handleConfirm={() => void confirmRemove()}
      />
    </div>
  )
}
