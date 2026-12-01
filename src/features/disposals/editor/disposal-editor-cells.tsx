import type { ReactNode } from 'react'
import { Minus, Pencil, Plus } from 'lucide-react'
import { isNoExpiry } from '@/lib/default-lot'
import { EXPIRY_BADGE_CLASS, EXPIRY_LABELS, expiryStatus, isExpired } from '@/lib/expiry'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Textarea } from '@/components/ui/textarea'
import { ITEM_NOTE_MAX } from '@/components/stock-doc/doc-excel'
import type { LotGroup } from '@/components/stock-doc/stock-doc-lot-groups'
import { money } from '../components/disposals-columns'

/** Badge hạn dùng cho lô: chỉ hiện khi hết hạn / cận hạn (≤ 60 ngày) — lô cần huỷ nổi bật. Lô ngầm (HSD 9999) bỏ qua. */
export function ExpiryBadge({ expDate }: { expDate: string }) {
  if (isNoExpiry(expDate)) return null
  const st = expiryStatus(expDate)
  if (st === 'ok' || st === 'info') return null
  return (
    <span className={cn('ms-1.5 rounded border px-1.5 py-0.5 text-xs font-medium', EXPIRY_BADGE_CLASS[st])}>
      {EXPIRY_LABELS[st]}
    </span>
  )
}

/** Tooltip ô SL tổng (KiotViet "Tồn: 50 - KH đặt: 0"): tổng tồn các lô, tách phần đã hết hạn. */
export function stockTitle(g: LotGroup): string | undefined {
  if (g.lots.some((l) => l.onHand === null)) return undefined // chỉ xem: không có tồn
  const total = g.lots.reduce((s, l) => s + (l.onHand ?? 0), 0)
  const expired = g.lots.filter((l) => isExpired(l.expDate)).reduce((s, l) => s + (l.onHand ?? 0), 0)
  return expired ? `Tồn: ${money(total)} (hết hạn: ${money(expired)})` : `Tồn: ${money(total)}`
}

/** Ô SL kèm nút − / + như KiotViet. Mỗi lần ±1 rồi để caller rải lại theo lô; không xuống dưới 0. */
export function QtyStepper({ value, label, onChange, children }: {
  value: number
  label: string
  onChange: (v: string) => void
  children: ReactNode
}) {
  return (
    <div className='flex items-center justify-end gap-0.5'>
      <Button type='button' variant='ghost' size='icon' className='text-muted-foreground size-6' tabIndex={-1}
        aria-label={`Giảm ${label}`} disabled={value <= 0} onClick={() => onChange(String(Math.max(0, value - 1)))}>
        <Minus className='size-3.5' />
      </Button>
      {children}
      <Button type='button' variant='ghost' size='icon' className='text-muted-foreground size-6' tabIndex={-1}
        aria-label={`Tăng ${label}`} onClick={() => onChange(String(value + 1))}>
        <Plus className='size-3.5' />
      </Button>
    </div>
  )
}

/** Ghi chú dòng hàng dưới tên thuốc (KiotViet "Ghi chú..." + bút). Sửa trực tiếp, lưu cùng phiếu. */
export function ItemNoteCell({ note, readOnly, drugName, onChange }: {
  note: string | undefined
  readOnly: boolean
  drugName: string
  onChange: (v: string) => void
}) {
  if (readOnly) return note ? <p className='text-muted-foreground mt-0.5 text-xs whitespace-pre-wrap'>{note}</p> : null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type='button' aria-label={`Ghi chú cho ${drugName}`}
          className='text-muted-foreground hover:text-foreground mt-0.5 flex max-w-full items-center gap-1 text-start text-xs'>
          <span className={cn('truncate', !note && 'italic')}>{note || 'Ghi chú...'}</span>
          <Pencil className='size-3 shrink-0' />
        </button>
      </PopoverTrigger>
      <PopoverContent align='start' className='w-72 p-2'>
        <Textarea autoFocus rows={3} maxLength={ITEM_NOTE_MAX} className='resize-none text-sm' placeholder='Ghi chú cho hàng này'
          aria-label={`Ghi chú cho ${drugName}`} value={note ?? ''} onChange={(e) => onChange(e.target.value)} />
      </PopoverContent>
    </Popover>
  )
}
