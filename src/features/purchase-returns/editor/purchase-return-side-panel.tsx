import { useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus, User } from 'lucide-react'
import { PURCHASE_RETURN_STATUS_LABELS, SUPPLIER_PAYMENT_METHOD_LABELS, type PurchaseReturnDetail } from '@/api/contract'
import { usePurchaseReturnStaff } from '@/api/hooks/use-purchase-returns'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { DocSearchSelect } from '@/components/stock-doc/doc-search-select'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { DiscountPopover } from '@/features/goods-receipts/editor/goods-receipt-discount-popover'
import { MoneyLink, PanelRow, PanelValue, PayMethodSelect, ReceiptDateField, money } from '@/features/goods-receipts/editor/goods-receipt-panel-rows'
import { MoneyInput } from '@/features/suppliers/components/amount-input'
import { SupplierFormDialog } from '@/features/suppliers/components/supplier-form-dialog'
import { PurchaseReturnReasonField } from './purchase-return-be-panel-rows'
import { PurchaseReturnRefundDialog } from './purchase-return-refund-dialog'
import type { PurchaseReturnEditor } from './use-purchase-return-editor'
import { docDateBounds } from '@/lib/doc-date-window'
import { DocDateIssue } from '@/components/stock-doc/doc-date-issue'

