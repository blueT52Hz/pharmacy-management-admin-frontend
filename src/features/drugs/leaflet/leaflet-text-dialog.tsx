import { useState } from 'react'
import { ClipboardPaste, Loader2 } from 'lucide-react'
import { LEAFLET_TEXT_MAX_LENGTH } from '@/api/contract'
import { useCreateTextDrugLeafletDraft } from '@/api/hooks/use-drug-leaflet-drafts'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { leafletErrorMessage } from './leaflet-error-message'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Bản nháp đã READY ngay khi tạo: sang màn đối chiếu. */
  onOpenDraft: (draftId: string) => void
  /** Dán tờ HDSD cho một thuốc đã có. */
  targetDrugId?: string
}

/** Dán text tờ HDSD có sẵn (không file, không OCR), tạo bản nháp rồi sang màn đối chiếu để sửa và duyệt. */
export function LeafletTextDialog({ open, onOpenChange, onOpenDraft, targetDrugId }: Props) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const create = useCreateTextDrugLeafletDraft()

  const reset = () => {
    setText('')
    setError(null)
  }

  const handleClose = (next: boolean) => {
    // Đang gửi thì không cho đóng, tránh onSuccess chạy sau khi đã reset.
    if (!next && create.isPending) return
    onOpenChange(next)
    if (!next) reset()
  }

  const submit = () => {
    setError(null)
    create.mutate({ text, targetDrugId }, {
      onSuccess: ({ id }) => {
        reset()
        onOpenChange(false)
        onOpenDraft(id)
      },
      onError: (e) => setError(leafletErrorMessage(e)),
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{targetDrugId ? 'Dán text tờ HDSD' : 'Nhập từ text HDSD'}</DialogTitle>
          <DialogDescription>
            Dán nội dung tờ hướng dẫn sử dụng có sẵn. Sau đó bạn xem lại, sửa và duyệt nội dung.
          </DialogDescription>
        </DialogHeader>

        <div className='min-w-0 space-y-2'>
          <Label htmlFor='leaflet-text-input' className='sr-only'>Nội dung tờ hướng dẫn sử dụng</Label>
          <Textarea
            id='leaflet-text-input'
            value={text}
            maxLength={LEAFLET_TEXT_MAX_LENGTH}
            disabled={create.isPending}
            onChange={(e) => setText(e.target.value)}
            placeholder='Dán nội dung tờ HDSD vào đây'
            className='field-sizing-fixed h-80 resize-none font-mono text-sm leading-relaxed'
            spellCheck={false}
          />
          <p className='text-muted-foreground text-end text-xs tabular-nums'>
            {text.length.toLocaleString('vi-VN')} / {LEAFLET_TEXT_MAX_LENGTH.toLocaleString('vi-VN')} ký tự
          </p>
          {error && <p role='alert' className='text-destructive text-sm'>{error}</p>}
        </div>

        <DialogFooter>
          <Button variant='outline' disabled={create.isPending} onClick={() => handleClose(false)}>Huỷ</Button>
          <Button disabled={!text.trim() || create.isPending} onClick={submit}>
            {create.isPending ? <Loader2 className='size-4 animate-spin' /> : <ClipboardPaste className='size-4' />}
            Tạo bản nháp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
