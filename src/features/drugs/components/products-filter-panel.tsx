import { SlidersHorizontal } from 'lucide-react'
import {
  DOSAGE_FORM_LABELS, DRUG_TYPE_LABELS,
  type DosageForm, type DrugStatus, type DrugType,
} from '@/api/contract'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  CategoryFilterSection, CreatedAtFilterSection, LocationFilterSection, StockFilterSection,
} from './products-filter-extra-sections'
import { MultiSelectFilter } from './products-filter-multi-select'
import { FilterSection, RadioList, SelectFilter } from './products-filter-sections'
import { useProductsSearch } from './use-products-search'

const entries = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }))

/** Nội dung panel lọc — dùng cho cột trái (lg+) và sheet (màn hẹp). */
function FilterContent() {
  const { search, patch, reset, activeCount } = useProductsSearch()
  const { data: suppliers = [] } = useSuppliers()
  const statusValue = search.statuses?.length === 1 ? search.statuses[0] : search.statuses ? 'all' : 'active'

  // Thứ tự theo panel KiotViet; Dạng bào chế, Kê đơn, Lô/HSD là mục riêng của nhà thuốc.
  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <span className='text-sm font-semibold'>Bộ lọc</span>
        {activeCount > 0 && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={reset}>Bỏ lọc ({activeCount})</Button>
        )}
      </div>
      <CategoryFilterSection />
      {/* key theo URL: "Bỏ lọc" xoá URL thì remount để bỏ state nháp cũ */}
      <StockFilterSection key={`${search.stock ?? ''}-${search.stockValue ?? ''}`} />
      <CreatedAtFilterSection />
      <FilterSection title='Nhà cung cấp' active={Boolean(search.supplierIds?.length)}>
        <MultiSelectFilter
          placeholder='Chọn nhà cung cấp'
          options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
          value={search.supplierIds ?? []}
          onChange={(v) => patch({ supplierIds: v })}
        />
      </FilterSection>
      <LocationFilterSection />
      <FilterSection title='Loại hàng' active={Boolean(search.types?.length)}>
        <MultiSelectFilter
          placeholder='Chọn loại hàng'
          options={entries(DRUG_TYPE_LABELS)}
          value={search.types ?? []}
          onChange={(v) => patch({ types: v as DrugType[] | undefined })}
        />
      </FilterSection>
      <FilterSection title='Dạng bào chế' active={Boolean(search.dosageForms?.length)}>
        <MultiSelectFilter
          placeholder='Chọn dạng bào chế'
          options={entries(DOSAGE_FORM_LABELS)}
          value={search.dosageForms ?? []}
          onChange={(v) => patch({ dosageForms: v as DosageForm[] | undefined })}
        />
      </FilterSection>
      <FilterSection title='Thuốc kê đơn' active={Boolean(search.rx)}>
        <RadioList
          inline
          options={[{ value: '', label: 'Tất cả' }, { value: 'true', label: 'Có' }, { value: 'false', label: 'Không' }]}
          value={search.rx ?? ''}
          onChange={(v) => patch({ rx: v ? (v as 'true' | 'false') : undefined })}
        />
      </FilterSection>
      <FilterSection title='Quản lý theo lô, hạn sử dụng' active={Boolean(search.lots)}>
        <RadioList
          inline
          options={[{ value: '', label: 'Tất cả' }, { value: 'true', label: 'Có' }, { value: 'false', label: 'Không' }]}
          value={search.lots ?? ''}
          onChange={(v) => patch({ lots: v ? (v as 'true' | 'false') : undefined })}
        />
      </FilterSection>
      <FilterSection title='Trạng thái hàng hóa' active={statusValue !== 'active'}>
        <SelectFilter
          ariaLabel='Trạng thái hàng hóa'
          options={[{ value: 'all', label: 'Tất cả' }, { value: 'active', label: 'Hàng đang kinh doanh' }, { value: 'inactive', label: 'Hàng ngừng kinh doanh' }]}
          value={statusValue}
          onChange={(v) => patch({ statuses: v === 'all' ? ['active', 'inactive'] : [v as DrugStatus] })}
        />
      </FilterSection>
    </div>
  )
}

/** Cột lọc trái, chỉ hiện từ lg. */
export function ProductsFilterPanel() {
  return (
    // Ghim dưới header (h-16) khi trang cuộn; panel tự cuộn riêng bên trong.
    <aside className='sticky top-20 hidden w-64 shrink-0 self-start lg:block'>
      {/* Thanh cuộn mảnh 6px (mặc định 10px) để không chiếm chỗ panel */}
      <ScrollArea className='h-[calc(100svh-6rem)] pe-2.5 [&_[data-slot=scroll-area-scrollbar]]:w-1.5'>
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
