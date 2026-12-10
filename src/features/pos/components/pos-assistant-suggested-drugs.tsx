import { useQueries } from '@tanstack/react-query'
import type { DrugWithUnits } from '@/api/contract'
import { toBridgedDrug } from '@/api/adapters/be-product-adapter'
import { useLiveStockByDrug } from '@/api/hooks/use-live-stock'
import { fetchBeProduct } from '@/api/hooks/use-products-be'
import { useCan } from '@/hooks/use-can'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { Skeleton } from '@/components/ui/skeleton'
import { focusAssistantComposer, type SuggestedDrugItem } from '@/features/drug-assistant'
import { DrugSearchResult } from './drug-search-result'

/** Số thẻ tối đa cho mỗi hoạt chất. */
const PER_INGREDIENT = 3

async function fetchDrug(productId: string): Promise<DrugWithUnits> {
  const { drug, conversions } = toBridgedDrug(await fetchBeProduct(productId))
  return { ...drug, conversions }
}

/** Thuốc AI đề xuất trong khung chat: thêm thẳng vào hoá đơn. Giá và tồn đọc trực tiếp, không lấy từ câu trả lời. */
export function PosAssistantSuggestedDrugs({ items }: { items: SuggestedDrugItem[] }) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canSell = useCan('order:create')
  const addLine = useCartStore((s) => s.addLine)
  const { units } = useDrugCatalog()
  const { data: live, isLoading: stockLoading } = useLiveStockByDrug(branchId)
  // Lọc theo tồn trước khi tải chi tiết: BE trả dư, tải hết thì mỗi tin nhắn tốn hàng chục request.
  const candidates = items.filter((item) => (live?.sellable.get(item.productId) ?? 0) > 0)
  const picked = candidates.filter(
    (item, i) => candidates.slice(0, i).filter((c) => c.hoatChat === item.hoatChat).length < PER_INGREDIENT
  )
  const queries = useQueries({
    queries: picked.map((item) => ({
      queryKey: ['drugs', 'suggested', item.productId],
      queryFn: () => fetchDrug(item.productId),
    })),
  })

  if (stockLoading || queries.some((q) => q.isLoading)) return <Skeleton className='h-[76px] w-full' />
  if (!live || (queries.length > 0 && queries.every((q) => q.isError))) {
    return (
      <p className='bg-destructive/10 text-destructive rounded-md px-3 py-2 text-xs'>
        Không tải được thuốc đề xuất. Kiểm tra kết nối rồi hỏi lại.
      </p>
    )
  }

  // Trạng thái và cờ kê đơn / kiểm soát kiểm lại ở đây: mở lại lịch sử thì số liệu có thể đã đổi.
  const drugs = queries.flatMap(({ data }) =>
    data && data.status === 'active' && !data.isPrescriptionOnly && !data.isControlled ? [data] : []
  )

  if (drugs.length === 0) {
    return <p className='text-muted-foreground text-xs'>Không có sản phẩm phù hợp để hiển thị tại chi nhánh đang chọn.</p>
  }

  return (
    <div className='space-y-2'>
      <p className='font-semibold tracking-tight'>Thuốc đề xuất</p>
      <div className='bg-background divide-border/70 divide-y overflow-hidden rounded-xl border shadow-sm'>
        {drugs.map((drug, i) => (
          <DrugSearchResult
            key={drug.id}
            index={i}
            drug={drug}
            units={units}
            sellableQty={live.sellable.get(drug.id) ?? 0}
            canSell={canSell}
            onAdd={addLine}
            onAdded={focusAssistantComposer}
          />
        ))}
      </div>
    </div>
  )
}
