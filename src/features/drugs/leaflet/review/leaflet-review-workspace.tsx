import type { DrugLeafletDraftDetail } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { useLeaveGuard } from '@/components/stock-doc/use-leave-guard'
import { useCan } from '@/hooks/use-can'
import { LeafletApprovalStatus } from './leaflet-approval-status'
import { LeafletPane, LeafletSourcePane } from './leaflet-pane'
import { LeafletResizableSplit } from './leaflet-resizable-split'
import { DOCX_TEXT_EMPTY_HINT } from '../leaflet-text-empty-message'
import { LeafletTextPane } from './leaflet-text-pane'
import { useLeafletReview } from './use-leaflet-review'

type Props = {
  draft: DrugLeafletDraftDetail
  reload: () => Promise<DrugLeafletDraftDetail | undefined>
  onContinueToForm: (draftId: string) => void
}

/**
 * Hai khung cao bằng nhau, chia bằng thanh kéo được: file gốc (danh sách file + khung xem) bên trái, text (ô sửa +
 * bản máy đọc, Đánh giá / Duyệt) bên phải. Thông báo chung nằm trên, ngang cả hai khung.
 */
export function LeafletReviewWorkspace({ draft, reload, onContinueToForm }: Props) {
  const canEdit = useCan('product:create')
  const review = useLeafletReview(draft, reload)
  const leave = useLeaveGuard(review.dirty, 'Nội dung đã sửa chưa được lưu. Rời trang sẽ mất.')
  const textOnly = draft.fileKind === 'TEXT'
  const textPane = (
    <LeafletTextPane
      review={review}
      rawText={draft.rawText ?? ''}
      canEdit={canEdit}
      approved={draft.status === 'APPROVED'}
      showMachineText={!textOnly}
    />
  )

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
      {draft.textEmpty && draft.fileKind === 'DOCX' && (
        <p role='status' className='text-sm text-amber-700 dark:text-amber-400'>{DOCX_TEXT_EMPTY_HINT}</p>
      )}
      {review.conflict && (
        <div role='alert' className='border-destructive/50 bg-destructive/10 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3'>
          <p className='text-sm'>
            Người khác vừa sửa bản nháp này. Sao chép phần bạn cần từ ô nội dung rồi tải bản mới nhất.
          </p>
          <Button type='button' size='sm' variant='outline' onClick={() => void review.takeServerVersion()}>
            Tải bản mới nhất (bỏ nội dung đang gõ)
          </Button>
        </div>
      )}
      {draft.status === 'APPROVED' && (
        <LeafletApprovalStatus
          draft={draft}
          dirty={review.dirty}
          canEdit={canEdit}
          onContinue={() => onContinueToForm(draft.id)}
        />
      )}
      <div className='min-h-0 flex-1 overflow-y-auto'>
        {textOnly ? (
          // Bản nháp dán text: không có file gốc và bản máy đọc, chỉ còn khung nội dung.
          <div className='flex h-[75svh] lg:h-full lg:min-h-96'>
            <LeafletPane label='Nội dung tờ HDSD'>{textPane}</LeafletPane>
          </div>
        ) : (
          <LeafletResizableSplit
            label='Chỉnh độ rộng khung file gốc và khung nội dung'
            defaultRatio={0.4}
            className='gap-4 lg:h-full lg:min-h-96 lg:gap-0'
            paneClassName='h-[75svh] lg:h-auto'
            dividerClassName='w-4'
            start={<LeafletSourcePane draft={draft} />}
            end={<LeafletPane label='Nội dung tờ HDSD'>{textPane}</LeafletPane>}
          />
        )}
      </div>
      {leave.dialog}
    </div>
  )
}
