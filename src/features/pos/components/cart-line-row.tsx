import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { AllocationPreview, DrugWithUnits, Unit } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { resolveSellPrice } from '@/lib/pricing'
import { formatQuantity } from '@/lib/unit-conversion'
import { useCartStore, type CartLine } from '@/stores/cart-store'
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
}

export function CartLineRow({
  index,
  line,
  drug,
  units,
  preview,
  showHint,
  disabled,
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
  const unitPrice = resolveSellPrice(conversions, line.unitId) ?? 0
  const formatQty = (base: number) =>
    drug ? formatQuantity(base, conversions, units, drug.baseUnitId) : String(base)

  return (
    <div className='space-y-1.5 rounded-md border p-3'>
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

      {showHint && <AllocationHint preview={preview} formatQty={formatQty} />}
    </div>
  )
}
