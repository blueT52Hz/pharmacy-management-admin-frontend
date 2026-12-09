import { useEffect, useState } from 'react'
import { Check, ImageIcon, Plus } from 'lucide-react'
import type { DrugWithUnits, Unit } from '@/api/contract'
import { resolveSellPrice } from '@/lib/pricing'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { defaultSaleUnitId } from '../lib/pos-add-drug'
import { posMoney } from '../lib/pos-format'
import { tileColor } from '../lib/pos-tile-colors'

/** Thời gian nút giữ dấu tích để người bán biết cú bấm đã ăn. */
const ADDED_FLASH_MS = 1200

type Props = {
  drug: DrugWithUnits
  /** Thứ tự trong danh sách, để xoay màu ô ảnh giữ chỗ. */
  index: number
  units: Unit[]
  /** Tồn bán được (đơn vị gốc) — chỉ tính lô còn hạn. */
  sellableQty: number
  canSell: boolean
  onAdd: (line: { drugId: string; unitId: string; qty: number }) => void
  /** Gọi sau khi thêm để trả focus về ô tìm (gõ thuốc kế tiếp). */
  onAdded: () => void
}

/** Một dòng thuốc (ảnh, tên, giá): bấm là vào giỏ 1 đơn vị; số lượng và đơn vị chỉnh ở giỏ hàng. */
export function DrugSearchResult({ drug, index, units, sellableQty, canSell, onAdd, onAdded }: Props) {
  const [justAdded, setJustAdded] = useState(0)
  // Link ảnh hỏng thì quay về ô trống, không để biểu tượng ảnh vỡ.
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    if (!justAdded) return
    const timer = setTimeout(() => setJustAdded(0), ADDED_FLASH_MS)
    return () => clearTimeout(timer)
  }, [justAdded])

  // Giá chung của đơn vị sẽ thêm khi bấm. Ưu tiên đơn vị gốc; đơn vị gốc không bán được thì lấy đơn vị bán lẻ đầu tiên.
  const unitId = defaultSaleUnitId(drug)
  const price = unitId ? resolveSellPrice(drug.conversions, unitId) : null
  const unitName = units.find((u) => u.id === unitId)?.name

  // Dòng không bấm được phải nói lý do, nếu không người bán tưởng là lỗi hiển thị.
  const blockedReason = sellableQty <= 0 ? 'Hết hàng' : undefined
  const disabled = !!blockedReason || !canSell || !unitId

  const add = () => {
    if (disabled || !unitId) return
    onAdd({ drugId: drug.id, unitId, qty: 1 })
    setJustAdded((n) => n + 1)
    onAdded()
  }

  return (
    <button
      type='button'
      disabled={disabled}
      onClick={add}
      title={canSell ? undefined : 'Bạn không có quyền bán hàng'}
      aria-label={`Thêm ${drug.name} vào giỏ`}
      className='group enabled:hover:bg-primary/5 focus-visible:ring-ring flex w-full items-center gap-3 py-2.5 ps-2.5 pe-2.5 text-start transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:cursor-not-allowed'
    >
      <span aria-hidden
        className={cn('bg-muted grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg', tileColor(index), disabled && 'opacity-55')}>
        {drug.images[0] && !imageFailed ? (
          <img src={drug.images[0]} alt='' loading='lazy' onError={() => setImageFailed(true)}
            className='size-full object-cover transition-transform duration-300 group-enabled:group-hover:scale-105' />
        ) : (
          <ImageIcon className='size-7 transition-transform duration-300 group-enabled:group-hover:scale-110' />
        )}
      </span>

      <span className={cn('min-w-0 flex-1', disabled && 'opacity-55')}>
        <span className='flex flex-wrap items-center gap-x-2 gap-y-0.5'>
          <span className='text-[15px] leading-snug font-medium tracking-tight text-pretty'>{drug.name}</span>
          {drug.isPrescriptionOnly && <Badge variant='secondary' className='rounded text-[10px]'>Kê đơn</Badge>}
          {drug.isControlled && <Badge variant='destructive' className='rounded text-[10px]'>Kiểm soát</Badge>}
        </span>
        {blockedReason && <span className='text-destructive block text-xs'>{blockedReason}</span>}
      </span>

      <span className={cn('shrink-0 whitespace-nowrap tabular-nums', disabled && 'opacity-55')}>
        <span className='text-[15px] font-semibold'>{price === null ? '-' : posMoney(price)}</span>
        {unitName && <span className='text-muted-foreground ms-1 text-xs'>/{unitName.toLowerCase()}</span>}
      </span>

      <span aria-hidden
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-full border transition-all duration-200 group-active:scale-90',
          justAdded
            ? 'border-emerald-600 bg-emerald-600 text-white'
            : 'text-primary group-enabled:group-hover:border-primary group-enabled:group-hover:bg-primary group-enabled:group-hover:text-primary-foreground group-disabled:text-muted-foreground'
        )}>
        {justAdded ? <Check className='animate-in zoom-in size-4' /> : <Plus className='size-4' />}
      </span>
    </button>
  )
}
