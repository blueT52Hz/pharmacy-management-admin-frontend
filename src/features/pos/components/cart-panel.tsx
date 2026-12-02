import { useState } from 'react'
import { Pencil, ScanBarcode } from 'lucide-react'
import { posMoney } from '../lib/pos-format'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart-store'
import type { PosSale } from '../lib/use-pos-sale'
import { CartLineRow } from './cart-line-row'
import { CustomerCombobox } from './customer-combobox'
import { CartLinesHeader } from './pos-line-parts'
import { InteractionPanel } from './interaction-panel'
import { PosHealthDrafts } from './pos-health-drafts'
import { PosHealthPanel } from './pos-health-panel'

type Props = {
  sale: PosSale
  layout: 'normal' | 'quick'
  onOpenOverride: () => void
}

/**
 * Gom dòng theo mặt hàng: dòng con (nút ＋) nằm chung thẻ với dòng đầu của hàng đó.
 * Hàng thêm sau nằm TRÊN (KiotViet), STT đếm theo thứ tự thêm.
 */
function groupLines(lines: { drugId: string }[]) {
  const groups: { drugId: string; indexes: number[] }[] = []
  lines.forEach((l, i) => {
    const g = groups.find((x) => x.drugId === l.drugId)
    if (g) g.indexes.push(i)
    else groups.push({ drugId: l.drugId, indexes: [i] })
  })
  return groups.map((g, n) => ({ ...g, stt: n + 1 })).reverse()
}

/** Cột trái màn bán: các dòng hoá đơn đang mở + ghi chú (+ tổng tiền hàng ở Bán thường). */
export function CartPanel({ sale, layout, onOpenOverride }: Props) {
  const note = useCartStore((s) => s.note)
  const setNote = useCartStore((s) => s.setNote)
  const customerId = useCartStore((s) => s.customerId)
  const setCustomerId = useCartStore((s) => s.setCustomerId)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const { lines, gate, allocation, canSell } = sale

  return (
    <div className='flex h-full min-h-0 flex-col gap-3'>
      {/* Bán thường: khách thuộc về hoá đơn nên nằm đầu giỏ. Bán nhanh: ô này ở khung thanh toán bên phải. */}
      {layout === 'normal' && (
        <div data-pos-customer data-tour='pos-customer' className='shrink-0'>
          <CustomerCombobox value={customerId} onChange={setCustomerId} disabled={!canSell} />
        </div>
      )}
      <div className='min-h-0 flex-1 space-y-2 overflow-y-auto p-px pe-1'>
        {lines.length === 0 ? (
          <div className='text-muted-foreground flex h-full flex-col items-center justify-center gap-2 text-sm'>
            <ScanBarcode className='size-10 opacity-40' />
            Chưa có hàng trong hoá đơn. Gõ tên, mã hoặc quét mã vạch ở ô tìm hàng (F3).
          </div>
        ) : (
          <>
            <CartLinesHeader layout={layout} />
            {groupLines(lines).map((g) => (
            <div
              key={g.drugId}
              className={cn(
                'bg-card rounded-lg border shadow-sm',
                activeIndex !== null && g.indexes.includes(activeIndex) && 'border-primary'
              )}
            >
              {g.indexes.map((i, k) => (
                <CartLineRow
                  key={`${i}-${lines[i].unitId}`}
                  index={i}
                  stt={k === 0 ? g.stt : undefined}
                  line={lines[i]}
                  drug={sale.drugById.get(lines[i].drugId)}
                  units={sale.units}
                  // preview theo đúng thứ tự dòng đã gửi lên.
                  preview={allocation.previews?.[i]}
                  showHint={!allocation.error}
                  disabled={!canSell}
                  book={sale.book}
                  layout={layout}
                  active={activeIndex === i}
                  onActivate={() => setActiveIndex(i)}
                />
              ))}
            </div>
            ))}
          </>
        )}
        <InteractionPanel
          check={gate.check}
          canSell={canSell}
          override={gate.override}
          onOpenOverride={onOpenOverride}
          manualConfirmed={gate.manualConfirmed}
          onManualConfirmedChange={gate.setManualConfirmed}
          realMode={gate.realMode}
        />
        <PosHealthPanel />
      </div>

      {/* Khai bệnh sử ghim sát ô ghi chú: giỏ dài cũng không đẩy khối này ra khỏi màn. */}
      <PosHealthDrafts disabled={!canSell} />

      <div className='bg-card flex h-[78px] shrink-0 items-center gap-4 rounded-xl px-[15px] shadow-sm'>
        <label className='text-muted-foreground flex min-w-0 flex-1 items-center gap-2'>
          <Pencil className='size-4 shrink-0' />
          <input
            className='placeholder:text-muted-foreground text-foreground min-w-0 flex-1 bg-transparent text-sm outline-none'
            placeholder='Ghi chú đơn hàng'
            value={note ?? ''}
            disabled={!canSell}
            onChange={(e) => setNote(e.target.value || undefined)}
          />
        </label>
        {/* Bán nhanh: tổng tiền đã ở khung thanh toán bên phải, KiotViet không lặp lại ở đây. */}
        {layout === 'normal' && (
          <>
            <span className='text-muted-foreground text-sm whitespace-nowrap'>
              Tổng SL: <span className='text-foreground font-medium tabular-nums'>{sale.totalQty}</span>
            </span>
            <span className='text-sm'>Tổng tiền hàng</span>
            <span className='w-32 text-end text-lg font-bold'>{posMoney(sale.subtotal)}</span>
          </>
        )}
      </div>
    </div>
  )
}
