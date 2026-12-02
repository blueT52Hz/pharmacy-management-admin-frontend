import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { AllocationPreview, DrugWithUnits, Unit } from '@/api/contract'
import type { PriceBookRef } from '@/lib/pricing'
import { formatQuantity } from '@/lib/unit-conversion'
import { cn } from '@/lib/utils'
import { isRealDomain } from '@/api/real-domains'
import { useCartStore, type CartLine } from '@/stores/cart-store'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { linePrice } from '../lib/cart-subtotal'
import { posMoney } from '../lib/pos-format'
import { AllocationHint } from './allocation-hint'
import { PosDrugDetailDialog } from './pos-drug-detail-dialog'
import { CART_COL, PosLineActions, PosQtyStepper } from './pos-line-parts'
import { PosForWhomPicker } from './pos-for-whom-chips'
import { PosLinePricePopover } from './pos-line-price-popover'
import { forWhomSupported } from '../lib/use-pos-health-context'


type Props = {
  /** Vị trí dòng trong giỏ (store). */
  index: number
  /** STT hiển thị; undefined = dòng con (nút ＋) của mặt hàng phía trên. */
  stt?: number
  line: CartLine
  drug?: DrugWithUnits
  units: Unit[]
  preview?: AllocationPreview
  showHint: boolean
  disabled?: boolean
  book?: PriceBookRef & { name: string }
  /** 'normal' (Bán thường): 2 hàng/dòng; 'quick' (Bán nhanh): 1 hàng/dòng. */
  layout: 'normal' | 'quick'
  active: boolean
  onActivate: () => void
}

