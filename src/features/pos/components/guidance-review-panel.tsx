import { useId } from 'react'
import { ExternalLink } from 'lucide-react'
import { openGuidancePreview } from '@/features/guidance/lib/guidance-preview-storage'
import { contentToPublicView } from '@/features/guidance/lib/guidance-view-model'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { setQrEnabled, setSellerNote, type GuidanceDraftState } from '../lib/guidance-draft-state'
import { GuidanceReviewItem } from './guidance-review-item'

type Props = {
  state: GuidanceDraftState
  onChange: (next: GuidanceDraftState) => void
  branchName: string
  soldAt: string | null
}

/**
 * Nhân viên duyệt hướng dẫn dùng thuốc trước khi in QR kèm hoá đơn: bật/tắt QR, thêm ghi chú, ẩn hoặc sửa từng mục,
 * mở trang demo đúng như khách sẽ thấy. Tắt công tắc thì hoá đơn in như cũ, không có QR.
 */
export function GuidanceReviewPanel({ state, onChange, branchName, soldAt }: Props) {
  const switchId = useId()
  const noteId = useId()

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between gap-4 rounded-xl bg-primary/5 px-4 py-3 ring-1 ring-primary/15'>
        <label htmlFor={switchId} className='cursor-pointer'>
          <span className='block font-semibold tracking-tight'>In QR hướng dẫn dùng thuốc</span>
          <span className='block text-sm text-muted-foreground'>Khách quét mã để xem liều dùng và lưu ý.</span>
        </label>
        <Switch
          id={switchId}
          checked={state.qrEnabled}
          onCheckedChange={(v) => onChange(setQrEnabled(state, v))}
        />
      </div>

      {state.qrEnabled && (
        <div className='space-y-3'>
          <Button
            type='button'
            variant='outline'
            className='w-full'
            onClick={() => openGuidancePreview(contentToPublicView(state.content, { branchName, soldAt }))}
          >
            Khách sẽ thấy <ExternalLink className='ms-2 size-4' />
          </Button>

          <div className='space-y-1.5'>
            <label htmlFor={noteId} className='text-sm font-medium'>
              Ghi chú của người bán
            </label>
            <Textarea
              id={noteId}
              rows={2}
              maxLength={1000}
              className='max-h-40'
              placeholder='Ví dụ: tái khám sau 5 ngày nếu chưa đỡ.'
              value={state.content.sellerNote?.text ?? ''}
              onChange={(e) => onChange(setSellerNote(state, e.target.value))}
            />
          </div>
          {state.content.items.map((item) => (
            <GuidanceReviewItem key={item.orderItemId} item={item} state={state} onChange={onChange} />
          ))}
        </div>
      )}
    </div>
  )
}
