import { useState } from 'react'
import { AlertTriangle, Loader2, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import {
  NOTE_MAX_LENGTH, useSaveInteractionNote, type CatalogKind, type CatalogNote,
} from '@/api/hooks/use-interaction-catalog'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { ClampText } from './clamp-text'

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

interface Props {
  kind: CatalogKind
  noteKey: string
  note: CatalogNote | null
  /** Có quyền `interaction-note:update`. */
  canEdit: boolean
  /** Tên dòng để đặt tiêu đề hộp thoại. */
  label: string
}

/**
 * Ô ghi chú: nội dung + người sửa + nhãn "nội dung gốc đã đổi" (khi dữ liệu nguồn đổi sau lúc lưu); người có quyền
 * thấy nút sửa. Lưu kèm phiên bản đang xem — có người vừa sửa thì BE trả 1807, danh sách tự tải lại.
 */
export function NoteCell({ kind, noteKey, note, canEdit, label }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <div className='flex min-w-44 items-start gap-1'>
      <div className='min-w-0 flex-1 space-y-1'>
        {note ? (
          <>
            <ClampText text={note.content} lines={3} />
            <p className='text-muted-foreground text-xs'>
              {note.updatedByName} · {formatDateTime(note.updatedAt)}
            </p>
            {note.stale && (
              <p className='flex items-start gap-1 text-xs text-amber-600 dark:text-amber-400'>
                <AlertTriangle className='mt-0.5 size-3 shrink-0' />
                Nội dung gốc đã thay đổi, hãy kiểm tra lại ghi chú
              </p>
            )}
          </>
        ) : (
          <span className='text-muted-foreground text-sm'>—</span>
        )}
      </div>
      {canEdit && (
        <Button variant='ghost' size='icon' className='size-7 shrink-0' aria-label={note ? 'Sửa ghi chú' : 'Thêm ghi chú'} onClick={() => setOpen(true)}>
          <Pencil className='size-3.5' />
        </Button>
      )}
      {open && <NoteDialog kind={kind} noteKey={noteKey} note={note} label={label} onClose={() => setOpen(false)} />}
    </div>
  )
}

function NoteDialog({ kind, noteKey, note, label, onClose }: Omit<Props, 'canEdit'> & { onClose: () => void }) {
  const [text, setText] = useState(note?.content ?? '')
  const save = useSaveInteractionNote()
  const expectedVersion = note?.version ?? 0

  const submit = async (content: string) => {
    try {
      await save.mutateAsync({ kind, refKey: noteKey, content, expectedVersion })
      toast.success(content.trim() === '' ? 'Đã xoá ghi chú' : 'Đã lưu ghi chú')
      onClose()
    } catch (error) {
      const apiError = getApiError(error)
      toast.error(apiError?.message ?? 'Không lưu được ghi chú')
      // Xung đột: danh sách đã tự tải lại bản mới, đóng hộp thoại để người dùng xem rồi sửa lại.
      if (apiError?.code === 'INTERACTION_NOTE_CONFLICT') onClose()
    }
  }

  const unchanged = text.trim() === (note?.content ?? '')
  return (
    <Dialog open onOpenChange={(v) => !v && !save.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ghi chú</DialogTitle>
          <DialogDescription className='line-clamp-2'>{label}</DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={NOTE_MAX_LENGTH}
          rows={6}
          autoFocus
          disabled={save.isPending}
          aria-label='Nội dung ghi chú'
          placeholder='Nhập ghi chú cho dòng này (dùng chung cho cả chuỗi)'
        />
        <p className='text-muted-foreground text-right text-xs'>{text.length}/{NOTE_MAX_LENGTH}</p>
        <DialogFooter className='gap-2 sm:justify-between'>
          {note ? (
            <Button variant='destructive' disabled={save.isPending} onClick={() => submit('')}>
              Xoá ghi chú
            </Button>
          ) : (
            <span />
          )}
          <div className='flex gap-2'>
            <Button variant='outline' disabled={save.isPending} onClick={onClose}>
              Huỷ
            </Button>
            <Button disabled={save.isPending || unchanged || text.trim() === ''} onClick={() => submit(text)}>
              {save.isPending && <Loader2 className='size-4 animate-spin' />}
              Lưu
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
