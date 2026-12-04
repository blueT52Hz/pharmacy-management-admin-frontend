import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import type { DrugLeafletDraftDetail } from '@/api/contract'
import { useRetryLeafletFields } from '@/api/hooks/use-drug-leaflet-review'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format-display'
import { leafletErrorMessage } from '../leaflet-error-message'

type Props = {
  draft: DrugLeafletDraftDetail
  /** Còn nội dung sửa chưa duyệt: form sẽ lấy field của bản đã duyệt, không phải nội dung đang gõ. */
  dirty: boolean
  canEdit: boolean
  onContinue: () => void
}

/** Sau khi duyệt: trạng thái trích field và lối sang form thuốc. */
export function LeafletApprovalStatus({ draft, dirty, canEdit, onContinue }: Props) {
  const retry = useRetryLeafletFields(draft.id)
  const { latestApproval: approval, fieldStatus } = draft
  return (
    <section className='bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3' role='status'>
      <div className='min-w-0 space-y-1'>
        {approval && (
          <p className='text-sm font-medium'>
            Đã duyệt bởi {approval.approvedBy.name} lúc {formatDateTime(approval.approvedAt)}, {approval.rating} sao.
          </p>
        )}
        {fieldStatus === 'PENDING' && (
          <p className='flex items-center gap-2 text-sm'>
            <Loader2 className='size-4 animate-spin' /> Đang trích thông tin thuốc từ bản đã duyệt...
          </p>
        )}
        {fieldStatus === 'FAILED' && (
          <p className='text-destructive text-sm'>{draft.fieldError ?? 'Trích thông tin thuốc bị lỗi.'}</p>
        )}
        {fieldStatus === 'DONE' && <p className='text-muted-foreground text-sm'>Đã trích xong thông tin thuốc.</p>}
        {dirty && <p className='text-sm text-amber-700 dark:text-amber-400'>Bạn đã sửa thêm, cần duyệt lại để tính các sửa đổi.</p>}
      </div>
      {canEdit && (
        <div className='flex flex-wrap gap-2'>
          <Button type='button' disabled={fieldStatus !== 'DONE'} onClick={onContinue}>Tiếp tục sang form thuốc</Button>
          {fieldStatus !== 'DONE' && (
            <>
              <Button
                type='button'
                variant='outline'
                disabled={retry.isPending}
                onClick={() => retry.mutate(undefined, { onError: (e) => toast.error(leafletErrorMessage(e)) })}
              >
                Trích lại
              </Button>
              <Button type='button' variant='outline' onClick={onContinue}>Điền tay</Button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
