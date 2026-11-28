import { useMemo, useState } from 'react'
import { useStock } from '@/api/hooks/use-stock'
import { isExpired } from '@/lib/expiry'
import { containsVi } from '@/lib/text'
import { formatIsoDate } from '@/lib/format-display'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DateInput } from '@/components/date-input'
import { Input } from '@/components/ui/input'
import { DocQtyInput } from '@/components/stock-doc/doc-qty-input'
import { lotIssue, newKey, type LotDraft } from './goods-receipt-draft'

/** "Nhập lô, hạn sử dụng": thêm hoặc sửa một lô (Lô, NSX, HSD, Số lượng). */
export function LotFormDialog({ open, onOpenChange, initial, defaultQty = 1, drugName, takenNumbers, onSubmit }: {
  open: boolean
  drugName: string
  onOpenChange: (v: boolean) => void
  initial?: LotDraft
  /** SL gợi ý cho lô mới (phần SL dòng chưa chia vào lô) — không dùng khi sửa lô. */
  defaultQty?: number
  /** Số lô đã có trên dòng (trừ chính lô đang sửa) — chặn trùng. */
  takenNumbers: string[]
  onSubmit: (lot: LotDraft) => void
}) {
  const [lot, setLot] = useState<LotDraft>(initial ?? { key: newKey(), lotNumber: '', mfgDate: '', expDate: '', qty: defaultQty })
  const [err, setErr] = useState<string | null>(null)
  const set = (p: Partial<LotDraft>) => {
    setErr(null)
    setLot((l) => ({ ...l, ...p }))
  }
  const norm = (s: string) => s.trim().toLowerCase()
  const submit = () => {
    const issue = lotIssue(lot) ?? (takenNumbers.some((n) => norm(n) === norm(lot.lotNumber)) ? 'Lô này đã có trên dòng hàng' : null)
    if (issue) return setErr(issue)
    onSubmit({ ...lot, lotNumber: lot.lotNumber.trim() })
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{initial ? 'Sửa lô' : 'Thêm lô'} — {drugName}</DialogTitle>
          <DialogDescription className='sr-only'>Nhập số lô, ngày sản xuất, hạn sử dụng và số lượng của lô.</DialogDescription>
        </DialogHeader>
        <div className='grid grid-cols-[6rem_1fr] items-center gap-2 text-sm'>
          <span className='text-muted-foreground'>Lô</span>
          <Input autoFocus value={lot.lotNumber} maxLength={50} onChange={(e) => set({ lotNumber: e.target.value })} />
          <span className='text-muted-foreground'>Ngày SX</span>
          <DateInput value={lot.mfgDate} onChange={(v) => set({ mfgDate: v })} />
          <span className='text-muted-foreground'>Hạn sử dụng</span>
          <DateInput value={lot.expDate} onChange={(v) => set({ expDate: v })} />
          <span className='text-muted-foreground'>Số lượng</span>
          <DocQtyInput inputKey={lot.key} ariaLabel='Số lượng lô' emptyHint={false} placeholder='0' zeroAsEmpty className='ms-0 w-full' value={String(lot.qty)}
            onChange={(v) => set({ qty: Number(v || 0) })} />
        </div>
        {err && <p className='text-destructive text-sm'>{err}</p>}
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button onClick={submit}>{initial ? 'Lưu' : 'Thêm'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** "Chọn lô": lô đã có của thuốc ở chi nhánh (Lô – HSD – Tồn), nhập SL cho lô muốn nhập thêm. */
export function PickLotDialog({ open, onOpenChange, branchId, drugId, drugName, takenNumbers, onSubmit }: {
  open: boolean
  drugName: string
  onOpenChange: (v: boolean) => void
  branchId: string | null
  drugId: string
  takenNumbers: string[]
  onSubmit: (lots: LotDraft[]) => void
}) {
  const { data: rows = [] } = useStock({ branchId })
  const [q, setQ] = useState('')
  const [qty, setQty] = useState<Record<string, string>>({})
  const lots = useMemo(
    // Lô hết hạn / thiếu ngày sẽ bị từ chối khi Hoàn thành → không cho chọn.
    () => rows.filter((r) => r.drugId === drugId && r.lot.lotNumber.trim() && r.lot.mfgDate && r.lot.expDate && !isExpired(r.lot.expDate) && !takenNumbers.some((n) => n.trim().toLowerCase() === r.lot.lotNumber.trim().toLowerCase()))
      .sort((a, b) => a.lot.expDate.localeCompare(b.lot.expDate)),
    [rows, drugId, takenNumbers]
  )
  const shown = lots.filter((r) => !q || containsVi(`${r.lot.lotNumber} ${r.lot.expDate}`, q))
  const submit = () => {
    const seen = new Set<string>()
    onSubmit(
      lots.filter((r) => Number(qty[r.lot.id] || 0) > 0).filter((r) => {
        // Hai lô tồn trùng số lô: chỉ lấy lô đầu có SL > 0.
        const k = r.lot.lotNumber.trim().toLowerCase()
        if (seen.has(k)) return false
        seen.add(k)
        return true
      }).map((r) => ({
        key: newKey(), lotNumber: r.lot.lotNumber, mfgDate: r.lot.mfgDate, expDate: r.lot.expDate, qty: Number(qty[r.lot.id]),
      }))
    )
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Chọn lô — {drugName}</DialogTitle>
          <DialogDescription className='sr-only'>Chọn các lô đã có của thuốc và nhập số lượng nhập thêm.</DialogDescription>
        </DialogHeader>
        <Input placeholder='Tìm lô, hạn sử dụng' value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className='max-h-80 space-y-1 overflow-y-auto text-sm'>
          {shown.length === 0 && <li className='text-muted-foreground py-6 text-center'>Không có lô nào</li>}
          {shown.map((r) => (
            <li key={r.lot.id} className='flex items-center justify-between gap-2 rounded px-2 py-1.5 hover:bg-muted/50'>
              <span>
                <span className='font-medium'>{r.lot.lotNumber}</span> – {formatIsoDate(r.lot.expDate)} – Tồn {r.qtyOnHand.toLocaleString('vi-VN')} {r.baseUnitName}
              </span>
              <DocQtyInput inputKey={r.lot.id} ariaLabel={`SL nhập lô ${r.lot.lotNumber}`} emptyHint={false} placeholder='0'
                value={qty[r.lot.id] ?? ''} onChange={(v) => setQty((m) => ({ ...m, [r.lot.id]: v }))} />
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button onClick={submit}>Xong</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
