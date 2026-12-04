import { useState } from 'react'
import { Loader2, Scale } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LeafletApproveForm } from './leaflet-approve-form'
import { LeafletMachineText } from './leaflet-machine-text'
import { LeafletResizableSplit } from './leaflet-resizable-split'
import { LeafletTextEditor } from './leaflet-text-editor'
import type { useLeafletReview } from './use-leaflet-review'

type Props = {
  review: ReturnType<typeof useLeafletReview>
  rawText: string
  canEdit: boolean
  /** Đã có bản duyệt: duyệt lại là việc phụ trừ khi vừa sửa thêm. */
  approved: boolean
}

/** Khung phải của màn đối chiếu: ô sửa và bản máy đọc cạnh nhau (kéo thanh chia), thanh Đánh giá / Duyệt ở đáy. */
export function LeafletTextPane({ review, rawText, canEdit, approved }: Props) {
  const [showDiff, setShowDiff] = useState(false)
  const blocked = review.conflict || !review.text.trim()

  return (
    <>
      <LeafletResizableSplit
        label='Chỉnh độ rộng ô nội dung và bản máy đọc'
        className='flex-1'
        paneClassName='flex-1'
        start={
          <>
            <div className='flex h-13 shrink-0 items-center border-b px-3'>
              <h3 className='truncate text-sm font-medium'>{canEdit ? 'Nội dung sửa' : 'Nội dung'}</h3>
            </div>
            <div className='min-h-0 flex-1'>
              <LeafletTextEditor value={review.text} onChange={review.setText} readOnly={!canEdit} />
            </div>
          </>
        }
        end={
          <LeafletMachineText
            rawText={rawText}
            evaluation={review.evaluation}
            showDiff={showDiff}
            onShowDiffChange={setShowDiff}
          />
        }
      />
      {canEdit && (
        <div className='flex shrink-0 flex-wrap items-center justify-end gap-2 border-t p-3'>
          <p className='text-muted-foreground me-auto text-xs' aria-live='polite'>
            {review.dirty ? 'Có sửa đổi chưa lưu' : ''}
          </p>
          <Button
            type='button'
            variant='outline'
            disabled={review.evaluating || blocked}
            onClick={() => review.evaluate(() => setShowDiff(true))}
          >
            {review.evaluating ? <Loader2 className='size-4 animate-spin' /> : <Scale className='size-4' />} Đánh giá
          </Button>
          <LeafletApproveForm
            label={approved ? 'Duyệt lại' : 'Duyệt'}
            variant={approved && !review.dirty ? 'outline' : 'default'}
            onApprove={review.submitApproval}
            pending={review.approving}
            disabled={blocked}
          />
        </div>
      )}
    </>
  )
}
