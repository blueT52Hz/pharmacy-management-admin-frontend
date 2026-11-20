import { useMemo } from 'react'
import { ImageIcon } from 'lucide-react'
import { useLiveStockByDrug } from '@/api/hooks/use-live-stock'
import type { DrugListItem } from '@/api/contract'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { Skeleton } from '@/components/ui/skeleton'
import { addDrugToCart, displayPrice, whyNotAddable } from '../lib/pos-add-drug'
import { posMoney } from '../lib/pos-format'
import { useSelectedPriceBook } from '../lib/use-selected-price-book'

/** Màu ô ảnh giữ chỗ — xoay vòng như KiotViet. */
const TILE_COLORS = ['text-sky-400', 'text-pink-400', 'text-emerald-400', 'text-violet-400', 'text-amber-400', 'text-orange-400']

type Props = {
  items: DrugListItem[]
  isLoading: boolean
  /** 'grid' = 3 cột có ảnh; 'list' = mỗi hàng một dòng. */
  view: 'grid' | 'list'
  showImages: boolean
  disabled?: boolean
}

/** Danh sách hàng của Bán thường: bấm ô để thêm 1 vào hoá đơn. */
export function PosProductGrid({ items, isLoading, view, showImages, disabled }: Props) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const book = useSelectedPriceBook()
  // F8: tồn đọc thẳng BE (tự làm mới 30 giây / khi quay lại tab), không dùng bản chụp lúc đăng nhập.
  const { data: live } = useLiveStockByDrug(branchId)
  const sellable = useMemo(() => live?.sellable ?? new Map<string, number>(), [live])

  if (isLoading) {
    return (
      <div className='grid grid-cols-3 gap-3'>
        {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className='h-14' />)}
      </div>
    )
  }

  return (
    <div className={cn('grid auto-rows-min gap-x-4', view === 'grid' ? 'grid-cols-2 gap-y-[22px] xl:grid-cols-3' : 'grid-cols-1 gap-y-1')}>
      {items.map((d, i) => {
        const stock = sellable.get(d.id) ?? 0
        const reason = whyNotAddable(d, stock, book)
        const price = displayPrice(d, book)
        return (
          <button
            key={d.id}
            type='button'
            disabled={disabled}
            title={`${d.name} - Tồn: ${stock}${reason ? ` - ${reason}` : ''}`}
            onClick={() => addDrugToCart(d, stock, book)}
            className={cn(
              'hover:border-primary flex items-center gap-3 rounded-md border border-transparent p-1 text-start',
              view === 'list' && 'justify-between',
              reason && 'opacity-60'
            )}
          >
            {showImages && view === 'grid' &&
              (d.images[0] ? (
                <img src={d.images[0]} alt='' className='size-[58px] shrink-0 rounded-md object-cover' />
              ) : (
                <span className={cn('bg-muted grid size-[58px] shrink-0 place-items-center rounded-md', TILE_COLORS[i % TILE_COLORS.length])}>
                  <ImageIcon className='size-[29px]' />
                </span>
              ))}
            <span className={cn('min-w-0', view === 'list' && 'flex flex-1 items-center justify-between gap-3')}>
              <span className='line-clamp-2 text-[0.988rem] leading-[1.3]'>{d.name}</span>
              <span className='text-primary block text-sm font-medium'>{price === null ? '—' : posMoney(price)}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
