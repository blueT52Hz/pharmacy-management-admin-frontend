import { useState } from 'react'
import { ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react'
import {
  DOSAGE_FORM_LABELS, DRUG_TYPE_LABELS,
  type DosageForm, type DrugStatus, type DrugType,
} from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { isRealDomain } from '@/api/real-domains'
import { productListSource } from '@/api/hooks/use-product-list'
import { useSuppliers } from '@/api/hooks/use-suppliers'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  CategoryFilterSection, CreatedAtFilterSection, LocationFilterSection, StockFilterSection,
} from './products-filter-extra-sections'
import { MultiSelectFilter } from './products-filter-multi-select'
import { FilterSection, RadioList, SelectFilter } from './products-filter-sections'
import { useProductsScreen } from './products-screen'
import { useProductsSearch } from './use-products-search'

const entries = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }))

/** Nhà cung cấp — chỉ màn Hàng hoá chi nhánh (tách riêng để Danh mục không tải danh sách NCC). */
function SupplierFilterSection() {
  const { search, patch } = useProductsSearch()
  const { data: suppliers = [] } = useSuppliers()
  // Đọc BE (`/stock/branch-products`): BE lọc NCC theo phiếu nhập CONFIRMED. Chế độ mock /drugs trên danh mục BE đã
  // nạp: NCC lấy liên kết hàng–NCC từ lô BE nên cần cầu nối kho (phiếu nhập + NCC thật).
  const supplierLinked = productListSource('branch') === 'be' || (isRealDomain('goods-receipt') && isRealDomain('supplier'))
  return (
    <FilterSection title='Nhà cung cấp' active={Boolean(search.supplierIds?.length)} beMissing={isProductFromBe() && !supplierLinked}>
      <MultiSelectFilter
        placeholder='Chọn nhà cung cấp'
        options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
        value={search.supplierIds ?? []}
        onChange={(v) => patch({ supplierIds: v })}
      />
    </FilterSection>
  )
}

/** Nội dung panel lọc — dùng cho cột trái (lg+) và sheet (màn hẹp). */
function FilterContent() {
  const { search, patch, reset, activeCount } = useProductsSearch()
  // Danh mục hàng hoá không có bộ lọc phụ thuộc chi nhánh (Tồn kho, Nhà cung cấp).
  const branchScreen = useProductsScreen() === 'branch'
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
      {branchScreen && <StockFilterSection key={`${search.stock ?? ''}-${search.stockValue ?? ''}`} />}
      <CreatedAtFilterSection />
      {branchScreen && <SupplierFilterSection />}
      <LocationFilterSection />
      <FilterSection title='Loại hàng' active={Boolean(search.types?.length)} >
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

const COLLAPSED_KEY = 'products-filter-collapsed'

/** Cột lọc trái, chỉ hiện từ lg. Thu gọn được như KiotViet; nhớ trạng thái qua localStorage. */
export function ProductsFilterPanel() {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSED_KEY) === '1' } catch { return false }
  })
  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    try { localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0') } catch { /* bỏ qua: chỉ là tiện ích */ }
  }
  return (
    // Cao bằng vùng nội dung (trang không cuộn); panel tự cuộn riêng bên trong.
    <aside data-tour='products-filters' className={cn('relative hidden min-h-0 shrink-0 flex-col transition-[width] lg:flex', collapsed ? 'w-0' : 'w-64')}>
      {/* Nút tròn ở giữa mép phải panel (theo chiều dọc); khi thu gọn vẫn lộ ra ở khe giữa panel và bảng */}
      <Button
        variant='outline'
        size='icon'
        className='absolute top-1/2 -right-6 z-20 size-8 -translate-y-1/2 rounded-full shadow-sm'
        aria-label={collapsed ? 'Mở bộ lọc' : 'Thu gọn bộ lọc'}
        title={collapsed ? 'Mở bộ lọc' : 'Thu gọn bộ lọc'}
        onClick={toggle}
      >
        {collapsed ? <ChevronRight className='size-5' /> : <ChevronLeft className='size-5' />}
      </Button>
      {/* Thanh cuộn mảnh 6px (mặc định 10px) để không chiếm chỗ panel */}
      <ScrollArea className={cn('min-h-0 flex-1 pe-2.5 [&_[data-slot=scroll-area-scrollbar]]:w-1.5', collapsed && 'invisible')}>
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
