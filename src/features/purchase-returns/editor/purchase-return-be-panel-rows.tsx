import type { PurchaseReturnDetail } from '@/api/contract'
import { Textarea } from '@/components/ui/textarea'
import type { PurchaseReturnEditor } from './use-purchase-return-editor'

/** Lý do trả hàng — chỉ chế độ BE (bắt buộc, tối đa 1000 ký tự). Phiếu đã trả / đã huỷ chỉ đọc. */
export function PurchaseReturnReasonField({ doc, editor, readOnly }: {
  doc: PurchaseReturnDetail | undefined
  editor: PurchaseReturnEditor
  readOnly: boolean
}) {
  const reason = editor.header.reason
  return (
    <div className='space-y-1'>
      <span className='text-sm font-medium'>Lý do trả hàng <span className='text-destructive'>*</span></span>
      {readOnly ? (
        <p className='bg-background rounded-md border px-3 py-2 text-sm whitespace-pre-wrap'>{doc?.reason || '—'}</p>
      ) : (
        <Textarea rows={2} aria-label='Lý do trả hàng' maxLength={1000} className='bg-background resize-none'
          aria-invalid={!reason.trim()} value={reason} onChange={(e) => editor.setHeader({ reason: e.target.value })} />
      )}
    </div>
  )
}
