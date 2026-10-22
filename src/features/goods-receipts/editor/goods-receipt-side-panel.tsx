import { Plus, User } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GOODS_RECEIPT_STATUS_LABELS, SUPPLIER_PAYMENT_METHOD_LABELS, type GoodsReceiptWithLines } from '@/api/contract'
import { useGoodsReceiptStaff } from '@/api/hooks/use-goods-receipts'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { DocSearchSelect } from '@/components/stock-doc/doc-search-select'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { SupplierFormDialog } from '@/features/suppliers/components/supplier-form-dialog'
import { MoneyInput } from '@/features/suppliers/components/amount-input'
import { BeMissing, BeMissingNote } from '@/components/be-missing'
import { BeExpenseRow, BeInvoiceDateRow, BeReceiverLocked, BeVatRow } from './goods-receipt-be-panel-rows'
import { DiscountPopover } from './goods-receipt-discount-popover'
import { ExpenseDialog } from './goods-receipt-expense-dialog'
import { FieldBox, MoneyLink, PanelRow, PanelValue, PayMethodSelect, ReceiptDateField, money } from './goods-receipt-panel-rows'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

/** Panel phải màn nhập hàng (KiotViet). F4 = chọn NCC, F8 = Tiền trả NCC. */
export function GoodsReceiptSidePanel({ doc, editor, branchId, readOnly, actions }: {
  doc: GoodsReceiptWithLines | undefined
  editor: GoodsReceiptEditor
  branchId: string | null
  readOnly: boolean
  actions: ReactNode
}) {
  const h = editor.header
  const be = editor.beMode
  // Phiếu chỉ xem (đã xác nhận/hủy/không quyền ghi): hiện số ĐÃ LƯU, không tính lại ở client (spec §5).
  const saved = readOnly && doc ? doc : null
  const a = saved
    ? { goodsAmount: saved.goodsAmount, discount: saved.discount, supplierExpense: saved.supplierExpense, otherExpense: saved.otherExpense, payable: saved.totalAmount }
    : editor.amounts
  const showExpenses = saved ? saved.expenses.length > 0 : editor.expensesOn
  const canSeeDebt = useCan('supplier-debt:read')
  const canCreateSupplier = useCan('supplier:create')
  const [creatingSupplier, setCreatingSupplier] = useState(false)
  const { data: staff = [] } = useGoodsReceiptStaff(branchId)
  const { data: suppliers = [] } = useSuppliers()
  const [expenseKind, setExpenseKind] = useState<'supplier' | 'other' | null>(null)
  const supplierRef = useRef<HTMLDivElement>(null)
  const payRef = useRef<HTMLDivElement>(null)
  const supplierOptions = suppliers
    .filter((s) => s.isActive || s.id === h.supplierId)
    .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))

  useEffect(() => {
    if (readOnly) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F4') { e.preventDefault(); supplierRef.current?.querySelector('button')?.click() }
      if (e.key === 'F8') { e.preventDefault(); payRef.current?.querySelector('input')?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [readOnly])

  return (
    <aside className='bg-muted/30 flex min-h-0 w-full flex-col rounded-md lg:w-[25rem]'>
      <div className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3'>
        <div className='flex items-center gap-2'>
          <User className='text-muted-foreground size-4 shrink-0' />
          <div className='min-w-0 flex-1'>
            {be ? <BeReceiverLocked /> : readOnly ? <PanelValue>{staff.find((u) => u.id === h.receiverId)?.fullName ?? '—'}</PanelValue> : (
              <DocSearchSelect ariaLabel='Người nhập' placeholder='Chọn người nhập' emptyText='Không tìm thấy nhân viên'
                options={staff.map((u) => ({ value: u.id, label: u.fullName }))} value={h.receiverId}
                onChange={(receiverId) => editor.setHeader({ receiverId })} />
            )}
          </div>
          {readOnly ? <span className='text-sm'>{formatDocDateTime(doc?.receiptDate)}</span>
            : <ReceiptDateField value={h.receiptDate} onChange={(receiptDate) => editor.setHeader({ receiptDate })} />}
        </div>

        {readOnly ? (
          <PanelRow label='Nhà cung cấp'><PanelValue>{supplierOptions.find((o) => o.value === h.supplierId)?.label ?? (doc ? `${doc.supplierName} (${doc.supplierCode})` : '—')}</PanelValue></PanelRow>
        ) : (
          <div className='flex items-center gap-2'>
            <div ref={supplierRef} className='min-w-0 flex-1'>
              <DocSearchSelect ariaLabel='Nhà cung cấp' placeholder='Tìm nhà cung cấp (F4)' emptyText='Không tìm thấy nhà cung cấp'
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

        <div className='space-y-0.5'>
          <PanelRow label='Mã phiếu nhập'>
            {doc?.code ? <PanelValue>{doc.code}</PanelValue> : <FieldBox muted>Mã phiếu tự động</FieldBox>}
          </PanelRow>
          <PanelRow label='Trạng thái'><PanelValue>{GOODS_RECEIPT_STATUS_LABELS[doc?.status ?? 'draft']}</PanelValue></PanelRow>
          <PanelRow label='Số hóa đơn đầu vào'>
            {readOnly ? <PanelValue>{h.invoiceNo || '—'}</PanelValue> : (
              <Input className='bg-background h-9 w-full text-end' aria-label='Số hóa đơn đầu vào' maxLength={50} value={h.invoiceNo}
                onChange={(e) => editor.setHeader({ invoiceNo: e.target.value })} />
            )}
          </PanelRow>
          {be && <BeInvoiceDateRow editor={editor} readOnly={readOnly} />}
          <PanelRow label={`Tổng tiền hàng (${editor.items.length})`}>{money(a.goodsAmount)}</PanelRow>
          <PanelRow label='Giảm giá'>
            <DiscountPopover valueType={be ? 'vnd' : h.discountType} value={h.discountValue} base={a.goodsAmount} ariaLabel='Giảm giá phiếu'
              disabled={readOnly} lockPct={be} onChange={(discountType, discountValue) => editor.setHeader({ discountType, discountValue })}>
              {readOnly ? <span>{money(a.discount)}</span> : (
                <button type='button' className='bg-background hover:bg-accent h-9 w-full rounded-md border px-2.5 text-end'>{money(a.discount)}</button>
              )}
            </DiscountPopover>
          </PanelRow>
          {be && <BeExpenseRow />}
          {be && <BeVatRow editor={editor} savedVat={saved ? (saved.vatAmount ?? 0) : undefined} />}
          {showExpenses && (
            <PanelRow label='Chi phí nhập trả NCC'><MoneyLink value={a.supplierExpense} disabled={readOnly} onClick={() => setExpenseKind('supplier')} /></PanelRow>
          )}
          <PanelRow label='Cần trả nhà cung cấp' bold>{money(a.payable)}</PanelRow>
          {!readOnly && editor.items.length > 0 && (
            <>
              <PanelRow label={
                <div className='flex flex-col items-start gap-0.5 py-1'>
                  <span>Tiền trả nhà cung cấp (F8)</span>
                  <PayMethodSelect value={h.payMethod} disabled={be} onChange={(payMethod) => editor.setHeader({ payMethod })} />
                  {be && <BeMissingNote />}
                </div>
              }>
                <div ref={payRef} className='w-full'>
                  <MoneyInput className='bg-background h-9 w-full text-end' aria-label='Tiền trả nhà cung cấp' placeholder='0'
                    value={editor.payNow || undefined}
                    onChange={(v) => editor.setHeader({ payNow: be ? Math.min(v ?? 0, a.payable) : v ?? 0 })} />
                </div>
              </PanelRow>
              <PanelRow label='Tính vào công nợ'>
                <span className={editor.payNow - a.payable < 0 ? 'text-destructive' : undefined}>{money(editor.payNow - a.payable)}</span>
              </PanelRow>
            </>
          )}
          {editor.staleExpenses && (
            <p className='rounded-md bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-400'>
              Chi phí nhập sẽ bị bỏ khi lưu
            </p>
          )}
          {readOnly && doc?.status === 'confirmed' && canSeeDebt && (
            <>
              <PanelRow label='Tiền đã trả NCC'>{money(doc.paidAmount)}</PanelRow>
              <PanelRow label='Hình thức trả'>
                {be ? <BeMissing>{SUPPLIER_PAYMENT_METHOD_LABELS[doc.payMethod]}</BeMissing> : <PanelValue>{SUPPLIER_PAYMENT_METHOD_LABELS[doc.payMethod]}</PanelValue>}
              </PanelRow>
              <PanelRow label='Còn nợ'><span className='text-destructive'>{money(doc.debtAmount)}</span></PanelRow>
            </>
          )}
          {showExpenses && (
            <PanelRow label='Chi phí nhập khác'><MoneyLink value={a.otherExpense} disabled={readOnly} onClick={() => setExpenseKind('other')} /></PanelRow>
          )}
        </div>

        {readOnly ? (
          h.note && <p className='bg-background rounded-md border px-3 py-2 text-sm whitespace-pre-wrap'>{h.note}</p>
        ) : (
          <Textarea rows={3} placeholder='Ghi chú' aria-label='Ghi chú' maxLength={500} className='bg-background resize-none'
            value={h.note} onChange={(e) => editor.setHeader({ note: e.target.value })} />
        )}
        {doc?.status === 'confirmed' && <DqgStatusBlock docType='stock_in' docId={doc.id} />}
      </div>
      <footer className='px-4 py-3 empty:hidden'>{actions}</footer>
      {!readOnly && canCreateSupplier && (
        <SupplierFormDialog open={creatingSupplier} onOpenChange={setCreatingSupplier}
          onCreated={(s) => editor.setHeader({ supplierId: s.id })} />
      )}
      {expenseKind && (
        <ExpenseDialog key={expenseKind} kind={expenseKind} editor={editor} open onOpenChange={(v) => !v && setExpenseKind(null)} />
      )}
    </aside>
  )
}
