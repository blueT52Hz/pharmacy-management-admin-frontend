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
import { PosForWhomInput } from './pos-for-whom-input'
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
  // Bán thường: tên đậm, mã hàng nhỏ ngay dưới (thay cột mã rộng 140px), dòng con (＋) để trống.
  const stackedName = (
    <div className='min-w-0 flex-1'>
      {!sub && (
        <>
          <div className='flex flex-wrap items-center gap-1.5'>
            <span className='truncate font-medium'>{drug?.name ?? '(thuốc đã xoá)'}</span>
            {badges}
          </div>
          <span className='text-muted-foreground text-xs'>{drug?.code}</span>
        </>
      )}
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
    <div onClick={onActivate} className={cn('space-y-1.5 px-4 py-2.5', sub && 'border-t border-dashed')}>
      {layout === 'quick' ? (
        <div className='flex items-center gap-4'>
          <span className={cn('shrink-0 text-sm', CART_COL.stt)}>{stt}</span>
          {trash}
          <span className={cn('shrink-0 text-sm', CART_COL.code)}>{!sub && drug?.code}</span>
          {name || <div className='flex-1' />}
          {unit}{qty}{price}{amount}{actions}
        </div>
      ) : (
        // 2 hàng, mọi thứ gom về bên trái cho mắt đi một đường: hàng trên = tên (mã nhỏ bên dưới) · thành tiền · ＋ ⋮;
        // hàng dưới = SL · ĐVT × đơn giá. Dòng con (＋) không có tên nên gộp thành MỘT hàng, SL thẳng cột với hàng chính.
        sub ? (
          <div className='flex items-center gap-3'>
            <span className={cn('shrink-0', CART_COL.stt)} />
            {trash}
            {qty}{unit}<span className='text-muted-foreground'>×</span>{price}
            <div className='flex-1' />
            {amount}{actions}
          </div>
        ) : (
        <>
          <div className='flex items-center gap-3'>
            <span className={cn('text-muted-foreground shrink-0 text-sm tabular-nums', CART_COL.stt)}>{stt}</span>
            {trash}
            {stackedName}
            {amount}{actions}
          </div>
          <div className='flex items-center gap-3 ps-[62px]'>
            {qty}{unit}<span className='text-muted-foreground'>×</span>{price}
          </div>
        </>
        )
      )}

      <div className={cn('space-y-1', layout === 'quick' ? 'ps-[4.75rem]' : 'ps-[62px]')}>
        {/* Bán thường: "Mua cho" và "Lấy từ" cùng một hàng (tự xuống dòng khi hẹp) thay vì mỗi thứ một dòng. */}
        <div className={cn(layout === 'normal' && 'flex flex-wrap items-center gap-x-6 gap-y-1')}>
          {forWhomSupported() && (
            <div className={cn(layout === 'normal' && 'w-full max-w-sm')}>
              <PosForWhomInput value={line.forWhom} disabled={disabled} onChange={(forWhom) => updateLine(index, { forWhom })} />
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

      <PosDrugDetailDialog drug={drug} units={units} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  )
}
