import type { SyntheticEvent } from 'react'
import { type ColumnDef } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Star } from 'lucide-react'
import type { DrugListItem, DrugSortKey } from '@/api/contract'
import { isBeMissing, isProductFromBe } from '@/api/contract/be-missing-fields'
import { useToggleFavourite } from '@/api/hooks/use-drugs'
import { cn } from '@/lib/utils'
import { BE_MISSING_TITLE, BeMissing } from '@/components/be-missing'
import { Checkbox } from '@/components/ui/checkbox'
import { useProductsSearch } from './use-products-search'

/** Click trong ô điều khiển không được mở/đóng dòng chi tiết. */
const stop = (e: SyntheticEvent) => e.stopPropagation()

/**
 * Tiêu đề bấm để sắp xếp như KiotViet: lần 1 tăng dần, lần 2 giảm dần, lần 3 bỏ sắp xếp.
 * Sắp xếp làm ở server (theo toàn bộ kết quả lọc), lưu trên URL.
 */
export function SortHeader({ title, sortKey, align, beLocked }: {
  title: string
  sortKey: DrugSortKey
  align?: 'end'
  /** Chế độ BE: sắp xếp theo cột này chưa hỗ trợ → tiêu đề đỏ gạch ngang, không bấm được. */
  beLocked?: boolean
}) {
  const { search, patch } = useProductsSearch()
  if (beLocked && isProductFromBe()) {
    return <BeMissing className='font-medium'>{title}</BeMissing>
  }
  const active = search.sortBy === sortKey
  const dir = active ? (search.sortDir ?? 'asc') : undefined
  const next = () => {
    if (!active) patch({ sortBy: sortKey, sortDir: 'asc' })
    else if (dir === 'asc') patch({ sortBy: sortKey, sortDir: 'desc' })
    else patch({ sortBy: undefined, sortDir: undefined })
  }
  const Icon = dir === 'desc' ? ArrowDown : ArrowUp
  return (
    <button
      type='button'
      onClick={next}
      aria-label={`Sắp xếp theo ${title}`}
      className={cn(
        'hover:text-foreground inline-flex items-center gap-1 font-medium',
        align === 'end' && 'flex-row-reverse',
        active && 'text-foreground'
      )}
    >
      {title}
      <Icon className={cn('size-3.5', !active && 'invisible')} />
    </button>
  )
}

/** Checkbox vuông như KiotViet (mặc định của theme bo tròn gần như tròn); viền đậm hơn border-input cho dễ thấy. */
const SQUARE_CHECKBOX = 'translate-y-0.5 rounded-[3px] border-muted-foreground/70'

/** Checkbox chọn dòng; ô tiêu đề chọn/bỏ cả trang. Lựa chọn giữ qua các trang (state theo id). */
export const drugSelectColumn: ColumnDef<DrugListItem> = {
  id: 'select',
  header: ({ table }) => (
    <Checkbox
      aria-label='Chọn tất cả trên trang'
      className={SQUARE_CHECKBOX}
      checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
      onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
    />
  ),
  cell: ({ row }) => (
    <Checkbox
      aria-label={`Chọn ${row.original.name}`}
      className={SQUARE_CHECKBOX}
      checked={row.getIsSelected()}
      onCheckedChange={(v) => row.toggleSelected(!!v)}
      onClick={stop}
    />
  ),
  enableSorting: false,
  enableHiding: false,
  meta: { label: 'Chọn', className: 'w-8 pe-0' },
}

/** Tiêu đề sao: bật = đưa hàng có sao lên đầu; bấm lại để bỏ. */
function FavouriteHeader() {
  const { search, patch } = useProductsSearch()
  const on = search.sortBy === 'favourite'
  // Chế độ BE: BE chưa có "yêu thích" → sao khoá, đỏ, không sắp xếp được.
  if (isBeMissing('isFavourite')) {
    return (
      <BeMissing>
        <Star className='size-4' aria-label='Đánh dấu sao (BE chưa hỗ trợ)' />
      </BeMissing>
    )
  }
  return (
    <button
      type='button'
      aria-label={on ? 'Bỏ ưu tiên hàng đánh dấu sao' : 'Đưa hàng đánh dấu sao lên đầu'}
      aria-pressed={on}
      onClick={() => patch(on ? { sortBy: undefined, sortDir: undefined } : { sortBy: 'favourite', sortDir: 'desc' })}
      className='hover:text-foreground flex items-center'
    >
      <Star className={cn('size-4', on && 'fill-amber-400 text-amber-400')} />
    </button>
  )
}

function FavouriteCell({ drug }: { drug: DrugListItem }) {
  const toggle = useToggleFavourite()
  // Hiện ngay trạng thái đang gửi, không đợi danh sách tải lại.
  const on = toggle.isPending ? !!toggle.variables?.isFavourite : !!drug.isFavourite
  // Chế độ BE: sao khoá — BE chưa có trường yêu thích (hiện đỏ, không bấm được).
  if (isBeMissing('isFavourite')) {
    return (
      <button
        type='button'
        disabled
        aria-label={`Đánh dấu ${drug.name} (BE chưa hỗ trợ)`}
        title={BE_MISSING_TITLE}
        className='text-destructive flex cursor-not-allowed items-center opacity-60'
        onClick={stop}
      >
        <Star className='size-4' />
      </button>
    )
  }
  return (
    <button
      type='button'
      aria-label={on ? `Bỏ đánh dấu ${drug.name}` : `Đánh dấu ${drug.name}`}
      aria-pressed={on}
      onClick={(e) => {
        stop(e)
        toggle.mutate({ id: drug.id, isFavourite: !on })
      }}
      className='text-muted-foreground hover:text-amber-500 flex items-center'
    >
      <Star className={cn('size-4', on && 'fill-amber-400 text-amber-400')} />
    </button>
  )
}

export const drugFavouriteColumn: ColumnDef<DrugListItem> = {
  id: 'favourite',
  header: () => <FavouriteHeader />,
  cell: ({ row }) => <FavouriteCell drug={row.original} />,
  enableSorting: false,
  enableHiding: false,
  // ps-4: tách sao khỏi checkbox cho dễ bấm đúng.
  meta: { label: 'Đánh dấu', className: 'w-10 ps-4 pe-1' },
}
