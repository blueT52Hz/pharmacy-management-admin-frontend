import { BeMissing, BeMissingNote } from '@/components/be-missing'
import { Input } from '@/components/ui/input'
import { MoneyInput } from '@/features/suppliers/components/amount-input'
import { FieldBox, PanelRow, PanelValue, money } from './goods-receipt-panel-rows'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

/** Các dòng panel chỉ có ở chế độ BE: VAT, ngày HĐ NCC; và ô FE-only bị khoá (người nhập, chi phí nhập). */

/** Thay ô "Người nhập": BE phiếu không có người nhập (chỉ người lập/xác nhận) → khoá. */
export const BeReceiverLocked = () => (
  <div className='flex flex-col gap-0.5'>
    <FieldBox muted><BeMissing>Người nhập</BeMissing></FieldBox>
    <BeMissingNote />
  </div>
)

/** VAT (VND): cộng vào Cần trả NCC. `savedVat` có → chỉ xem. */
export function BeVatRow({ editor, savedVat }: { editor: GoodsReceiptEditor; savedVat?: number }) {
  return (
    <PanelRow label='VAT'>
      {savedVat !== undefined ? <PanelValue>{money(savedVat)}</PanelValue> : (
        <MoneyInput className='bg-background h-9 w-full text-end' aria-label='VAT' placeholder='0'
          value={editor.header.vatAmount || undefined} onChange={(v) => editor.setHeader({ vatAmount: v ?? 0 })} />
      )}
    </PanelRow>
  )
}

/** Ngày hoá đơn NCC (YYYY-MM-DD). `readOnly` → chỉ xem. */
export function BeInvoiceDateRow({ editor, readOnly }: { editor: GoodsReceiptEditor; readOnly: boolean }) {
  const v = editor.header.supplierInvoiceDate
  return (
    <PanelRow label='Ngày hóa đơn NCC'>
      {readOnly ? <PanelValue>{v ? v.split('-').reverse().join('/') : '—'}</PanelValue> : (
        <Input type='date' className='bg-background h-9 w-full text-end' aria-label='Ngày hóa đơn NCC' value={v}
          onChange={(e) => editor.setHeader({ supplierInvoiceDate: e.target.value })} />
      )}
    </PanelRow>
  )
}

/** Chi phí nhập: BE không có → hiện 0 đỏ gạch ngang, coi = 0 khi tính tổng. */
export const BeExpenseRow = () => (
  <PanelRow label='Chi phí nhập'>
    <div className='flex flex-col items-end'>
      <BeMissing>0</BeMissing>
      <BeMissingNote />
    </div>
  </PanelRow>
)