/** Một dòng hoá đơn kiểu KiotViet: STT · xoá · mã · tên · SL · đơn giá · thành tiền · ＋ · ⋮ */
export function CartLineRow({ index, stt, line, drug, units, preview, showHint, disabled, book, layout, active, onActivate }: Props) {
  const updateLine = useCartStore((s) => s.updateLine)
  const removeLine = useCartStore((s) => s.removeLine)
  const addLine = useCartStore((s) => s.addLine)
  const [noteOpen, setNoteOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)

  // Đang chọn một chip "Mua cho": chạm vùng trống của dòng thì gán / bỏ gán người đó (bỏ qua chạm vào nút, ô nhập, ô chọn).
  const brush = useCartStore((s) => s.forWhomBrush)
  const handleRowClick = (e: React.MouseEvent<HTMLDivElement>) => {
    onActivate()
    const t = e.target as HTMLElement
    if (!brush || disabled || !forWhomSupported() || !e.currentTarget.contains(t)) return
    if (t.closest('button,input,select,textarea,a,[role=combobox],[role=option]')) return
    updateLine(index, { forWhom: line.forWhom === brush ? undefined : brush })
  }

  const sub = stt === undefined
  const sellable = (drug?.conversions ?? []).filter((c) => c.allowLooseSale)
  const p = linePrice(drug, line, book)
  const formatQty = (base: number) =>
    drug ? formatQuantity(base, drug.conversions, units, drug.baseUnitId) : String(base)

  const trash = (
    <button type='button' aria-label='Xoá hàng hóa' disabled={disabled} onClick={() => removeLine(index)}
      className={cn('text-muted-foreground hover:text-destructive shrink-0 disabled:opacity-40', CART_COL.trash)}>
      <Trash2 className='size-[18px]' />
    </button>
  )
  const badges = (
    <>
      {drug?.isPrescriptionOnly && <Badge variant='secondary'>Kê đơn</Badge>}
      {drug?.isControlled && <Badge variant='destructive'>Kiểm soát</Badge>}
    </>
  )
  const name = !sub && (
    <div className='flex min-w-0 flex-1 flex-wrap items-center gap-1.5'>
      <span className='truncate'>{drug?.name ?? '(thuốc đã xoá)'}</span>
      {badges}
    </div>
  )
  const unit = sellable.length > 1 ? (
    <Select value={line.unitId} disabled={disabled}
      // Đổi đơn vị thì giá sửa tay không còn đúng → về giá bảng.
      onValueChange={(unitId) => updateLine(index, { unitId, salePrice: undefined })}>
      <SelectTrigger size='sm' className={cn('shrink-0', CART_COL.unit)} aria-label='Đơn vị'><SelectValue /></SelectTrigger>
      <SelectContent>
        {sellable.map((c) => (
          <SelectItem key={c.unitId} value={c.unitId}>{units.find((u) => u.id === c.unitId)?.name ?? '?'}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  ) : (
    // Một đơn vị: ô tĩnh cùng khung với ô chọn để cột ĐVT giữa các dòng đồng nhất.
    <span className={cn('border-input bg-muted/40 text-muted-foreground flex h-8 shrink-0 items-center rounded-md border px-3 text-sm', CART_COL.unit)}>
      <span className='truncate'>{units.find((u) => u.id === line.unitId)?.name}</span>
    </span>
  )
  const qty = (
    <PosQtyStepper qty={line.qty} showSteppers={active} disabled={disabled} onChange={(n) => updateLine(index, { qty: n })} />
  )
  // BE: giá dòng theo bảng giá BE, không sửa/giảm tay (BE chỉ nhận đơn vị + số lượng; lỗi bảo mật #6).
  const price = isRealDomain('sales-order') ? (
    <span className={cn('shrink-0 text-end text-sm tabular-nums', CART_COL.price)}>{posMoney(p.price)}</span>
  ) : (
    <PosLinePricePopover listPrice={p.listPrice} price={p.price} disabled={disabled || p.blocked}
      onChange={(salePrice) => updateLine(index, { salePrice })} />
  )
  const amount = <span className={cn('shrink-0 text-end font-semibold tabular-nums', CART_COL.amount)}>{posMoney(line.qty * p.price)}</span>
  const actions = (
    <PosLineActions disabled={disabled}
      onAddSubLine={() => addLine({ drugId: line.drugId, unitId: line.unitId, qty: 1 }, { separate: true })}
      onNote={() => setNoteOpen(true)} onDetail={() => setDetailOpen(true)} />
  )

  return (
    <div onClick={handleRowClick}
      className={cn('space-y-1.5 px-4 py-2.5 max-md:px-3', sub && 'border-t border-dashed', brush && 'cursor-pointer')}>
      {/* Điện thoại, Bán thường: bảng 3 cột (Hàng hoá | SL | Thành tiền), ĐVT · Mua cho · thao tác ở hàng phụ bên dưới. */}
      {layout === 'normal' && (
        <div className='grid grid-cols-[minmax(0,1fr)_7rem_4.5rem] items-start gap-x-1.5 gap-y-1.5 md:hidden'>
          <div className='min-w-0'>
            {sub ? (
              <span className='text-muted-foreground text-xs'>Dòng thêm</span>
            ) : (
              <>
                <div className='flex flex-wrap items-center gap-1'>
                  <span className='line-clamp-2 min-w-0 text-sm leading-snug font-medium'>{drug?.name ?? '(thuốc đã xoá)'}</span>
                  {badges}
                </div>
                <span className='text-muted-foreground text-xs'>{drug?.code}</span>
              </>
            )}
          </div>
          <div className='flex justify-center'>{qty}</div>
          <div className='pt-1.5 text-end text-sm'>{amount}</div>
          <div className='col-span-3 flex flex-wrap items-center gap-x-2 gap-y-1'>
            {unit}
            {forWhomSupported() && (
              <PosForWhomPicker value={line.forWhom} disabled={disabled} onChange={(forWhom) => updateLine(index, { forWhom })} />
            )}
            <div className='ms-auto flex items-center'>{actions}{trash}</div>
          </div>
        </div>
      )}
      {/* Máy tính: cả Bán nhanh và Bán thường dùng chung một hàng bảng (STT · xoá · mã · tên · ĐVT · SL · đơn giá · thành tiền · ＋ ⋮). */}
      <div className={cn('flex items-center gap-4', layout === 'normal' && 'max-md:hidden')}>
        <span className={cn('shrink-0 text-sm', CART_COL.stt)}>{stt}</span>
        {trash}
        <span className={cn('shrink-0 text-sm', CART_COL.code)}>{!sub && drug?.code}</span>
        {name || <div className='flex-1' />}
        {unit}{qty}{price}{amount}{actions}
      </div>

      <div className={cn('ps-[4.75rem]', layout === 'normal' && 'max-md:ps-0')}>
      <div className='min-w-0 flex-1 space-y-1'>
        {/* Bán thường: "Mua cho" và "Lấy từ" cùng một hàng (tự xuống dòng khi hẹp) thay vì mỗi thứ một dòng. */}
        <div className={cn(layout === 'normal' && 'flex flex-wrap items-center gap-x-6 gap-y-1')}>
          {forWhomSupported() && (
            // Điện thoại, Bán thường: "Mua cho" đã nằm trong hàng phụ của bảng ở trên.
            <div className={cn(layout === 'normal' && 'w-full max-w-sm max-md:hidden')}>
              <PosForWhomPicker value={line.forWhom} disabled={disabled} onChange={(forWhom) => updateLine(index, { forWhom })} />
            </div>
          )}
          {showHint && <AllocationHint preview={preview} formatQty={formatQty} />}
        </div>
        {(noteOpen || line.note) && (
          <input autoFocus={noteOpen} placeholder='Ghi chú...' value={line.note ?? ''} disabled={disabled}
            onChange={(e) => updateLine(index, { note: e.target.value || undefined })}
            onBlur={() => setNoteOpen(false)}
            className='text-muted-foreground focus:border-primary w-full border-b bg-transparent text-xs italic outline-none' />
        )}
        {p.blocked && <p className='text-destructive text-xs font-medium'>Không có trong bảng giá "{book?.name}"</p>}
        {!p.blocked && p.outOfBook && <p className='text-muted-foreground text-xs'>Không có trong bảng giá — bán theo giá chung</p>}
      </div>
      </div>

      <PosDrugDetailDialog drug={drug} units={units} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  )
}
