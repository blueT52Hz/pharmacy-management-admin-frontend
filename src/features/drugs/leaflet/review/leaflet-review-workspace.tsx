import { Loader2, Scale } from 'lucide-react'
import { LEAFLET_METHOD_LABELS, type DrugLeafletDraftDetail } from '@/api/contract'
import { leafletDraftFilePath } from '@/api/hooks/use-drug-leaflet-file'
import { Button } from '@/components/ui/button'
import { useLeaveGuard } from '@/components/stock-doc/use-leave-guard'
import { useCan } from '@/hooks/use-can'
import { LeafletApprovalStatus } from './leaflet-approval-status'
import { LeafletApproveForm } from './leaflet-approve-form'
import { LeafletMetricsPanel } from './leaflet-metrics-panel'
import { LeafletOriginalViewer } from './leaflet-original-viewer'
import { LeafletTextEditor } from './leaflet-text-editor'
import { useLeafletReview } from './use-leaflet-review'

type Props = {
  draft: DrugLeafletDraftDetail
  reload: () => Promise<DrugLeafletDraftDetail | undefined>
  onContinueToForm: (draftId: string) => void
}

/** Hai cột: file gốc bên trái; bên phải ô sửa text, điểm so chuỗi, đánh giá và duyệt. */
export function LeafletReviewWorkspace({ draft, reload, onContinueToForm }: Props) {
  const canEdit = useCan('product:create')
  const review = useLeafletReview(draft, reload)
  const leave = useLeaveGuard(review.dirty, 'Nội dung đã sửa chưa được lưu (bấm "Đánh giá" để lưu). Rời trang sẽ mất.')

  return (
    <div className='grid min-w-0 gap-4 lg:grid-cols-2'>
      <section className='min-w-0 space-y-2' aria-label='File gốc'>
        <p className='text-muted-foreground text-xs'>
          {draft.method ? LEAFLET_METHOD_LABELS[draft.method] : 'File gốc'}
          {draft.engine ? ` (${draft.engine})` : ''}
        </p>
        <LeafletOriginalViewer
          fileKind={draft.fileKind}
          files={draft.files}
          pathOf={(index) => leafletDraftFilePath(draft.id, index)}
        />
      </section>
      <div className='min-w-0 space-y-3'>
        {draft.targetDrug && (
          <p className='text-sm'>
            Tờ HDSD của thuốc <span className='font-medium'>{draft.targetDrug.name}</span>
            {draft.targetDrug.registrationNumber ? ` (${draft.targetDrug.registrationNumber})` : ''}
          </p>
        )}
        {review.conflict && (
          <div role='alert' className='border-destructive/50 bg-destructive/10 space-y-2 rounded-md border p-3'>
            <p className='text-sm'>
              Người khác vừa sửa bản nháp này. Sao chép phần bạn cần từ ô bên dưới rồi tải bản mới nhất.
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
        <LeafletTextEditor value={review.text} onChange={review.setText} readOnly={!canEdit} />
        {canEdit && (
          <>
            <Button
              type='button'
              variant='secondary'
              disabled={review.evaluating || review.conflict || !review.text.trim()}
              onClick={review.evaluate}
            >
              {review.evaluating ? <Loader2 className='size-4 animate-spin' /> : <Scale className='size-4' />} Đánh giá
            </Button>
            {review.evaluation && <LeafletMetricsPanel {...review.evaluation} />}
            <LeafletApproveForm
              onApprove={review.submitApproval}
              pending={review.approving}
              disabled={review.conflict || !review.text.trim()}
            />
          </>
        )}
      </div>
      {leave.dialog}
    </div>
  )
}
