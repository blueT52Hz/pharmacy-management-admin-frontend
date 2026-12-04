import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  SUPPLIER_PAYMENT_METHOD_LABELS, supplierPaymentMethodSchema, type OpenReceipt, type SupplierListItem, type SupplierPaymentMethod,
} from '@/api/contract'
import { useCreateSupplierPayment, useOpenReceipts } from '@/api/hooks/use-supplier-debt'
import { fifoAllocate } from '@/lib/fifo-allocate'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DateTimeInput } from '@/components/date-time-input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { toLocalInput } from '@/lib/local-datetime-input'
import { vnLocalInputToIso } from '@/lib/vn-time'
import { MoneyInput } from './amount-input'
import { SupplierPaymentAllocationTable } from './supplier-payment-allocation-table'
import { money } from './suppliers-columns'
import { docDateBounds, docDateIssue } from '@/lib/doc-date-window'
import { DebtBranchSelect } from './debt-branch-select'

const EMPTY: OpenReceipt[] = []

/**
 * Thanh toán NCC (KiotViet): gõ Số tiền → tự rải vào phiếu cũ trước; sửa từng dòng → Số tiền = tổng dòng.
 * Phiếu chi ghi ở chi nhánh đang chọn (header); phân bổ được vào phiếu nợ mọi chi nhánh user xem được.
 */
export function SupplierPaymentDialog({ open, onOpenChange, supplier }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  supplier: SupplierListItem
}) {
  // Chọn được cả chi nhánh ngừng hoạt động (M2) — mặc định chi nhánh đang làm việc.
  const [branchId, setBranchId] = useState<string | null>(null)
  const { data: openData, isLoading, refetch } = useOpenReceipts(supplier.id, open)
  const rows = openData?.items ?? EMPTY
  const create = useCreateSupplierPayment()
  const qc = useQueryClient()
  const [paidAt, setPaidAt] = useState('')
  const [method, setMethod] = useState<SupplierPaymentMethod>('cash')
  const [note, setNote] = useState('')
  const [amounts, setAmounts] = useState<Record<string, number | undefined>>({})
  const [capped, setCapped] = useState(false)

  useEffect(() => {
    if (!open) return
    setPaidAt(toLocalInput(new Date().toISOString()))
    setBranchId(null)
    setMethod('cash')
    setNote('')
    setAmounts({})
    setCapped(false)
  }, [open])

  // Trả tối đa do server tính (Σ còn nợ phiếu, nợ trong phạm vi, nợ toàn chuỗi đã điều chỉnh) — cùng quy tắc khi lưu.
  const maxPay = openData?.payCap ?? 0
  const total = rows.reduce((s, r) => s + (amounts[r.id] ?? 0), 0)
  const overRow = rows.some((r) => (amounts[r.id] ?? 0) > r.remaining)
  const overDebt = total > maxPay + 0.0001

  /** Gõ tổng → rải lại từ đầu; quá mức trả tối đa thì chặn ở đó và báo. */
  const spread = (v?: number) => {
    const want = v ?? 0
    setCapped(want > maxPay)
    const parts = fifoAllocate(Math.min(want, maxPay), rows.map((r) => r.remaining))
    setAmounts(Object.fromEntries(rows.map((r, i) => [r.id, parts[i] || undefined])))
  }

  const dateIssue = docDateIssue(paidAt)
  const submit = async () => {
    if (!branchId || dateIssue) return
    try {
      const saved = await create.mutateAsync({
        supplierId: supplier.id,
        branchId,
        paidAt: vnLocalInputToIso(paidAt),
        method,
        note: note.trim(),
        allocations: rows.filter((r) => (amounts[r.id] ?? 0) > 0).map((r) => ({ receiptId: r.id, amount: amounts[r.id]! })),
      })
      toast.success(`Đã tạo phiếu chi ${saved.code}`)
      onOpenChange(false)
    } catch (e) {
      const err = getApiError(e)
      toast.error(err?.message ?? 'Đã có lỗi xảy ra!')
      // Có người vừa trả phiếu → tải lại số còn nợ, rải lại từ đầu.
      // Mock: ALLOCATION_EXCEEDS_DEBT / EXCEEDS_SUPPLIER_DEBT; BE: 1714 DEBT_EXCEEDED (message nêu mã phiếu + số còn nợ).
      if (err?.code === 'ALLOCATION_EXCEEDS_DEBT' || err?.code === 'EXCEEDS_SUPPLIER_DEBT' || err?.code === 'DEBT_EXCEEDED') {
        setAmounts({})
        refetch()
        // Nợ hiện tại (prop từ danh sách) cũng có thể đã đổi → làm mới để mức trả tối đa đúng.
        qc.invalidateQueries({ queryKey: ['suppliers'] })
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle>Thanh toán · {supplier.name}</DialogTitle>
          <DialogDescription>Nợ hiện tại: <span className='text-foreground font-semibold'>{money(supplier.currentDebt)}</span></DialogDescription>
        </DialogHeader>
        <div className='grid gap-4 sm:grid-cols-2'>
          <div className='space-y-1.5'>
            <Label htmlFor='pay-at'>Thời gian</Label>
            {/* BE 19/11 (L9): lùi tối đa 7 ngày, không ở tương lai. */}
            <DateTimeInput id='pay-at' className='w-full' {...docDateBounds()} value={paidAt} onChange={setPaidAt} />
            {dateIssue && <p className='text-destructive text-xs'>{dateIssue}</p>}
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='pay-branch'>Chi nhánh chi</Label>
            <DebtBranchSelect id='pay-branch' value={branchId} onChange={setBranchId} />
          </div>
          <div className='space-y-1.5'>
            <Label>Phương thức thanh toán</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as SupplierPaymentMethod)}>
              <SelectTrigger className='w-full'><SelectValue /></SelectTrigger>
              <SelectContent>
                {supplierPaymentMethodSchema.options.map((m) => (
                  <SelectItem key={m} value={m}>{SUPPLIER_PAYMENT_METHOD_LABELS[m]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='pay-amount'>Số tiền</Label>
            <MoneyInput id='pay-amount' className='h-9' aria-label='Số tiền' emptyValue={0} value={total} onChange={spread} />
            {capped && <p className='text-amber-600 text-xs'>Chỉ còn nợ {money(maxPay)} — đã điền tối đa</p>}
            {!capped && overDebt && <p className='text-destructive text-xs'>Tổng trả vượt mức tối đa {money(maxPay)}</p>}
          </div>
          <div className='space-y-1.5 sm:col-span-2'>
            <Label htmlFor='pay-note'>Ghi chú</Label>
            <Textarea id='pay-note' rows={1} placeholder='Nhập ghi chú' value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <p className='text-sm font-semibold'>Phân bổ vào phiếu nhập</p>
        {isLoading ? (
          <p className='text-muted-foreground py-6 text-center text-sm'>Đang tải phiếu còn nợ…</p>
        ) : (
          <SupplierPaymentAllocationTable rows={rows} amounts={amounts} onChange={(id, v) => { setCapped(false); setAmounts((a) => ({ ...a, [id]: v })) }} />
        )}
        <DialogFooter className='items-center gap-2'>
          <span className='text-muted-foreground me-auto text-sm'>
            Tổng trả: <span className='text-foreground font-semibold tabular-nums'>{money(total)}</span> · Nợ còn lại:{' '}
            <span className='text-foreground font-semibold tabular-nums'>{money(Math.max(0, supplier.currentDebt - total))}</span>
          </span>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button disabled={total <= 0 || overRow || overDebt || !paidAt || !!dateIssue || !branchId || create.isPending} onClick={submit}>
            Tạo phiếu chi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
