import { useId, useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { LEAFLET_ERROR_TAGS, LEAFLET_ERROR_TAG_LABELS, LEAFLET_NOTE_MAX_LENGTH, type LeafletErrorTag } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { StarRatingInput } from '../star-rating-input'
import type { LeafletEvaluation } from './use-leaflet-review'

type Props = { onApprove: (evaluation: LeafletEvaluation) => void; pending: boolean; disabled: boolean }

/** Đánh giá của người duyệt (sao bắt buộc, nhãn lỗi và ghi chú tuỳ chọn) và nút Duyệt. */
export function LeafletApproveForm({ onApprove, pending, disabled }: Props) {
  const [rating, setRating] = useState(0)
  const [ratingError, setRatingError] = useState<string>()
  const [errorTags, setErrorTags] = useState<LeafletErrorTag[]>([])
  const [note, setNote] = useState('')
  const noteId = useId()
  const tagId = useId()

  const submit = () => {
    if (!rating) return setRatingError('Chọn số sao trước khi duyệt')
    onApprove({ rating, errorTags, note: note.trim() || undefined })
  }

  return (
    <section className='space-y-3 rounded-md border p-3' aria-label='Duyệt tờ HDSD'>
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
      <Button type='button' disabled={disabled || pending} onClick={submit}>
        {pending ? <Loader2 className='size-4 animate-spin' /> : <CheckCircle2 className='size-4' />} Duyệt
      </Button>
    </section>
  )
}
