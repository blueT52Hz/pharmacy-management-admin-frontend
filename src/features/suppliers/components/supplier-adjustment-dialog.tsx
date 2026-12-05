import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { SupplierListItem } from '@/api/contract'
import { useBranchDebt, useCreateDebtAdjustment } from '@/api/hooks/use-supplier-debt'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DateTimeInput } from '@/components/date-time-input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toLocalInput } from '@/lib/local-datetime-input'
import { vnLocalInputToIso } from '@/lib/vn-time'
import { MoneyInput } from './amount-input'
import { money } from './suppliers-columns'
import { docDateBounds, docDateIssue } from '@/lib/doc-date-window'
import { DebtBranchSelect } from './debt-branch-select'

/**
 * Điều chỉnh nợ (KiotViet): nhập "Giá trị nợ điều chỉnh" = số nợ mới; chiết khấu thanh toán cũng ghi ở đây.
 * Chế độ BE: điều chỉnh theo CHI NHÁNH đang chọn — nợ hiện tại lấy từ BE đúng chi nhánh đó (không lộ số chi nhánh khác)
 * và gửi lại làm `expectedDebtBefore`; mock giữ `supplier.currentDebt`.
 */
export function SupplierAdjustmentDialog({ open, onOpenChange, supplier }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  supplier: SupplierListItem
}) {
  // Chọn được cả chi nhánh ngừng hoạt động (M2) — mặc định chi nhánh đang làm việc.
  const [branchId, setBranchId] = useState<string | null>(null)
  const create = useCreateDebtAdjustment()
  const branchDebt = useBranchDebt(supplier.id, branchId, open)
  const beMode = isRealDomain('goods-receipt')
  // BE: chờ nợ chi nhánh tải xong mới cho nhập (tránh tính chênh lệch trên số khác).
  const currentDebt = beMode ? branchDebt.data : supplier.currentDebt
  const qc = useQueryClient()
  const [adjustedAt, setAdjustedAt] = useState('')
  const [debtAfter, setDebtAfter] = useState<number | undefined>()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    // Làm mới nợ hiện tại (prop từ danh sách) để "Chênh lệch" tính theo số mới nhất (M7).
    qc.invalidateQueries({ queryKey: ['suppliers'] })
    setAdjustedAt(toLocalInput(new Date().toISOString()))
    setBranchId(null)
    setDebtAfter(undefined)
    setNote('')
    setError(null)
  }, [open, qc])

  const delta = debtAfter === undefined || currentDebt === undefined ? 0 : debtAfter - currentDebt

  const dateIssue = docDateIssue(adjustedAt)
  const submit = async () => {
    if (debtAfter === undefined || !branchId || currentDebt === undefined || dateIssue) return
    if (!note.trim()) return setError('Nhập mô tả lý do điều chỉnh')
    try {
      const saved = await create.mutateAsync({
        supplierId: supplier.id, branchId, adjustedAt: vnLocalInputToIso(adjustedAt), debtAfter, note: note.trim(),
        expectedDebtBefore: beMode ? currentDebt : undefined,
      })
      // Báo đúng số server đã tính (nợ trước có thể khác số đang hiện nếu vừa có giao dịch khác).
      toast.success(`Đã điều chỉnh nợ ${money(saved.debtBefore)} → ${money(saved.debtAfter)} (${saved.code})`)
      onOpenChange(false)
    } catch (e) {
      const err = getApiError(e)
      if (err?.code === 'NO_CHANGE' || (beMode && err?.code === 'VALIDATION_ERROR')) setError(err.message)
      else if (err?.code === 'DEBT_CHANGED') {
        // Nợ chi nhánh vừa đổi: tải lại số mới để người dùng xem lại chênh lệch rồi bấm lại.
        setError(err.message)
        branchDebt.refetch()
      } else toast.error(err?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Điều chỉnh</DialogTitle>
          <DialogDescription>
            {supplier.name} · Nợ cần trả hiện tại: <span className='text-foreground font-semibold'>{currentDebt === undefined ? '…' : money(currentDebt)}</span>
          </DialogDescription>
        </DialogHeader>
        <div className='space-y-3'>
          <div className='space-y-1.5'>
            <Label htmlFor='adj-at'>Ngày điều chỉnh</Label>
            {/* BE 19/11 (L9): lùi tối đa 7 ngày, không ở tương lai. */}
            <DateTimeInput id='adj-at' className='w-full' {...docDateBounds()} value={adjustedAt} onChange={setAdjustedAt} />
            {dateIssue && <p className='text-destructive text-xs'>{dateIssue}</p>}
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='adj-branch'>Chi nhánh</Label>
            <DebtBranchSelect id='adj-branch' value={branchId} onChange={(id) => { setBranchId(id); setDebtAfter(undefined); setError(null) }} />
          </div>
          <div className='space-y-1.5'>
            <Label>Giá trị nợ điều chỉnh</Label>
            <MoneyInput className='h-9' aria-label='Giá trị nợ điều chỉnh' placeholder='Nợ mới' value={debtAfter}
              onChange={(v) => { setDebtAfter(v); setError(null) }} />
            {debtAfter !== undefined && currentDebt !== undefined && (
              <p className='text-muted-foreground text-xs'>
                Chênh lệch: <span className={delta < 0 ? 'text-emerald-600' : 'text-destructive'}>{delta > 0 ? '+' : ''}{money(delta)}</span>
              </p>
            )}
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='adj-note'>Mô tả <span className='text-destructive'>*</span></Label>
            <Textarea id='adj-note' rows={2} placeholder='Vd: Chiết khấu thanh toán tháng 10, đối chiếu công nợ…' value={note}
              onChange={(e) => { setNote(e.target.value); setError(null) }} />
          </div>
          {error && <p className='text-destructive text-sm'>{error}</p>}
        </div>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button disabled={debtAfter === undefined || currentDebt === undefined || !adjustedAt || !!dateIssue || !branchId || create.isPending} onClick={submit}>Điều chỉnh</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
