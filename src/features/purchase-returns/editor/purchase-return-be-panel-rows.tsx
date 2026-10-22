import type { PurchaseReturnDetail } from '@/api/contract'
import { Textarea } from '@/components/ui/textarea'
import { BeMissing, BeMissingNote } from '@/components/be-missing'
import { PanelRow, money } from '@/features/goods-receipts/editor/goods-receipt-panel-rows'
import type { PurchaseReturnEditor } from './use-purchase-return-editor'

/**
 * Phần panel phải chỉ có ở chế độ BE (R15): BE `/stock-adjustment` chỉ lưu NCC + lô + SL + lý do + ghi chú, nên
 * tiền hàng / giảm giá / chi phí hoàn lại / tiền NCC trả / hình thức đều khoá (số đỏ gạch ngang + ghi chú).
 */
export function PurchaseReturnBeAmountRows({ editor }: { editor: PurchaseReturnEditor }) {
  const totalQty = editor.lines.reduce((s, l) => s + l.qty, 0)
  return (
    <>
      <PanelRow label={`Tổng số lượng trả (${editor.groups.length} mặt hàng)`}>{money(totalQty)}</PanelRow>
      <PanelRow label='Tổng tiền hàng'><BeMissing>{money(0)}</BeMissing></PanelRow>
      <PanelRow label='Giảm giá'><BeMissing>{money(0)}</BeMissing></PanelRow>
      <PanelRow label='Nhà cung cấp cần trả' bold><BeMissing>{money(0)}</BeMissing></PanelRow>
      <BeMissingNote className='pt-1' />
      <p className='text-muted-foreground pt-1 text-xs'>
        Hoàn thành chỉ trừ tồn kho theo lô. Công nợ nhà cung cấp không tự giảm.
      </p>
    </>
  )
}

/** Lý do trả hàng (BE bắt buộc, tối đa 1000 ký tự). Phiếu nháp đã lưu chỉ đọc. */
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
