import { useState } from 'react'
import { toast } from 'sonner'
import type { DrugWithUnits, Unit } from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { resolveBookPrice, type PriceBookRef } from '@/lib/pricing'
import { formatQuantity } from '@/lib/unit-conversion'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type Props = {
  drug: DrugWithUnits
  units: Unit[]
  /** Tồn bán được (đơn vị gốc) — chỉ tính lô còn hạn. */
  sellableQty: number
  canSell: boolean
  onAdd: (line: { drugId: string; unitId: string; qty: number }) => void
  /** Gọi sau khi đóng popover để trả focus về ô tìm (gõ thuốc kế tiếp). */
  onAdded: () => void
  /** Bảng giá đang chọn; undefined = Bảng giá chung. */
  book?: PriceBookRef & { name: string }
}

export function DrugSearchResult({
  drug,
  units,
  sellableQty,
  canSell,
  onAdd,
  onAdded,
  book,
}: Props) {
  const [open, setOpen] = useState(false)
  const [unitId, setUnitId] = useState(drug.baseUnitId)
  // Ô trống = 1 (hiện mờ) — gõ thẳng số lượng, không phải xoá "1".
  const [qty, setQty] = useState('')

  const unitOptions = drug.conversions.filter((c) => c.allowLooseSale)
  const priceOf = (u: string) => resolveBookPrice(drug.conversions, drug.id, u, book)
  const priced = priceOf(unitId)
  const price = priced?.price ?? undefined
  const unitBlocked = priced?.price === null
  // Bảng 'block': hàng không có đơn vị nào trong bảng thì mờ, không thêm được.
  const notInBook = !!book && unitOptions.every((c) => priceOf(c.unitId)?.price === null)
  const soldOut = sellableQty <= 0
  const disabled = soldOut || !canSell || notInBook
  const qtyNumber = qty.trim() === '' ? 1 : Number(qty)
  const qtyValid = Number.isFinite(qtyNumber) && qtyNumber > 0

  const submit = () => {
    if (!qtyValid || unitBlocked) return
    onAdd({ drugId: drug.id, unitId, qty: qtyNumber })
    if (priced?.outOfBook && book?.outOfBookPolicy === 'warn') {
      toast.warning(`${drug.name} không có trong bảng giá "${book.name}", bán theo giá chung`)
    }
    setOpen(false)
    setQty('')
    setUnitId(drug.baseUnitId)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button
          type='button'
          disabled={disabled}
          onClick={() => setOpen(true)}
          className={cn(
            'hover:bg-accent w-full rounded-md border p-3 text-start transition-colors',
            // Hết hàng: mờ và không bấm được, kèm chữ để không ai tưởng là lỗi hiển thị.
            disabled && 'cursor-not-allowed opacity-50 hover:bg-transparent'
          )}
        >
          <div className='flex items-start justify-between gap-2'>
            <span className='font-medium'>{drug.name}</span>
            <div className='flex shrink-0 gap-1'>
              {drug.isPrescriptionOnly && <Badge variant='secondary'>Kê đơn</Badge>}
              {drug.isControlled && <Badge variant='destructive'>Kiểm soát</Badge>}
            </div>
          </div>
          <div className='text-muted-foreground text-xs'>
            {drug.genericName} {drug.strength}
          </div>
          <div className='mt-1 text-xs'>
            {notInBook ? (
              <span className='text-destructive font-medium'>Không có trong bảng giá "{book?.name}"</span>
            ) : soldOut ? (
              <span className='text-destructive font-medium'>Hết hàng</span>
            ) : (
              <span>
                Còn bán được:{' '}
                <strong>
                  {formatQuantity(sellableQty, drug.conversions, units, drug.baseUnitId)}
                </strong>
              </span>
            )}
          </div>
        </button>
      </PopoverAnchor>
      <PopoverContent
        className='w-64 space-y-3'
        align='start'
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          onAdded()
        }}
      >
        <div className='flex gap-2'>
          <Input
            type='number'
            min={0}
            step='any'
            autoFocus
            value={qty}
            placeholder='1'
            aria-label='Số lượng'
            className='w-20'
            onChange={(e) => setQty(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit()
            }}
          />
          <Select value={unitId} onValueChange={setUnitId}>
            <SelectTrigger className='flex-1' aria-label='Đơn vị'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {unitOptions.map((c) => (
                <SelectItem key={c.unitId} value={c.unitId}>
                  {units.find((u) => u.id === c.unitId)?.name ?? '?'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {unitBlocked ? (
          <p className='text-destructive text-xs'>Đơn vị này không có trong bảng giá</p>
        ) : (
          price !== undefined && (
            <p className='text-muted-foreground text-xs'>
              Đơn giá {formatMoney(price)}
            </p>
          )
        )}
        <Button className='w-full' disabled={!qtyValid || unitBlocked} onClick={submit}>
          Thêm vào giỏ
        </Button>
      </PopoverContent>
    </Popover>
  )
}