/** Panel phải màn trả hàng nhập (KiotViet). Trả theo phiếu: NCC cố định + "Mã nhập hàng" + Chi phí nhập hoàn lại. */
export function PurchaseReturnSidePanel({ doc, editor, branchId, readOnly, receiptCode, actions }: {
  doc: PurchaseReturnDetail | undefined
  editor: PurchaseReturnEditor
  branchId: string | null
  readOnly: boolean
  /** Có = trả theo phiếu nhập. */
  receiptCode?: string
  actions: ReactNode
}) {
  const h = editor.header
  // BE thêm ô lý do trả hàng (bắt buộc); tiền tính như mock, BE tự tính lại + kiểm trần khi lưu.
  const real = editor.beMode
  const a = editor.amounts
  const canSeeDebt = useCan('supplier-debt:read')
  const canCreateSupplier = useCan('supplier:create')
  const [creatingSupplier, setCreatingSupplier] = useState(false)
  const [refundOpen, setRefundOpen] = useState(false)
  const { data: staff = [] } = usePurchaseReturnStaff(branchId)
  const { data: suppliers = [] } = useSuppliers()
  const supplierOptions = suppliers
    .filter((s) => s.isActive || s.id === h.supplierId)
    .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))
  const supplierLabel = supplierOptions.find((o) => o.value === h.supplierId)?.label ?? editor.returnable.data?.supplierName ?? doc?.supplierName ?? '—'
  const fixedSupplier = readOnly || !!receiptCode

  return (
    <aside data-tour='purchase-returns-editor-panel' className='bg-muted/30 flex min-h-0 w-full flex-col rounded-md lg:w-[25rem]'>
      <div className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3'>
        <div>
          <div className='flex items-center gap-2'>
            <User className='text-muted-foreground size-4 shrink-0' />
            <div className='min-w-0 flex-1'>
              {readOnly ? <PanelValue>{doc?.returnerName || '—'}</PanelValue> : (
                <DocSearchSelect ariaLabel='Người trả' placeholder='Chọn người trả' emptyText='Không tìm thấy nhân viên'
                  options={staff.map((u) => ({ value: u.id, label: u.fullName }))} value={h.returnerId}
                  onChange={(returnerId) => editor.setHeader({ returnerId })} />
              )}
            </div>
            {readOnly ? <span className='text-sm'>{formatDocDateTime(doc?.returnedAt)}</span>
              : (
                // BE 19/11 (L9): ngày chứng từ lùi tối đa 7 ngày, không ở tương lai.
                <ReceiptDateField ariaLabel='Thời gian trả' value={h.returnedAt} {...docDateBounds()}
                  onChange={(returnedAt) => editor.setHeader({ returnedAt })} />
              )}
          </div>
          {/* Lỗi ngày nằm dưới cả hàng (full-width) để không kéo lệch ô người trả. */}
          {!readOnly && <DocDateIssue value={h.returnedAt} />}
        </div>

        {fixedSupplier ? (
          <PanelRow label='Nhà cung cấp'><PanelValue>{supplierLabel}</PanelValue></PanelRow>
        ) : (
          <div className='flex items-center gap-2'>
            <div className='min-w-0 flex-1'>
              <DocSearchSelect ariaLabel='Nhà cung cấp' placeholder='Tìm nhà cung cấp' emptyText='Không tìm thấy nhà cung cấp'
                options={supplierOptions} value={h.supplierId} onChange={(supplierId) => editor.setHeader({ supplierId })} />
            </div>
            {canCreateSupplier && (
              <Button type='button' variant='outline' size='icon' className='size-8 shrink-0' aria-label='Thêm nhà cung cấp'
                title='Thêm nhà cung cấp' onClick={() => setCreatingSupplier(true)}>
                <Plus className='size-4' />
              </Button>
            )}
          </div>
        )}

        <div data-tour='purchase-returns-editor-amounts' className='space-y-0.5'>
          {receiptCode && (
            <PanelRow label='Mã nhập hàng'>
              <Link to='/goods-receipts' search={{ code: receiptCode }} className='text-primary truncate pe-[11px] hover:underline'>{receiptCode}</Link>
            </PanelRow>
          )}
          <PanelRow label='Mã trả hàng nhập'>
            {readOnly ? <PanelValue>{doc?.code ?? 'Tự động'}</PanelValue> : (
              <Input className='bg-background h-9 w-full px-2.5 text-end' aria-label='Mã trả hàng nhập' placeholder='Mã phiếu tự động'
                value={h.code} onChange={(e) => editor.setHeader({ code: e.target.value })} />
            )}
          </PanelRow>
          <PanelRow label='Trạng thái'><PanelValue>{PURCHASE_RETURN_STATUS_LABELS[doc?.status ?? 'draft']}</PanelValue></PanelRow>
          <PanelRow label={`Tổng tiền hàng (${editor.groups.length})`}><PanelValue>{money(a.goodsAmount)}</PanelValue></PanelRow>
          <PanelRow label='Giảm giá'>
            <DiscountPopover valueType={h.discountType} value={h.discountValue} base={a.goodsAmount} ariaLabel='Giảm giá phiếu trả'
              disabled={readOnly} onChange={(discountType, discountValue) => editor.setHeader({ discountType, discountValue })}>
              {readOnly ? <PanelValue>{money(a.discount)}</PanelValue> : (
                <button type='button' className='bg-background hover:bg-accent h-9 w-full rounded-md border px-2.5 text-end'>{money(a.discount)}</button>
              )}
            </DiscountPopover>
          </PanelRow>
          {receiptCode && (
            <PanelRow label='Chi phí nhập hoàn lại'>
              <MoneyLink value={a.refundExpense} disabled={readOnly} onClick={() => setRefundOpen(true)} />
            </PanelRow>
          )}
          <PanelRow label='Nhà cung cấp cần trả' bold><PanelValue>{money(a.totalAmount)}</PanelValue></PanelRow>
          {canSeeDebt && (readOnly ? (
            <PanelRow label={`NCC đã trả (${SUPPLIER_PAYMENT_METHOD_LABELS[h.payMethod]})`}><PanelValue>{money(h.supplierPaid)}</PanelValue></PanelRow>
          ) : (
            <>
              <PanelRow label='Tiền nhà cung cấp trả'>
                <MoneyInput className='bg-background h-9 w-full px-2.5 text-end' aria-label='Tiền nhà cung cấp trả' emptyValue={0}
                  value={h.supplierPaid} onChange={(v) => editor.setHeader({ supplierPaid: v ?? 0 })} />
              </PanelRow>
              <PanelRow label='Hình thức trả'>
                <PayMethodSelect value={h.payMethod} onChange={(payMethod) => editor.setHeader({ payMethod })} />
              </PanelRow>
              <PanelRow label='Tính vào công nợ'>
                <PanelValue className={a.debtAmount < 0 ? 'text-destructive' : undefined}>{money(a.debtAmount)}</PanelValue>
              </PanelRow>
            </>
          ))}
        </div>

        {real && <PurchaseReturnReasonField doc={doc} editor={editor} readOnly={readOnly} />}
        {readOnly ? (
          h.note && <p className='bg-background rounded-md border px-3 py-2 text-sm whitespace-pre-wrap'>{h.note}</p>
        ) : (
          <Textarea rows={3} placeholder='Ghi chú' aria-label='Ghi chú' maxLength={500} className='bg-background resize-none'
            value={h.note} onChange={(e) => editor.setHeader({ note: e.target.value })} />
        )}
      </div>
      <footer data-tour='purchase-returns-editor-actions' className='px-4 py-3 empty:hidden'>{actions}</footer>
      {!fixedSupplier && canCreateSupplier && (
        <SupplierFormDialog open={creatingSupplier} onOpenChange={setCreatingSupplier}
          onCreated={(s) => editor.setHeader({ supplierId: s.id })} />
      )}
      {receiptCode && <PurchaseReturnRefundDialog editor={editor} open={refundOpen} onOpenChange={setRefundOpen} />}
    </aside>
  )
}
