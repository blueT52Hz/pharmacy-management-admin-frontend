import { LEAFLET_METHOD_LABELS, type DrugLeafletDraftDetail } from '@/api/contract'
import { leafletDraftFilePath } from '@/api/hooks/use-drug-leaflet-file'
import { Button } from '@/components/ui/button'
import { useLeaveGuard } from '@/components/stock-doc/use-leave-guard'
import { useCan } from '@/hooks/use-can'
import { LeafletApprovalStatus } from './leaflet-approval-status'
import { LeafletResizableSplit } from './leaflet-resizable-split'
import { LeafletSourcePanel } from './leaflet-source-panel'
import { LeafletTextPane } from './leaflet-text-pane'
import { useLeafletReview } from './use-leaflet-review'

type Props = {
  draft: DrugLeafletDraftDetail
  reload: () => Promise<DrugLeafletDraftDetail | undefined>
  onContinueToForm: (draftId: string) => void
}

const PANE = 'bg-card flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border'

/**
 * Hai khung cao bằng nhau, chia bằng thanh kéo được: file gốc (danh sách file + khung xem) bên trái, text (ô sửa +
 * bản máy đọc, Đánh giá / Duyệt) bên phải. Thông báo chung nằm trên, ngang cả hai khung.
 */
export function LeafletReviewWorkspace({ draft, reload, onContinueToForm }: Props) {
  const canEdit = useCan('product:create')
  const review = useLeafletReview(draft, reload)
  const leave = useLeaveGuard(review.dirty, 'Nội dung đã sửa chưa được lưu (bấm "Đánh giá" để lưu). Rời trang sẽ mất.')
  const method = draft.method ? LEAFLET_METHOD_LABELS[draft.method] : null

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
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
        <LeafletResizableSplit
          label='Chỉnh độ rộng khung file gốc và khung nội dung'
          defaultRatio={0.4}
          className='gap-4 lg:h-full lg:min-h-96 lg:gap-0'
          paneClassName='h-[75svh] lg:h-auto'
          dividerClassName='w-4'
          start={
            <section className={PANE} aria-label='File gốc'>
              <div className='flex h-13 shrink-0 items-center justify-between gap-3 border-b px-3'>
                <h3 className='shrink-0 text-sm font-medium'>File gốc ({draft.files.length})</h3>
                {method && (
                  <p className='text-muted-foreground truncate text-xs'>
                    {method}{draft.engine ? ` (${draft.engine})` : ''}
                  </p>
                )}
              </div>
              <div className='min-h-0 flex-1'>
                <LeafletSourcePanel
                  fileKind={draft.fileKind}
                  files={draft.files}
                  pathOf={(index) => leafletDraftFilePath(draft.id, index)}
                />
              </div>
            </section>
          }
          end={
            <section className={PANE} aria-label='Nội dung tờ HDSD'>
              <LeafletTextPane
                review={review}
                rawText={draft.rawText ?? ''}
                canEdit={canEdit}
                approved={draft.status === 'APPROVED'}
              />
            </section>
          }
        />
      </div>
      {leave.dialog}
    </div>
  )
}
