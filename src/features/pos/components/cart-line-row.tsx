import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { AllocationPreview, DrugWithUnits, Unit } from '@/api/contract'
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
import { PosForWhomSelect } from './pos-for-whom-select'
import { PosLineNoteInput } from './pos-line-note-input'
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
  /** 'normal' (Bán thường): 2 hàng/dòng; 'quick' (Bán nhanh): 1 hàng/dòng. */
  layout: 'normal' | 'quick'
  onActivate: () => void
  /** Dòng cuối của thẻ hàng: ô ghi chú nằm ở hàng nhãn dưới thẻ (cart-panel). */
  noteInFooter?: boolean
  /** Tồn bán được của mặt hàng (đơn vị gốc); undefined = chưa tải được. */
  sellableBaseQty?: number
}

/** Một dòng hoá đơn kiểu KiotViet: STT · xoá · mã · tên · SL · đơn giá · thành tiền · ＋ · ⋮ */
export function CartLineRow({ index, stt, line, drug, units, preview, showHint, disabled, layout, onActivate, noteInFooter, sellableBaseQty }: Props) {
  const updateLine = useCartStore((s) => s.updateLine)
  const removeLine = useCartStore((s) => s.removeLine)
  const addLine = useCartStore((s) => s.addLine)
  const [detailOpen, setDetailOpen] = useState(false)

  const forWhom = (className: string) => forWhomSupported() && (
    <PosForWhomSelect value={line.forWhom} disabled={disabled} className={className}
      onChange={(v) => updateLine(index, { forWhom: v })} />
  )

  const sub = stt === undefined
  const sellable = (drug?.conversions ?? []).filter((c) => c.allowLooseSale)
  const p = linePrice(drug, line)
  const formatQty = (base: number) =>
    drug ? formatQuantity(base, drug.conversions, units, drug.baseUnitId) : String(base)

  // Đổi đơn vị: giá sửa tay không còn đúng → về giá chung của đơn vị mới.
  const changeUnit = (unitId: string) => updateLine(index, { unitId, salePrice: undefined })

  const trash = (
    <button type='button' aria-label='Xoá hàng hóa' disabled={disabled} onClick={() => removeLine(index)}
      className={cn('text-muted-foreground hover:text-destructive shrink-0 disabled:opacity-40', CART_COL.trash)}>
      <Trash2 className='size-[18px]' />
    </button>
  )
  // Tag "Kê đơn" nằm ở hàng nhãn góc dưới bên phải thẻ hàng (cart-panel).
  const badges = drug?.isControlled && <Badge variant='destructive'>Kiểm soát</Badge>
  const name = !sub && (
    <div className='flex min-w-0 flex-1 flex-wrap items-center gap-1.5'>
      <span className='truncate'>{drug?.name ?? '(thuốc đã xoá)'}</span>
      {badges}
    </div>
  )
  const unit = sellable.length > 1 ? (
    <Select value={line.unitId} disabled={disabled}
      onValueChange={changeUnit}>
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
  // Số lượng đang nhập theo đơn vị của dòng nên tồn cũng quy về đơn vị đó (làm tròn xuống).
  const factor = drug?.conversions.find((c) => c.unitId === line.unitId)?.factor
  const stock = sellableBaseQty !== undefined && factor ? Math.floor(sellableBaseQty / factor) : undefined
  const qty = (
    <PosQtyStepper qty={line.qty} stock={stock} short={(preview?.shortfall ?? 0) > 0} disabled={disabled}
      onChange={(n) => updateLine(index, { qty: n })} />
  )
  // BE: giá dòng là giá chung của đơn vị, không sửa/giảm tay (BE chỉ nhận đơn vị + số lượng; lỗi bảo mật #6).
  const price = isRealDomain('sales-order') ? (
    <span className={cn('shrink-0 text-end text-sm tabular-nums', CART_COL.price)}>{posMoney(p.price)}</span>
  ) : (
    <PosLinePricePopover listPrice={p.listPrice} price={p.price} disabled={disabled}
      onChange={(salePrice) => updateLine(index, { salePrice })} />
  )
  const amount = <span className={cn('shrink-0 text-end font-semibold tabular-nums', CART_COL.amount)}>{posMoney(line.qty * p.price)}</span>
  const actions = (
    <PosLineActions disabled={disabled}
      onAddSubLine={() => addLine({ drugId: line.drugId, unitId: line.unitId, qty: 1 }, { separate: true })}
      onDetail={() => setDetailOpen(true)} />
  )

  return (
    <div onClick={onActivate}
      className={cn('space-y-1.5 px-4 py-2.5 max-md:px-3', sub && 'border-t border-dashed')}>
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
            {forWhom('w-28')}
            <div className='ms-auto flex items-center'>{actions}{trash}</div>
          </div>
        </div>
      )}
      {/* Máy tính: cả Bán nhanh và Bán thường dùng chung một hàng bảng (STT · xoá · mã · tên · ĐVT · SL · đơn giá · thành tiền · ＋ ⋮). */}
      <div className={cn('flex items-center gap-4', stock !== undefined && 'md:pb-4', layout === 'normal' && 'max-md:hidden')}>
        <span className={cn('shrink-0 text-sm', CART_COL.stt)}>{stt}</span>
        {trash}
        <span className={cn('shrink-0 text-sm', CART_COL.code)}>{!sub && drug?.code}</span>
        {name || <div className='flex-1' />}
        {forWhom(cn(CART_COL.forWhom, 'max-md:hidden'))}
        {unit}{qty}{price}{amount}{actions}
      </div>

      <div className={cn('ps-[4.75rem]', layout === 'normal' && 'max-md:ps-0')}>
      <div className='min-w-0 flex-1 space-y-1'>
        {/* Bán nhanh trên điện thoại không đủ chỗ cho cột "Mua cho": đặt dưới dòng. */}
        {layout === 'quick' && <div className='md:hidden'>{forWhom('w-28')}</div>}
        {showHint && <AllocationHint preview={preview} formatQty={formatQty} />}
        {!noteInFooter && <PosLineNoteInput index={index} disabled={disabled} />}
      </div>
      </div>

      <PosDrugDetailDialog drug={drug} units={units} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  )
}
