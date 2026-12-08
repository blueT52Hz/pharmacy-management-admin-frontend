import { useState } from 'react'
import { GuidanceView } from '@/features/guidance/components/guidance-view'
import { contentToPublicView } from '@/features/guidance/lib/guidance-view-model'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { setQrEnabled, setSellerNote, type GuidanceDraftState } from '../lib/guidance-draft-state'
import { GuidanceReviewItem } from './guidance-review-item'

type Props = {
  state: GuidanceDraftState
  onChange: (next: GuidanceDraftState) => void
  branchName: string
  soldAt: string | null
}

/**
 * Nhân viên duyệt hướng dẫn dùng thuốc trước khi in QR kèm hoá đơn: bật/tắt QR, ẩn hoặc sửa từng mục, thêm ghi chú,
 * xem trước đúng trang khách sẽ thấy. Tắt công tắc thì hoá đơn in như cũ, không có QR.
 */
export function GuidanceReviewPanel({ state, onChange, branchName, soldAt }: Props) {
  const [preview, setPreview] = useState(false)

  return (
    <div className='space-y-3 rounded-md border p-3'>
      <div className='flex items-center justify-between gap-2'>
        <div>
          <div className='font-medium'>In QR hướng dẫn dùng thuốc</div>
          <div className='text-xs text-muted-foreground'>Khách quét để xem liều dùng và lưu ý tương tác.</div>
        </div>
        <Switch checked={state.qrEnabled} onCheckedChange={(v) => onChange(setQrEnabled(state, v))} />
      </div>

      {state.qrEnabled && (
        <>
          <div className='space-y-2'>
            {state.content.items.map((item) => (
              <GuidanceReviewItem key={item.orderItemId} item={item} state={state} onChange={onChange} />
            ))}
          </div>

          <div className='space-y-1'>
            <div className='text-sm font-medium'>Ghi chú của người bán (hiện trên trang khách)</div>
            <Textarea
              rows={2}
              maxLength={1000}
              value={state.content.sellerNote?.text ?? ''}
              onChange={(e) => onChange(setSellerNote(state, e.target.value))}
            />
          </div>

          <Button type='button' variant='outline' size='sm' onClick={() => setPreview((v) => !v)}>
            {preview ? 'Ẩn xem trước' : 'Xem trước trang khách'}
          </Button>
          {preview && (
            <div className='overflow-hidden rounded-md border'>
              <GuidanceView view={contentToPublicView(state.content, { branchName, soldAt })} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
