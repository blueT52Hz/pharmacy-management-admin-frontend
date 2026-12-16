import { useState } from 'react'
import { Pencil, Plus, ScanBarcode } from 'lucide-react'
import type { InteractionWarning } from '@/api/contract'
import { useDrugSafetyNotes } from '@/api/hooks/use-drug-safety-notes'
import { useLiveStockByDrug } from '@/api/hooks/use-live-stock'
import { Button } from '@/components/ui/button'
import { summarizeDrugLine } from '../lib/line-interaction-summary'
import { posMoney } from '../lib/pos-format'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import type { PosSale } from '../lib/use-pos-sale'
import { CartLineRow } from './cart-line-row'
import { CustomerCombobox } from './customer-combobox'
import { CartLinesHeader } from './pos-line-parts'
import { InteractionDetailSheet, type DetailTarget } from './interaction-detail-sheet'
import { InteractionLineBadges } from './interaction-line-badges'
import { InteractionPanel } from './interaction-panel'
import { PosHealthDrafts } from './pos-health-drafts'
import { PosHealthPanel } from './pos-health-panel'
import { PosLineNoteInput } from './pos-line-note-input'

type Props = {
  sale: PosSale
  layout: 'normal' | 'quick'
  /** Mở hộp duyệt tương tác (các cặp, hoặc xác nhận kiểm tra thủ công). */
  onRequestApproval: (target: InteractionWarning[] | 'manual') => void
  /** Điện thoại: chuyển sang tab chọn hàng (dùng ở trạng thái giỏ trống). */
  onPickGoods?: () => void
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
export function CartPanel({ sale, layout, onRequestApproval, onPickGoods }: Props) {
  const note = useCartStore((s) => s.note)
  const setNote = useCartStore((s) => s.setNote)
  const customerId = useCartStore((s) => s.customerId)
  const setCustomerId = useCartStore((s) => s.setCustomerId)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const { lines, gate, allocation, canSell } = sale
  const [detail, setDetail] = useState<DetailTarget | null>(null)
  const notes = useDrugSafetyNotes(lines.map((l) => l.drugId))
  const detailNotes = detail ? notes.data?.get(detail.drugId) : undefined
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: liveStock } = useLiveStockByDrug(branchId)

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
            {/* Điện thoại không có phím tắt F3: chỉ đường theo bố cục (Bán thường chọn hàng ở tab bên cạnh, Bán nhanh có ô tìm ở trên). */}
            <span className='text-center max-md:hidden'>Chưa có hàng trong hoá đơn. Gõ tên, mã hoặc quét mã vạch ở ô tìm hàng (F3).</span>
            <span className='px-6 text-center md:hidden'>
              {layout === 'normal'
                ? 'Chưa có hàng trong hoá đơn.'
                : 'Chưa có hàng trong hoá đơn. Gõ tên, mã hoặc quét mã vạch ở ô tìm hàng phía trên.'}
            </span>
            {layout === 'normal' && onPickGoods && (
              <Button type='button' className='h-11 md:hidden' disabled={!canSell} onClick={onPickGoods}>
                <Plus className='size-4' /> Chọn hàng hoá
              </Button>
            )}
          </div>
        ) : (
          <>
            <CartLinesHeader layout={layout} />
            {/* Điện thoại, Bán thường: các mặt hàng gom thành MỘT bảng (tiêu đề cột + dòng kẻ ngang) thay vì mỗi hàng một thẻ. */}
            <div className={cn(layout === 'normal' && 'max-md:bg-card max-md:overflow-hidden max-md:rounded-lg max-md:border max-md:shadow-sm', 'space-y-2 max-md:space-y-0')}>
            {layout === 'normal' && (
              <div className='bg-muted/50 text-muted-foreground grid grid-cols-[minmax(0,1fr)_7rem_4.5rem] gap-x-1.5 px-3 py-1.5 text-xs font-medium md:hidden'>
                <span>Hàng hoá</span>
                <span className='text-center'>SL</span>
                <span className='text-end'>Thành tiền</span>
              </div>
            )}
            {groupLines(lines).map((g) => (
            <div
              key={g.drugId}
              className={cn(
                'bg-card rounded-lg border shadow-sm',
                layout === 'normal' && 'max-md:rounded-none max-md:border-0 max-md:border-t max-md:shadow-none',
                activeIndex !== null && g.indexes.includes(activeIndex) && 'border-primary max-md:bg-primary/5'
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
                  layout={layout}
                  onActivate={() => setActiveIndex(i)}
                  noteInFooter={k === g.indexes.length - 1}
                  sellableBaseQty={liveStock ? (liveStock.sellable.get(g.drugId) ?? 0) : undefined}
                />
              ))}
              <InteractionLineBadges
                note={<PosLineNoteInput index={g.indexes[g.indexes.length - 1]} disabled={!canSell} />}
                summary={summarizeDrugLine(g.drugId, gate.check, notes.data?.get(g.drugId), gate.isApproved)}
                prescription={sale.drugById.get(g.drugId)?.isPrescriptionOnly}
                onOpen={(tab) => setDetail({ drugId: g.drugId, tab })}
              />
            </div>
            ))}
            </div>
          </>
        )}
        <PosHealthPanel />
      </div>

      <InteractionPanel gate={gate} canSell={canSell} onRequestApproval={onRequestApproval} />
      <InteractionDetailSheet
        target={detail}
        onClose={() => setDetail(null)}
        sale={sale}
        notes={detailNotes}
        notesLoading={notes.isFetching && !detailNotes}
        notesFailed={notes.isError && !detailNotes}
        onApprove={(w) => onRequestApproval([w])}
      />

      {/* Khai bệnh sử ghim sát ô ghi chú: giỏ dài cũng không đẩy khối này ra khỏi màn. */}
      <PosHealthDrafts disabled={!canSell} />

      <div className='bg-card flex h-[78px] shrink-0 items-center gap-4 rounded-xl px-[15px] shadow-sm max-md:h-auto max-md:flex-wrap max-md:gap-x-3 max-md:gap-y-1 max-md:px-3 max-md:py-2'>
        <label className='text-muted-foreground flex min-w-0 flex-1 items-center gap-2 max-md:basis-full'>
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
            <span className='text-sm whitespace-nowrap max-md:ms-auto'>Tổng tiền hàng</span>
            <span className='w-32 text-end text-lg font-bold max-md:w-auto'>{posMoney(sale.subtotal)}</span>
          </>
        )}
      </div>
    </div>
  )
}
