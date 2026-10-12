import { useMemo, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import {
  DOSAGE_FORM_LABELS, DRUG_TYPE_LABELS,
  type DosageForm, type DrugStatus, type DrugType,
} from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { buildCategoryTree } from '@/lib/category-tree'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { CategoryTreeList } from '@/components/category-tree/category-tree-list'
import { CreatedAtFilterSection, LocationFilterSection, StockFilterSection } from './products-filter-extra-sections'
import { CheckList, FilterSection, RadioList } from './products-filter-sections'
import { useProductsSearch } from './use-products-search'

const entries = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }))

/** Nội dung panel lọc — dùng cho cột trái (lg+) và sheet (màn hẹp). */
function FilterContent() {
  const { search, patch, reset, activeCount } = useProductsSearch()
  const { data: categories = [] } = useDrugCategories()
  const { data: suppliers = [] } = useSuppliers()
  const tree = useMemo(() => buildCategoryTree(categories), [categories])
  const [catQ, setCatQ] = useState('')

  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>
        )}
      </div>
      <FilterSection title='Nhóm hàng'>
        <Input placeholder='Tìm nhóm...' value={catQ} onChange={(e) => setCatQ(e.target.value)} className='h-8' />
        <div className='max-h-56 overflow-y-auto'>
          <CategoryTreeList
            nodes={tree}
            search={catQ}
            mode='checkbox'
            selected={search.categoryIds ?? []}
            onSelectedChange={(ids) => patch({ categoryIds: ids.length ? ids : undefined })}
          />
        </div>
      </FilterSection>
      <FilterSection title='Loại hàng'>
        <CheckList<DrugType> options={entries(DRUG_TYPE_LABELS)} value={search.types ?? []} onChange={(v) => patch({ types: v })} />
      </FilterSection>
      {/* key theo URL: "Bỏ lọc" xoá URL thì remount để bỏ state nháp cũ */}
      <StockFilterSection key={`${search.stock ?? ''}-${search.stockValue ?? ''}`} />
      <FilterSection title='Quản lý theo lô, hạn sử dụng'>
        <RadioList
          options={[{ value: '', label: 'Tất cả' }, { value: 'true', label: 'Có' }, { value: 'false', label: 'Không' }]}
          value={search.lots ?? ''}
          onChange={(v) => patch({ lots: v ? (v as 'true' | 'false') : undefined })}
        />
      </FilterSection>
      <FilterSection title='Nhà cung cấp'>
        <CheckList
          options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
          value={search.supplierIds ?? []}
          onChange={(v) => patch({ supplierIds: v })}
        />
      </FilterSection>
      <FilterSection title='Dạng bào chế'>
        <CheckList<DosageForm> options={entries(DOSAGE_FORM_LABELS)} value={search.dosageForms ?? []} onChange={(v) => patch({ dosageForms: v })} />
      </FilterSection>
      <FilterSection title='Thuốc kê đơn'>
        <RadioList
          options={[{ value: '', label: 'Tất cả' }, { value: 'true', label: 'Kê đơn' }, { value: 'false', label: 'Không kê đơn' }]}
          value={search.rx ?? ''}
          onChange={(v) => patch({ rx: v ? (v as 'true' | 'false') : undefined })}
        />
      </FilterSection>
      <FilterSection title='Trạng thái kinh doanh'>
        <RadioList
          options={[{ value: 'active', label: 'Đang kinh doanh' }, { value: 'inactive', label: 'Ngừng kinh doanh' }, { value: 'all', label: 'Tất cả' }]}
          value={search.statuses?.length === 1 ? search.statuses[0] : search.statuses ? 'all' : 'active'}
          onChange={(v) => patch({ statuses: v === 'all' ? ['active', 'inactive'] : [v as DrugStatus] })}
        />
      </FilterSection>
      <CreatedAtFilterSection />
      <LocationFilterSection />
    </div>
  )
}

/** Cột lọc trái, chỉ hiện từ lg. */
export function ProductsFilterPanel() {
  return (
    <aside className='hidden w-60 shrink-0 lg:block'>
      <ScrollArea className='h-[calc(100svh-9rem)] pe-3'>
        <FilterContent />
      </ScrollArea>
    </aside>
  )
}

/** Nút "Bộ lọc" mở sheet trên màn hẹp. */
export function ProductsFilterSheetButton() {
  const { activeCount } = useProductsSearch()
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant='outline' size='sm' className='lg:hidden'>
          <SlidersHorizontal className='size-4' /> Bộ lọc{activeCount ? ` (${activeCount})` : ''}
        </Button>
      </SheetTrigger>
      <SheetContent side='left' className='w-80'>
        <SheetHeader><SheetTitle>Bộ lọc</SheetTitle></SheetHeader>
        <ScrollArea className='h-[calc(100svh-5rem)] px-4'><FilterContent /></ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
