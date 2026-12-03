import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import type { NluFilters } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useLiveStockByDrug } from '@/api/hooks/use-live-stock'
import { useCan } from '@/hooks/use-can'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { focusAssistantComposer } from '@/features/drug-assistant'
import { applyClientFilters, buildNluChips, toDrugsQuery } from '../lib/nlu-filters'
import { useSelectedPriceBook } from '../lib/use-selected-price-book'
import { DrugSearchResult } from './drug-search-result'

/** Số thuốc tối đa mỗi câu trả lời; nhiều hơn thì báo rõ để không cắt âm thầm. */
const RESULT_LIMIT = 20
/** Số dòng hiện trước khi bấm "Xem thêm". */
const COLLAPSED_COUNT = 5
const RECOMMEND_COUNT = 3

type Props = {
  filters: NluFilters
  onFiltersChange: (filters: NluFilters) => void
  /** Danh sách đề xuất: vài thuốc không kê đơn còn nhiều hàng nhất, không có chip lọc. */
  recommended?: boolean
}

/** Kết quả tìm thuốc trong khung chat: chip điều kiện (bỏ được) + danh sách thuốc thêm thẳng vào hoá đơn. */
export function PosAssistantDrugResults({ filters, onFiltersChange, recommended }: Props) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canSell = useCan('order:create')
  const addLine = useCartStore((s) => s.addLine)
  const book = useSelectedPriceBook()
  const { units } = useDrugCatalog()
  const { data: categories = [] } = useDrugCategories()
  const { data: page, isLoading, isError } = useDrugs(toDrugsQuery(filters))
  const { data: live, isLoading: stockLoading } = useLiveStockByDrug(branchId)
  // Tải lỗi phải nói rõ: báo "không tìm thấy" thì người bán tưởng nhà thuốc không có hàng.
  const failed = isError || (!stockLoading && !live)
  const sellable = useMemo(() => live?.sellable ?? new Map<string, number>(), [live])

  const [expanded, setExpanded] = useState(false)
  const filtered = applyClientFilters(page?.items ?? [], filters, sellable)
  // Đề xuất không bao giờ gồm thuốc kê đơn / kiểm soát.
  const matched = recommended
    ? filtered
        .filter((d) => !d.isPrescriptionOnly && !d.isControlled)
        .sort((a, b) => (sellable.get(b.id) ?? 0) - (sellable.get(a.id) ?? 0))
        .slice(0, RECOMMEND_COUNT)
    : filtered
  const drugs = matched.slice(0, RESULT_LIMIT)
  const shown = expanded ? drugs : drugs.slice(0, COLLAPSED_COUNT)
  const chips = recommended ? [] : buildNluChips(filters, categories)
  const loading = !failed && (isLoading || !live)

  return (
    <div className='space-y-2'>
      {!failed && (
        <p className='font-semibold tracking-tight'>
          {loading
            ? 'Đang tìm thuốc...'
            : matched.length === 0
              ? 'Không tìm thấy thuốc nào'
              : recommended ? 'Thuốc đề xuất' : `Tìm thấy ${matched.length} thuốc`}
        </p>
      )}
      {!recommended && chips.length === 0 && (
        <p className='text-muted-foreground text-xs'>Chưa có điều kiện lọc, đang hiện mọi thuốc.</p>
      )}
      {chips.length > 0 && (
        <div className='flex flex-wrap gap-1.5'>
          {chips.map((chip) => (
            <Badge key={chip.key} variant='secondary' className='gap-1'>
              {chip.label}
              <button
                type='button'
                aria-label={`Bỏ điều kiện ${chip.label}`}
                className='hover:text-destructive transition-colors'
                onClick={() => onFiltersChange(chip.remove(filters))}
              >
                <X className='size-3' />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {failed ? (
        <p className='bg-destructive/10 text-destructive rounded-md px-3 py-2 text-xs'>
          Không tải được danh sách thuốc hoặc tồn kho. Kiểm tra kết nối rồi hỏi lại.
        </p>
      ) : loading ? (
        [0, 1, 2].map((i) => <Skeleton key={i} className='h-[76px] w-full' />)
      ) : drugs.length === 0 ? (
        chips.length > 0 && <p className='text-muted-foreground text-xs'>Thử bỏ bớt điều kiện lọc.</p>
      ) : (
        <div className='bg-background animate-in fade-in slide-in-from-bottom-1 divide-border/70 divide-y overflow-hidden rounded-xl border shadow-sm duration-300'>
          {shown.map((d, i) => (
            <DrugSearchResult
              key={d.id}
              index={i}
              drug={d}
              units={units}
              sellableQty={sellable.get(d.id) ?? 0}
              canSell={canSell}
              onAdd={addLine}
              onAdded={focusAssistantComposer}
              book={book}
            />
          ))}
        </div>
      )}

      {!loading && !failed && drugs.length > shown.length && (
        <Button type='button' variant='ghost' size='sm' className='text-primary h-7 w-full text-xs'
          onClick={() => setExpanded(true)}>
          Xem thêm {drugs.length - shown.length} thuốc
        </Button>
      )}

      {expanded && matched.length > drugs.length && (
        <p className='text-muted-foreground text-center text-xs'>
          Hiển thị {drugs.length}/{matched.length} kết quả - thêm điều kiện để thu hẹp.
        </p>
      )}
    </div>
  )
}
