import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { AllocationPreview, DrugWithUnits, Unit } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { resolveBookPrice, type PriceBookRef } from '@/lib/pricing'
import { formatQuantity } from '@/lib/unit-conversion'
import { isRealDomain } from '@/api/real-domains'
import { cn } from '@/lib/utils'
import { useCartStore, type CartLine } from '@/stores/cart-store'
import { BeMissing } from '@/components/be-missing'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { AllocationHint } from './allocation-hint'

type Props = {
  index: number
  line: CartLine
  drug?: DrugWithUnits
  units: Unit[]
  /** Kết quả FEFO cho đúng dòng này; undefined khi chưa tính xong. */
  preview?: AllocationPreview
  /** Ẩn hint khi không có preview vì lỗi (lỗi hiện chung ở cart-panel). */
  showHint: boolean
  disabled?: boolean
  /** Bảng giá đang chọn; undefined = Bảng giá chung. */
  book?: PriceBookRef & { name: string }
}

export function CartLineRow({
  index,
  line,
  drug,
  units,
  preview,
  showHint,
  disabled,
  book,
}: Props) {
  const updateLine = useCartStore((s) => s.updateLine)
  const removeLine = useCartStore((s) => s.removeLine)

  // Giữ chuỗi người dùng đang gõ ("2." hay rỗng) tách khỏi số đã chốt trong giỏ:
  // chỉ ghi vào giỏ khi > 0 để preview không bao giờ nhận số lượng vô nghĩa.
  const [text, setText] = useState(String(line.qty))
  const [prevQty, setPrevQty] = useState(line.qty)
  if (line.qty !== prevQty) {
    setPrevQty(line.qty)
    if (Number(text) !== line.qty) setText(String(line.qty))
  }

  const conversions = drug?.conversions ?? []
  const sellable = conversions.filter((c) => c.allowLooseSale)
  const priced = resolveBookPrice(conversions, line.drugId, line.unitId, book)
  const unitPrice = priced?.price ?? 0
  // Bảng 'block' + hàng không có trong bảng → dòng đỏ, nút Hoàn tất bị khoá (cart-panel).
  const blocked = !!priced && priced.price === null
  const formatQty = (base: number) =>
    drug ? formatQuantity(base, conversions, units, drug.baseUnitId) : String(base)

  return (
    <div className={cn('space-y-1.5 rounded-md border p-3', blocked && 'border-destructive bg-destructive/5')}>
      <div className='flex items-start justify-between gap-2'>
        <div className='min-w-0'>
          <div className='flex flex-wrap items-center gap-1.5'>
            <span className='font-medium'>{drug?.name ?? '(thuốc đã xoá)'}</span>
            {drug?.isPrescriptionOnly && <Badge variant='secondary'>Kê đơn</Badge>}
            {drug?.isControlled && <Badge variant='destructive'>Kiểm soát</Badge>}
          </div>
          <div className='text-muted-foreground text-xs'>
            {drug ? `${drug.genericName} ${drug.strength}` : ''}
          </div>
        </div>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          className='size-8 shrink-0'
          disabled={disabled}
          onClick={() => removeLine(index)}
          aria-label='Xoá dòng'
        >
          <Trash2 className='size-4' />
        </Button>
      </div>

      <div className='flex flex-wrap items-center gap-2'>
        <Input
          type='number'
          inputMode='decimal'
          min={0}
          step='any'
          className='h-8 w-20'
          value={text}
          disabled={disabled}
          aria-label='Số lượng'
          onChange={(e) => {
            setText(e.target.value)
            const n = Number(e.target.value)
            if (Number.isFinite(n) && n > 0) updateLine(index, { qty: n })
          }}
          onBlur={() => setText(String(line.qty))}
        />
        <Select
          value={line.unitId}
          disabled={disabled}
          onValueChange={(unitId) => updateLine(index, { unitId })}
        >
          <SelectTrigger className='h-8 w-28' aria-label='Đơn vị'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sellable.map((c) => (
              <SelectItem key={c.unitId} value={c.unitId}>
                {units.find((u) => u.id === c.unitId)?.name ?? '?'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className='text-muted-foreground text-sm'>
          × {formatMoney(unitPrice)}
        </span>
        <span className='ms-auto font-semibold'>
          {formatMoney(line.qty * unitPrice)}
        </span>
      </div>

      {blocked && (
        <p className='text-destructive text-xs font-medium'>Không có trong bảng giá "{book?.name}"</p>
      )}
      {!blocked && priced?.outOfBook && (
        <p className='text-muted-foreground text-xs'>Không có trong bảng giá — bán theo giá chung</p>
      )}
      {isRealDomain('sales-order') ? (
        <p className='text-xs'>
          <BeMissing>Lô xuất theo hạn dùng (FEFO)</BeMissing>
        </p>
      ) : (
        showHint && <AllocationHint preview={preview} formatQty={formatQty} />
      )}
    </div>
  )
}
