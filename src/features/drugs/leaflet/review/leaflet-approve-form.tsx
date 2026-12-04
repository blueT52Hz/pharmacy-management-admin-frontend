import { useId, useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { LEAFLET_ERROR_TAGS, LEAFLET_ERROR_TAG_LABELS, LEAFLET_NOTE_MAX_LENGTH, type LeafletErrorTag } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { StarRatingInput } from '../star-rating-input'
import type { LeafletEvaluation } from './use-leaflet-review'

type Props = {
  /** Chữ trên nút mở modal. */
  label: string
  variant: 'default' | 'outline'
  /** Gọi `onDone` khi modal nên đóng. */
  onApprove: (evaluation: LeafletEvaluation, onDone: () => void) => void
  pending: boolean
  disabled: boolean
}

/** Nút Duyệt và modal đánh giá của người duyệt (sao bắt buộc, nhãn lỗi và ghi chú tuỳ chọn). */
export function LeafletApproveForm({ label, variant, onApprove, pending, disabled }: Props) {
  // State nằm ngoài DialogContent: đóng modal để xem lại nội dung không mất đánh giá đang chọn.
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [ratingError, setRatingError] = useState<string>()
  const [errorTags, setErrorTags] = useState<LeafletErrorTag[]>([])
  const [note, setNote] = useState('')
  const noteId = useId()
  const tagId = useId()

  const submit = () => {
    if (!rating) return setRatingError('Chọn số sao trước khi duyệt')
    onApprove({ rating, errorTags, note: note.trim() || undefined }, () => setOpen(false))
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) setOpen(next) }}>
      <DialogTrigger asChild>
        <Button type='button' variant={variant} disabled={disabled}>
          <CheckCircle2 className='size-4' /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Duyệt tờ HDSD</DialogTitle>
          <DialogDescription>Chấm điểm kết quả máy đọc. Nội dung đang có trong ô sửa sẽ là bản được duyệt.</DialogDescription>
        </DialogHeader>
        <StarRatingInput
          value={rating}
          onChange={(value) => { setRating(value); setRatingError(undefined) }}
          error={ratingError}
          required
        />
        <fieldset className='space-y-1.5'>
          <legend className='mb-1.5 text-sm'>Lỗi gặp phải (nếu có)</legend>
          <div className='grid gap-2 sm:grid-cols-2'>
            {LEAFLET_ERROR_TAGS.map((tag) => (
              <div key={tag} className='flex items-center gap-2'>
                <Checkbox
                  id={`${tagId}-${tag}`}
                  checked={errorTags.includes(tag)}
                  onCheckedChange={(checked) =>
                    setErrorTags((prev) => (checked ? [...prev, tag] : prev.filter((t) => t !== tag)))
                  }
                />
                <Label htmlFor={`${tagId}-${tag}`} className='font-normal'>{LEAFLET_ERROR_TAG_LABELS[tag]}</Label>
              </div>
            ))}
          </div>
        </fieldset>
        <div className='space-y-1.5'>
          <Label htmlFor={noteId}>Ghi chú</Label>
          <Textarea id={noteId} value={note} maxLength={LEAFLET_NOTE_MAX_LENGTH} onChange={(e) => setNote(e.target.value)} />
        </div>
        <DialogFooter>
          <Button type='button' variant='outline' disabled={pending} onClick={() => setOpen(false)}>Huỷ</Button>
          <Button type='button' disabled={disabled || pending} onClick={submit}>
            {pending && <Loader2 className='size-4 animate-spin' />} Xác nhận duyệt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
