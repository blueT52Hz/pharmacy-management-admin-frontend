import { useState } from 'react'
import { AlertTriangle, Loader2, Search as SearchIcon } from 'lucide-react'
import { useDrugPairInteractions } from '@/api/hooks/use-drug-pair-interactions'
import { LEVEL_LABELS, PAIR_LEVELS } from '@/api/hooks/use-interaction-catalog'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { getApiError } from '@/lib/get-api-error'
import { DataTablePagination } from '@/components/data-table'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DrugPairsPicker, type PickedDrug } from './drug-pairs-picker'
import { DrugPairsTable } from './drug-pairs-table'
import { useServerPaginationTable } from './use-server-pagination-table'

const ALL = '__all__'
const DEFAULT_PAGE_SIZE = 20

/** Tab "Thuốc - Thuốc": chọn một thuốc, xem các thuốc tương tác với nó. */
export function DrugPairsTab() {
  const [drug, setDrug] = useState<PickedDrug | null>(null)
  const [goodsOnly, setGoodsOnly] = useState(false)
  const [input, setInput] = useState('')
  const [level, setLevel] = useState<string | undefined>()
  const search = useDebouncedValue(input.trim(), 300)
  const registrationNumber = drug?.registrationNumber ?? null
  // Trang gắn với thuốc + bộ lọc lúc chọn: đổi bất kỳ cái nào thì tự về trang 1.
  const filterKey = [registrationNumber, goodsOnly, search, level ?? ''].join('\u0000')
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 })
  const page = pageState.key === filterKey ? pageState.page : 1
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const { data, isLoading, isFetching, isPlaceholderData, error } = useDrugPairInteractions(registrationNumber, {
    page, limit: pageSize, search, level, goodsOnly,
  })
  const paginationTable = useServerPaginationTable({
    page,
    pageSize,
    pageCount: data?.totalPages ?? 0,
    locked: isPlaceholderData,
    onChange: (nextPage, nextSize) => {
      setPageSize(nextSize)
      setPageState({ key: filterKey, page: nextPage })
    },
  })

  const selected = data && data.drug.registrationNumber === registrationNumber ? data.drug : undefined
  // Bật "chỉ hàng hoá" mà thuốc đang chọn không có trong hàng hoá thì bỏ chọn (đặt lại state ngay khi render).
  if (goodsOnly && selected && !selected.inGoods) setDrug(null)

  const ingredients = selected?.ingredients.filter((i) => i.order !== 0) ?? []
  const unmatched = ingredients.filter((i) => !i.ddinterId).length
  const noMatchedIngredient = !!selected && unmatched === ingredients.length

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
      <div className='flex flex-wrap items-center gap-3'>
        <div className='w-full max-w-md'>
          <DrugPairsPicker value={drug} goodsOnly={goodsOnly} onChange={setDrug} />
        </div>
        <div className='flex items-center gap-2'>
          <Checkbox id='drug-pairs-goods-only' checked={goodsOnly} onCheckedChange={(v) => setGoodsOnly(v === true)} />
          <Label htmlFor='drug-pairs-goods-only' className='font-normal'>Chỉ thuốc có trong hàng hoá</Label>
        </div>
      </div>

      {!drug ? (
        <p className='text-muted-foreground py-10 text-center text-sm'>Chọn một thuốc để xem các thuốc tương tác.</p>
      ) : (
        <>
          {selected && (
            <div className='space-y-1 text-sm'>
              <p>
                Đã chọn: <span className='font-medium'>{selected.drugName}</span> ({selected.registrationNumber}) - hoạt chất:{' '}
                {ingredients.map((i) => i.ddinterDrug ?? i.name).filter(Boolean).join(', ') || 'không ghi'}
              </p>
              {unmatched > 0 && !noMatchedIngredient && (
                <p className='flex items-center gap-1 text-amber-600 dark:text-amber-400'>
                  <AlertTriangle className='size-4 shrink-0' />
                  {unmatched} hoạt chất chưa khớp, kết quả có thể thiếu
                </p>
              )}
            </div>
          )}

          <div className='flex flex-wrap items-center gap-2'>
            <div className='relative w-full max-w-sm'>
              <SearchIcon className='text-muted-foreground absolute start-2.5 top-2 size-4' />
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='Lọc tên thuốc hoặc số đăng ký...'
                aria-label='Lọc thuốc tương tác'
                className='h-8 ps-8'
              />
            </div>
            <Select value={level ?? ALL} onValueChange={(v) => setLevel(v === ALL ? undefined : v)}>
              <SelectTrigger size='sm' className='h-8 w-48' aria-label='Mức độ'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Mọi mức độ</SelectItem>
                {PAIR_LEVELS.map((l) => (
                  <SelectItem key={l} value={l}>{LEVEL_LABELS[l]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
            {data && <span className='text-muted-foreground ms-auto text-sm'>{data.total.toLocaleString('vi-VN')} dòng</span>}
          </div>

          {error ? (
            <Alert variant='destructive'>
              <AlertTitle>Không tra được tương tác</AlertTitle>
              <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
            </Alert>
          ) : (
            <DrugPairsTable
              hits={data?.hits ?? []}
              isLoading={isLoading}
              emptyText={noMatchedIngredient ? 'Chưa đủ dữ liệu để tra tương tác.' : 'Không tìm thấy thuốc tương tác.'}
            />
          )}

          <DataTablePagination table={paginationTable} className='mt-auto' />
        </>
      )}
    </div>
  )
}
