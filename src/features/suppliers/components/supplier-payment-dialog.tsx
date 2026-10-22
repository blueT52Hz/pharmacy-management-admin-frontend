import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  SUPPLIER_PAYMENT_METHOD_LABELS, supplierPaymentMethodSchema, type OpenReceipt, type SupplierListItem, type SupplierPaymentMethod,
} from '@/api/contract'
import { useAllocateSupplierPayment, useCreateSupplierPayment, useOpenReceipts } from '@/api/hooks/use-supplier-debt'
import { isRealDomain } from '@/api/real-domains'
import { BeMissingNote } from '@/components/be-missing'
import { fifoAllocate } from '@/lib/fifo-allocate'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { toLocalInput } from '@/lib/local-datetime-input'
import { MoneyInput } from './amount-input'
import { SupplierPaymentAllocationTable } from './supplier-payment-allocation-table'
import { money } from './suppliers-columns'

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
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: openData, isLoading, refetch } = useOpenReceipts(supplier.id, open)
  const rows = openData?.items ?? EMPTY
  const create = useCreateSupplierPayment()
  const allocate = useAllocateSupplierPayment()
  // Chế độ BE: không có phiếu chi → hình thức/thời gian/ghi chú/chi nhánh khoá, chỉ ghi paidAmount từng phiếu nhập.
  const beMode = isRealDomain('goods-receipt')
  const qc = useQueryClient()
  const [paidAt, setPaidAt] = useState('')
  const [method, setMethod] = useState<SupplierPaymentMethod>('cash')
  const [note, setNote] = useState('')
  const [amounts, setAmounts] = useState<Record<string, number | undefined>>({})
  const [capped, setCapped] = useState(false)

  useEffect(() => {
    if (!open) return
    setPaidAt(toLocalInput(new Date().toISOString()))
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

  /** Chế độ BE: ghi từng phiếu (R13); báo rõ phiếu đã ghi / lỗi, chỉ đóng dialog khi không lỗi. */
  const submitBe = async () => {
    const allocations = rows.filter((r) => (amounts[r.id] ?? 0) > 0).map((r) => ({ receiptId: r.id, amount: amounts[r.id]! }))
    try {
      const { done, failed } = await allocate.mutateAsync(allocations)
      if (done.length > 0) toast.success(`Đã ghi thanh toán ${done.length} phiếu: ${done.join(', ')}`)
      if (failed.length === 0) return onOpenChange(false)
      toast.error(`Lỗi ${failed.length} phiếu: ${failed.slice(0, 3).map((f) => `${f.code} (${f.message})`).join('; ')}${failed.length > 3 ? '…' : ''}`)
      // Tải lại số còn nợ để rải lại phần chưa ghi.
      setAmounts({})
      refetch()
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  const submit = async () => {
    if (beMode) return submitBe()
    if (!branchId) return
    try {
      const saved = await create.mutateAsync({
        supplierId: supplier.id,
        branchId,
        paidAt: new Date(paidAt).toISOString(),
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
      if (err?.code === 'ALLOCATION_EXCEEDS_DEBT' || err?.code === 'EXCEEDS_SUPPLIER_DEBT') {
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
            <Input id='pay-at' type='datetime-local' max={toLocalInput(new Date().toISOString())} value={paidAt} disabled={beMode} onChange={(e) => setPaidAt(e.target.value)} />
            {beMode && <BeMissingNote />}
          </div>
          <div className='space-y-1.5'>
            <Label>Phương thức thanh toán</Label>
            <Select value={method} disabled={beMode} onValueChange={(v) => setMethod(v as SupplierPaymentMethod)}>
              <SelectTrigger className='w-full'><SelectValue /></SelectTrigger>
              <SelectContent>
                {supplierPaymentMethodSchema.options.map((m) => (
                  <SelectItem key={m} value={m}>{SUPPLIER_PAYMENT_METHOD_LABELS[m]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {beMode && <BeMissingNote />}
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='pay-amount'>Số tiền</Label>
            <MoneyInput className='h-9' aria-label='Số tiền' placeholder='0' value={total || undefined} onChange={spread} />
            {capped && <p className='text-amber-600 text-xs'>Chỉ còn nợ {money(maxPay)} — đã điền tối đa</p>}
            {!capped && overDebt && <p className='text-destructive text-xs'>Tổng trả vượt mức tối đa {money(maxPay)}</p>}
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='pay-note'>Ghi chú</Label>
            <Textarea id='pay-note' rows={1} placeholder='Nhập ghi chú' value={note} disabled={beMode} onChange={(e) => setNote(e.target.value)} />
            {beMode && <BeMissingNote />}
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
          <Button variant='outline' onClick={() => onOpenChange(false)}>Bỏ qua</Button>
          <Button disabled={total <= 0 || overRow || overDebt || (!beMode && (!paidAt || !branchId)) || create.isPending || allocate.isPending} onClick={submit}>
            {beMode ? 'Ghi thanh toán' : 'Tạo phiếu chi'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
