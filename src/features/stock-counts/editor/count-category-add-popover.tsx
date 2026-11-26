import { useState } from 'react'
import { LayoutGrid } from 'lucide-react'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useDocStockRows } from '@/api/hooks/use-doc-stock-rows'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CategoryFilterField } from '@/features/drugs/components/products-filter-extra-sections'

/**
 * Nút "Chọn nhóm hàng" (KiotViet): thêm một lượt mọi thuốc còn tồn thuộc các nhóm đã chọn,
 * hoặc toàn bộ hàng còn tồn của chi nhánh (thay phạm vi "Toàn bộ" cũ).
 */
export function CountCategoryAddPopover({ branchId, onAdd }: {
  branchId: string | null
  onAdd: (drugIds: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [categoryIds, setCategoryIds] = useState<string[]>([])
  const [all, setAll] = useState(false)
  // Cùng nguồn lô với editor (cùng cache; chỉ lấy hàng còn tồn > 0 khi thêm hàng loạt) (BE: lô thật /stock/batches, kể cả lô khoá; mock: useStock).
  const { data: stockRows } = useDocStockRows({ branchId, domain: 'stock-count', basis: 'onHand', includeBlocked: true, includeZero: true })
  // Lấy nhóm của từng thuốc (hàng tồn không mang categoryId).
  const { data: drugPage } = useDrugs({ statuses: ['active'], page: 1, pageSize: 1000 })

  const submit = () => {
    const categoryOf = new Map((drugPage?.items ?? []).map((d) => [d.id, d.categoryId]))
    const ids = [...new Set(stockRows.filter((r) => r.qtyOnHand > 0).map((r) => r.drugId))].filter(
      (id) => all || categoryIds.includes(categoryOf.get(id) ?? '')
    )
    onAdd(ids)
    setOpen(false)
    setCategoryIds([])
    setAll(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant='outline' size='icon' className='size-9' title='Chọn nhóm hàng' aria-label='Chọn nhóm hàng'>
          <LayoutGrid className='size-4' />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='start' className='w-80 space-y-3'>
        <p className='text-sm font-semibold'>Thêm hàng theo nhóm</p>
        <Label className='flex items-center gap-2 font-normal'>
          <Checkbox checked={all} onCheckedChange={(v) => setAll(v === true)} />
          Tất cả hàng còn tồn
        </Label>
        {!all && <CategoryFilterField value={categoryIds} onChange={(ids) => setCategoryIds(ids ?? [])} />}
        <div className='flex justify-end gap-2'>
          <Button variant='outline' size='sm' onClick={() => setOpen(false)}>Huỷ</Button>
          <Button size='sm' disabled={!all && categoryIds.length === 0} onClick={submit}>Thêm</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
