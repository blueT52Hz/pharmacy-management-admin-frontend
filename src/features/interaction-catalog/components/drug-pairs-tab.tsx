import { useState } from 'react'
import { Loader2, Search as SearchIcon } from 'lucide-react'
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
import { DrugPairsSelectedIngredients } from './drug-pairs-selected-ingredients'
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
  const noMatchedIngredient = !!selected && ingredients.every((i) => !i.ddinterId)

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
      {/* Hàng chính: chọn thuốc cần tra và hoạt chất của nó. Tuỳ chọn hàng hoá áp dụng cho cả ô chọn lẫn kết quả. */}
      <div className='flex flex-wrap items-center gap-x-4 gap-y-2'>
        <div className='w-full max-w-md'>
          <DrugPairsPicker value={drug} goodsOnly={goodsOnly} onChange={setDrug} />
        </div>
        {selected && <DrugPairsSelectedIngredients ingredients={ingredients} />}
        <div className='ms-auto flex items-center gap-2'>
          <Checkbox id='drug-pairs-goods-only' checked={goodsOnly} onCheckedChange={(v) => setGoodsOnly(v === true)} />
          <Label htmlFor='drug-pairs-goods-only' className='font-normal'>Chỉ thuốc có trong hàng hoá</Label>
        </div>
      </div>

      {!drug ? (
        <p className='text-muted-foreground py-10 text-center text-sm'>Chọn một thuốc để xem các thuốc tương tác.</p>
      ) : (
        <>
          {/* Hàng phụ: thu hẹp kết quả. */}
          <div className='flex flex-wrap items-center gap-2 border-t pt-3'>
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
            {data && (
              <span className='text-muted-foreground ms-auto text-sm tabular-nums'>
                <span className='text-foreground font-medium'>{data.total.toLocaleString('vi-VN')}</span> thuốc tương tác
              </span>
            )}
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
