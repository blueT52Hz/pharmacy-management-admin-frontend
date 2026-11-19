import { useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { useLiveStockByDrug } from '@/api/hooks/use-live-stock'
import type { DrugWithUnits, NluFilters } from '@/api/contract'
import { useDrugs } from '@/api/hooks/use-drugs'
import { usePosProducts } from '@/api/hooks/use-pos-products'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { useBranchStore } from '@/stores/branch-store'
import { useCartStore } from '@/stores/cart-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { applyClientFilters, toDrugsQuery } from '../lib/nlu-filters'
import { usePosBarcodeScan } from '../lib/use-pos-barcode-scan'
import { useSelectedPriceBook } from '../lib/use-selected-price-book'
import { DrugSearchResult } from './drug-search-result'
import { NluSearchBox } from './nlu-search-box'
import { PosProductResult } from './pos-product-result'

/** Số kết quả hiện tối đa; nhiều hơn thì báo rõ để không cắt âm thầm. */
const NLU_RESULT_LIMIT = 20

export function DrugSearchPanel() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canSell = useCan('order:create')
  const addLine = useCartStore((s) => s.addLine)
  const book = useSelectedPriceBook()
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [mode, setMode] = useState<'normal' | 'nlu'>('normal')
  // Filter từ NLU (đã qua chỉnh chip). null = chưa tìm bằng câu hỏi / đã xoá bộ lọc.
  const [nluFilters, setNluFilters] = useState<NluFilters | null>(null)
  // Server đã bỏ dấu khi lọc, nên ở đây chỉ cần debounce.
  const q = useDebouncedValue(text.trim(), 250)

  const { units, drugById } = useDrugCatalog()
  // Chế độ BE (R3): "Tìm thường" lấy từ /order/pos-products; NLU vẫn dùng danh mục + tồn mock.
  const beMode = isRealDomain('sales-order')
  const beSearch = beMode && mode === 'normal'
  const { data: posProducts, isLoading: posLoading } = usePosProducts({
    branchId,
    search: q,
    priceBookId: book?.id,
    enabled: beSearch,
  })
  // Join theo product.id; thiếu trong danh mục mock → bỏ + warn (SP ngoài 200 thuốc đầu).
  const posRows = useMemo(() => {
    const rows: { product: NonNullable<typeof posProducts>[number]; drug: DrugWithUnits }[] = []
    for (const product of posProducts ?? []) {
      const drug = drugById.get(product.id)
      if (drug) rows.push({ product, drug })
      else console.warn(`[pos] bỏ SP ${product.code}: chưa có trong danh mục thuốc của máy`)
    }
    return rows
  }, [posProducts, drugById])
  const onScanKeyDown = usePosBarcodeScan({
    branchId,
    drugById,
    onScanned: () => setText(''),
    book,
  })
  const nluActive = mode === 'nlu' && nluFilters !== null
  const { data: drugPage, isLoading } = useDrugs(
    nluActive
      ? toDrugsQuery(nluFilters)
      : { q, statuses: ['active'], page: 1, pageSize: 20 }
  )
  // Một request tồn cho cả danh sách rồi tra theo thuốc — không gọi mỗi thuốc một lần.
  // F8: tồn đọc thẳng BE (tự làm mới 30 giây / khi quay lại tab), không dùng bản chụp lúc đăng nhập.
  const { data: live } = useLiveStockByDrug(branchId)
  const sellable = useMemo(() => live?.sellable ?? new Map<string, number>(), [live])

  const allDrugs = drugPage?.items ?? []
  // inStockOnly/maxPrice endpoint không hỗ trợ → lọc ở client.
  const matched = nluActive ? applyClientFilters(allDrugs, nluFilters, sellable) : allDrugs
  const drugs = nluActive ? matched.slice(0, NLU_RESULT_LIMIT) : matched

  return (
    <div className='flex flex-col gap-3'>
      <div className='flex gap-1'>
        <Button
          type='button'
          size='sm'
          variant={mode === 'normal' ? 'default' : 'outline'}
          onClick={() => {
            // Hộp NLU unmount khi rời chế độ → bỏ filter luôn để không lệch state.
            setMode('normal')
            setNluFilters(null)
          }}
        >
          Tìm thường
        </Button>
        <Button
          type='button'
          size='sm'
          variant={mode === 'nlu' ? 'default' : 'outline'}
          onClick={() => setMode('nlu')}
        >
          Tìm bằng câu hỏi
        </Button>
      </div>

      {mode === 'nlu' && <NluSearchBox onFiltersChange={setNluFilters} />}

      {mode === 'normal' && (
      <div className='relative'>
        <Search className='text-muted-foreground absolute start-3 top-1/2 size-4 -translate-y-1/2' />
        <Input
          ref={inputRef}
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={beMode ? onScanKeyDown : undefined}
          placeholder={
            beMode
              ? 'Tìm theo tên, hoạt chất, mã — hoặc quét mã vạch rồi Enter'
              : 'Tìm thuốc theo tên, hoạt chất, mã... (không cần gõ dấu)'
          }
          className='ps-9'
        />
      </div>
      )}

      {mode === 'nlu' && !nluActive ? (
        <p className='text-muted-foreground py-6 text-center text-sm'>
          Gõ câu hỏi rồi bấm &quot;Tìm&quot; để xem kết quả
        </p>
      ) : beSearch ? (
        posLoading && !posProducts ? (
          <div className='space-y-2'>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className='h-20 w-full' />
            ))}
          </div>
        ) : posRows.length === 0 ? (
          <p className='text-muted-foreground py-6 text-center text-sm'>
            Không tìm thấy thuốc nào
          </p>
        ) : (
          <div className='space-y-2'>
            {posRows.map(({ product, drug }) => (
              <PosProductResult
                key={product.id}
                product={product}
                drug={drug}
                book={book}
                canSell={canSell}
                onAdd={addLine}
                onAdded={() => inputRef.current?.focus()}
              />
            ))}
          </div>
        )
      ) : isLoading || !live ? (
        <div className='space-y-2'>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className='h-20 w-full' />
          ))}
        </div>
      ) : drugs.length === 0 ? (
        <p className='text-muted-foreground py-6 text-center text-sm'>
          Không tìm thấy thuốc nào
        </p>
      ) : (
        <div className='space-y-2'>
          {drugs.map((d) => (
            <DrugSearchResult
              key={d.id}
              drug={d}
              units={units}
              sellableQty={sellable.get(d.id) ?? 0}
              canSell={canSell}
              onAdd={addLine}
              onAdded={() => inputRef.current?.focus()}
              book={book}
            />
          ))}
          {nluActive && matched.length > drugs.length && (
            <p className='text-muted-foreground text-center text-xs'>
              Hiển thị {drugs.length}/{matched.length} kết quả — thêm điều kiện để thu hẹp.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
