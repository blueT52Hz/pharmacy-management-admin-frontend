import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useCan } from '@/hooks/use-can'
import { buildCategoryTree } from '@/lib/category-tree'
import { illustrativeInt } from '@/lib/illustrative-values'
import { TableLoadError } from '@/components/table-load-error'
import { BeMissing } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { CategoryTreeList } from '@/components/category-tree/category-tree-list'
import { DataTableRowActions } from './data-table-row-actions'
import { useDrugCategoriesContext } from './drug-categories-provider'

/** Màn Nhóm hàng dạng cây: tìm theo tên, thêm nhóm con ngay trên từng dòng. */
export function DrugCategoriesTable() {
  const { data = [], isLoading, error, refetch } = useDrugCategories()
  const [search, setSearch] = useState('')
  const { setOpen, setCurrentRow, setPresetParentId } =
    useDrugCategoriesContext()
  const canCreate = useCan('category:create')
  const tree = useMemo(() => buildCategoryTree(data), [data])
  const counts = useMemo(
    () => new Map(data.map((c) => [c.id, c.productCount])),
    [data]
  )

  return (
    <div className='flex flex-1 flex-col gap-4'>
      <Input
        data-tour='drug-categories-search'
        placeholder='Tìm nhóm hàng...'
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className='h-9 sm:max-w-xs'
      />
      <div data-tour='drug-categories-tree' className='rounded-md border p-2'>
        {isLoading ? (
          <Skeleton className='h-40 w-full' />
        ) : error && data.length === 0 ? (
          <TableLoadError what='danh sách nhóm hàng' error={error} onRetry={() => void refetch()} />
        ) : (
          <CategoryTreeList
            nodes={tree}
            search={search}
            mode='actions'
            renderCount={(n) => {
              const count = counts.get(n.id)
              return (
                <span className='text-muted-foreground w-20 text-end text-sm tabular-nums'>
                  {/* BE không trả số hàng của nhóm → giá trị minh hoạ, kiểu "BE chưa có". */}
                  {count === undefined ? (
                    <BeMissing>{illustrativeInt(`cat:${n.id}`, 0, 40)} hàng</BeMissing>
                  ) : (
                    `${count} hàng`
                  )}
                </span>
              )
            }}
            renderActions={(n) => (
              <div className='flex items-center'>
                {canCreate && (
                  <Button
                    variant='ghost'
                    size='icon'
                    className='size-7'
                    aria-label={`Thêm nhóm con của ${n.name}`}
                    onClick={() => {
                      setCurrentRow(null)
                      setPresetParentId(n.id)
                      setOpen('create')
                    }}
                  >
                    <Plus className='size-4' />
                  </Button>
                )}
                <DataTableRowActions category={n} />
              </div>
            )}
          />
        )}
      </div>
    </div>
  )
}
