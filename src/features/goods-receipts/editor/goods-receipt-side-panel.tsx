import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GOODS_RECEIPT_STATUS_LABELS, type GoodsReceiptWithLines } from '@/api/contract'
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
import { DiscountPopover } from './goods-receipt-discount-popover'
import { ExpenseDialog } from './goods-receipt-expense-dialog'
import type { GoodsReceiptEditor } from './use-goods-receipt-editor'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid min-h-8 grid-cols-[7.5rem_1fr] items-center gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <div className='min-w-0'>{children}</div>
    </div>
  )
}
const Value = ({ children }: { children: ReactNode }) => <span className='flex h-8 items-center truncate font-medium'>{children}</span>
function Row({ label, children, strong }: { label: ReactNode; children: ReactNode; strong?: boolean }) {
  return (
    <div className='flex min-h-7 items-center justify-between gap-3 text-sm'>
      <span className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
      <span className={strong ? 'text-primary text-lg font-bold tabular-nums' : 'font-medium tabular-nums'}>{children}</span>
    </div>
  )
}
const Link = ({ onClick, value, disabled }: { onClick: () => void; value: number; disabled: boolean }) =>
  disabled ? <>{money(value)}</> : <button type='button' className='text-sky-700 hover:underline dark:text-sky-400' onClick={onClick}>{money(value)}</button>

/** Panel phải màn nhập hàng (KiotViet). F4 = chọn NCC, F8 = Tiền trả NCC. */
export function GoodsReceiptSidePanel({ doc, editor, branchId, readOnly, actions }: {
  doc: GoodsReceiptWithLines | undefined
  editor: GoodsReceiptEditor
  branchId: string | null
  readOnly: boolean
  actions: ReactNode
}) {
  const h = editor.header
  // Phiếu chỉ xem (đã xác nhận/hủy/không quyền ghi): hiện số ĐÃ LƯU, không tính lại ở client (spec §5).
  const saved = readOnly && doc ? doc : null
  const a = saved
    ? { goodsAmount: saved.goodsAmount, discount: saved.discount, supplierExpense: saved.supplierExpense, otherExpense: saved.otherExpense, payable: saved.totalAmount }
    : editor.amounts
  const showExpenses = saved ? saved.expenses.length > 0 : editor.expensesOn
  const canSeeDebt = useCan('supplier_debt:view')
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
  const hasItems = editor.items.length > 0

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
    <aside className='bg-card flex min-h-0 w-full flex-col rounded-md border lg:w-[24rem]'>
      <div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4'>
        <div className='space-y-2'>
          <Field label='Người nhập'>
            {readOnly ? <Value>{staff.find((u) => u.id === h.receiverId)?.fullName ?? '—'}</Value> : (
              <DocSearchSelect ariaLabel='Người nhập' placeholder='Chọn người nhập' emptyText='Không tìm thấy nhân viên'
                options={staff.map((u) => ({ value: u.id, label: u.fullName }))} value={h.receiverId}
                onChange={(receiverId) => editor.setHeader({ receiverId })} />
            )}
          </Field>
          <Field label='Ngày nhập'>
            {readOnly ? <Value>{formatDocDateTime(doc?.receiptDate)}</Value> : (
              <Input type='datetime-local' className='h-8' aria-label='Ngày nhập' value={h.receiptDate}
                onChange={(e) => e.target.value && editor.setHeader({ receiptDate: e.target.value })} />
            )}
          </Field>
          <Field label='Nhà cung cấp'>
            {readOnly ? <Value>{supplierOptions.find((o) => o.value === h.supplierId)?.label ?? '—'}</Value> : (
              <div className='flex items-center gap-1.5'>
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
          </Field>
        </div>

        <div className='space-y-2 border-t pt-3'>
          <Field label='Mã phiếu nhập'><Value>{doc?.code ?? <span className='text-muted-foreground font-normal'>Mã phiếu tự động</span>}</Value></Field>
          <Field label='Trạng thái'><Value>{GOODS_RECEIPT_STATUS_LABELS[doc?.status ?? 'draft']}</Value></Field>
          <Field label='Số hóa đơn đầu vào'>
            {readOnly ? <Value>{h.invoiceNo || '—'}</Value> : (
              <Input className='h-8' aria-label='Số hóa đơn đầu vào' maxLength={50} value={h.invoiceNo}
                onChange={(e) => editor.setHeader({ invoiceNo: e.target.value })} />
            )}
          </Field>
        </div>

        <div className='bg-muted/40 space-y-1 rounded-md border px-3 py-2.5'>
          <Row label={`Tổng tiền hàng (${editor.items.length})`}>{money(a.goodsAmount)}</Row>
          <Row label='Giảm giá'>
            <DiscountPopover valueType={h.discountType} value={h.discountValue} base={a.goodsAmount} ariaLabel='Giảm giá phiếu'
              disabled={readOnly} onChange={(discountType, discountValue) => editor.setHeader({ discountType, discountValue })}>
              <button type='button' className='underline decoration-dotted underline-offset-4'>{money(a.discount)}</button>
            </DiscountPopover>
          </Row>
          {showExpenses && (
            <Row label='Chi phí nhập trả NCC'><Link value={a.supplierExpense} disabled={readOnly} onClick={() => setExpenseKind('supplier')} /></Row>
          )}
          <div className='border-t pt-1'><Row label='Cần trả nhà cung cấp' strong>{money(a.payable)}</Row></div>
          {!readOnly && hasItems && (
            <>
              <Row label='Tiền trả nhà cung cấp (F8)'>
                <div ref={payRef}>
                  <MoneyInput className='h-8 w-36 text-end' aria-label='Tiền trả nhà cung cấp' placeholder='0'
                    value={editor.payNow || undefined} onChange={(v) => editor.setHeader({ payNow: v ?? 0 })} />
                </div>
              </Row>
              <Row label='Tính vào công nợ'>
                <span className={editor.payNow - a.payable < 0 ? 'text-destructive' : undefined}>{money(editor.payNow - a.payable)}</span>
              </Row>
            </>
          )}
          {editor.staleExpenses && (
            <p className='rounded-md bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-400'>
              Chi phí nhập sẽ bị bỏ khi lưu
            </p>
          )}
          {readOnly && doc?.status === 'confirmed' && canSeeDebt && (
            <>
              <Row label='Tiền đã trả NCC'>{money(doc.paidAmount)}</Row>
              <Row label='Còn nợ'><span className='text-destructive'>{money(doc.debtAmount)}</span></Row>
            </>
          )}
          {showExpenses && (
            <Row label='Chi phí nhập khác'><Link value={a.otherExpense} disabled={readOnly} onClick={() => setExpenseKind('other')} /></Row>
          )}
        </div>

        {readOnly ? (
          h.note && <p className='bg-muted/40 rounded-md px-3 py-2 text-sm whitespace-pre-wrap'>{h.note}</p>
        ) : (
          <Textarea rows={3} placeholder='Ghi chú' aria-label='Ghi chú' maxLength={500} className='resize-none'
            value={h.note} onChange={(e) => editor.setHeader({ note: e.target.value })} />
        )}
        {doc?.status === 'confirmed' && <DqgStatusBlock docType='stock_in' docId={doc.id} />}
      </div>
      <footer className='border-t px-4 py-3 empty:hidden'>{actions}</footer>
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
